import {InputError} from '../config/config.js';
import {validIndicator} from '../mcp/tools.js';

export const categories = ['Phishing', 'Unauthorized Access', 'Network Attack'];
export const priorities = ['Informational', 'Low', 'Medium', 'High', 'Critical'];
const defaultSla = { Critical: 4, High: 8, Medium: 24, Low: 72 };
const isObject = x => x && typeof x === 'object' && !Array.isArray(x);
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/;

export function scrub(value, max = 600) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value)
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\b(?:authorization|cookie|set-cookie)\s*[:=].*$/ig, '[redacted]')
    .replace(/(?:["']?(?:password|passwd|secret|api[_-]?key|access[_-]?token|token)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|\S+)/ig, '[redacted]')
    .replace(/\b(?:bearer\s+\S+|sk-[a-zA-Z0-9_-]{8,})/ig, '[redacted]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/ig, '[email]')
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S+/gi, '$1')
    .trim().slice(0, max);
}

function time(value) {
  if (!value) return null;
  let normalized = String(value);
  if (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(\.\d+)?$/.test(normalized)) {
    normalized = normalized.replace(' ', 'T') + 'Z';
  }
  if (!/(?:Z|[+-]\d\d:\d\d)$/i.test(normalized) || !Number.isFinite(Date.parse(normalized))) return null;
  return new Date(normalized).toISOString();
}

export function wazuhSeverity(level) {
  const n = Number(level);
  return !Number.isFinite(n) || n <= 3 ? 'Informational' :
    n <= 6 ? 'Low' : n <= 9 ? 'Medium' : n <= 12 ? 'High' : 'Critical';
}

function inferCategory(text) {
  if (/phish|mail|horde|smtp|imap|attachment|spoof/i.test(text)) return categories[0];
  if (/unauthor|login|logon|auth|brute|ssh|sudo|password|credential|account|fail/i.test(text)) return categories[1];
  return categories[2];
}

function sourceId(row, primary) {
  const ids = [row.logId, row.sourceLogId, row.id, row.alertId]
    .filter(x => x != null && x !== '').map(x => String(x).replace(/^ALT-/, ''));
  if (!ids.length && row.source_file_id != null && row.source_row != null) {
    ids.push((primary || row.provider_code ? 'SIEM-' : 'LOG-') + row.source_file_id + '-' + row.source_row);
  }
  if (!ids.length || !ids.every(id => idPattern.test(id) && id === ids[0])) {
    throw new InputError('Missing, invalid or inconsistent source IDs');
  }
  return ids[0];
}

function event(row, primary) {
  if (!isObject(row)) throw new InputError('Expected a log object');
  const id = sourceId(row, primary);
  const message = scrub(row.message || row.description || row.raw_record || row.title ||
    row.rule_name || row.eventType || row.event_type);
  if (!message && primary) throw new InputError('The alert needs a title or message');
  return {
    id, message, timestamp: time(row.occurred_at_utc || row.event_time_utc || row.timestamp || row.time),
    hostname: scrub(row.hostname || row.asset || row.agent_name || row.event_host || row.collector_host, 128),
    username: scrub(row.username || row.user, 96),
    sourceIp: scrub(row.sourceIp || row.ip || row.source_address || row.agent_address || row.source_endpoint, 96),
    destinationIp: scrub(row.destinationIp || row.destination_address || row.destination_endpoint, 96),
    eventId: scrub(row.eventId || row.rule_id || row.external_alert_id, 64),
    source: scrub(row.provider_code || row.type || row.source || row.log_family || row.stream_kind, 48)
  };
}

function context(row, category) {
  const [obj, fields] = category === categories[0] ? [row.phishing, ['subject', 'spf', 'dkim', 'dmarc']] :
    category === categories[1] ? [row.unauthorized, ['mfa', 'failedAttempts', 'successfulLogins']] :
      [row.network, ['attackType', 'volume', 'protocol', 'port']];
  return Object.fromEntries(fields.filter(key => obj?.[key] != null).map(key => [key, scrub(obj[key], 140)]));
}

export function normalize(input) {
  if (!isObject(input) || !isObject(input.alert)) throw new InputError('Expected { alert, logs?, indicators? }');
  if (Buffer.byteLength(JSON.stringify(input)) > 512 * 1024) throw new InputError('Input exceeds 512 KiB');
  const { alert: row, logs = [], indicators = [], slaHours = {} } = input;
  const rawSiem = row.source_file_id != null && row.source_row != null && !!row.provider_code;
  if (row.isSecurityAlert !== true && !(rawSiem && row.isSecurityAlert == null)) {
    throw new InputError('Select one SOCipher security alert. Telemetry belongs in logs.');
  }
  const base = event(row, true);
  if (/^LOG-/i.test(base.id)) throw new InputError('Telemetry cannot be the primary alert');
  const title = scrub(row.title || row.description || row.rule_name || row.eventType || base.message, 240);
  const category = row.category || inferCategory(title + ' ' + base.message + ' ' + base.source);
  const severity = row.severity || wazuhSeverity(row.wazuh_rule_level);
  if (!categories.includes(category) || !priorities.includes(severity)) throw new InputError('Invalid SOCipher category or severity');
  const alert = { ...base, title, originalTitle:scrub(row.originalTitle||title,240), domain:scrub(row.domain,200), category, severity, details: context(row, category) };
  if (!Array.isArray(logs) || logs.length > 250) throw new InputError('Supply up to 250 nearby logs');
  const related = [];
  const seen = new Set([alert.id]);
  for (const raw of logs) {
    const item = event(raw, false);
    if (seen.has(item.id) || !item.message || !item.timestamp || !alert.timestamp) continue;
    const delta = Date.parse(item.timestamp) - Date.parse(alert.timestamp);
    if (Math.abs(delta) > 30 * 60_000) continue;
    const matchedOn = ['hostname', 'sourceIp', 'username'].filter(key => {
      const v = item[key].toLowerCase();
      return v && !/unknown|redacted|\[email\]|^(-|none|n\/a|null|0\.0\.0\.0)$/.test(v) &&
        (key==='hostname' ? v.replaceAll('_','-')===alert[key].toLowerCase().replaceAll('_','-') : v === alert[key].toLowerCase());
    });
    if(alert.domain && raw.domain===alert.domain)matchedOn.push('domain');
    if (!matchedOn.length) continue;
    seen.add(item.id);
    const projectedTime = raw.isSecurityAlert === false && item.id.startsWith('LOG-') && !raw.occurred_at_utc;
    related.push({ ...item, matchedOn, deltaSeconds: delta / 1000,
      ...(projectedTime ? { timeCaveat: 'May be a collection timestamp' } : {}) });
  }
  related.sort((a,b) => b.matchedOn.length - a.matchedOn.length || Math.abs(a.deltaSeconds) - Math.abs(b.deltaSeconds));
  const sources = [alert, ...related.slice(0, 12)];
  const evidence = sources.map((data, i) => ({ id: 'E' + (i + 1), kind: i ? 'related_log' : 'alert', data }));
  if (!Array.isArray(indicators) || indicators.length > 8) throw new InputError('Supply up to eight approved indicators');
  const approved = indicators.map(i => {
    if (!isObject(i) || !validIndicator(i.type, i.value)) throw new InputError('Expected a SHA-256, public IPv4 or public domain');
    const value = i.value.toLowerCase();
    const observed = sources.some(s => [s.sourceIp, s.destinationIp, s.message, s.title || '', s.domain || '']
      .some(field => field.toLowerCase().split(/[^a-z0-9._-]+/).includes(value)));
    if (!observed) throw new InputError('Indicators must occur in selected evidence');
    return { type: i.type, value };
  });
  if (!isObject(slaHours)) throw new InputError('Expected slaHours object');
  const sla = { ...defaultSla };
  for (const key of Object.keys(sla)) {
    if (slaHours[key] != null) {
      if (!Number.isFinite(slaHours[key]) || slaHours[key] <= 0 || slaHours[key] > 8760) throw new InputError('Invalid SLA hours');
      sla[key] = slaHours[key];
    }
  }
  return { alert, evidence, approved, sla, correlation: {
    supplied: logs.length, matched: related.length, included: sources.length - 1, windowMinutes: 30
  } };
}
