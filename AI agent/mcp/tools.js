import {MitreAttackAdapter} from '../knowledge/mitre.js';
import {isIPv4} from 'node:net';

import {requestJson} from '../utils/http.js';

const sha256 = /^[a-f0-9]{64}$/i;
const technique = /^T\d{4}(?:\.\d{3})?$/;
function publicIPv4(value) {
  if (!isIPv4(value)) return false;
  const [a,b,c] = value.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || (b === 0 && [0,2].includes(c)) || (b === 88 && c === 99))) ||
    (a === 198 && ([18,19].includes(b) || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}

export function validIndicator(type, value) {
  if (typeof value !== 'string' || value.length > 253 || /[\r\n]/.test(value)) return false;
  if (type === 'sha256') return sha256.test(value);
  if (type === 'ipv4') return publicIPv4(value);
  return type === 'domain' &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value) &&
    !/(?:^|\.)(?:local|internal|arpa|localhost|test|invalid|example|lan|corp|home|intranet|onion|example\.(?:com|net|org))$/i.test(value);
}

function define(name, description, properties, openWorldHint) {
  return { name, description, inputSchema: { type: 'object', additionalProperties: false,
    required: Object.keys(properties), properties }, annotations: {
    readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint
  } };
}

export const tools = [
  define('mitre_technique', 'Read an Enterprise ATT&CK technique from the local catalog.',
    { techniqueId: { type: 'string', pattern: technique.source } }, false),
  define('virustotal_reputation', 'Look up an authorized indicator in existing VirusTotal reports.',
    { type: { type: 'string', enum: ['ipv4', 'domain', 'sha256'] }, value: { type: 'string', maxLength: 253 } }, true),
];

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Builds the actual callable MCP tools using an injected transport. */
export class McpToolsFactory {
  constructor(config,transport=fetch) { this.config=config; this.transport=transport; }
  create() {
  const {config,transport}=this;
  const catalog = new MitreAttackAdapter(config.stix);
  async function vt(path) {
    if (!config.external || !config.vtKey) return { status: 'disabled' };
    try {
      const result = await requestJson('https://www.virustotal.com/api/v3/' + path, {
        headers: { 'x-apikey': config.vtKey }, limit: 4_000_000, transport
      });
      const a = result?.data?.attributes;
      const stats = a?.last_analysis_stats;
      if (count(stats?.malicious) === null) return { status: 'no_usable_data' };
      return { status: 'ok', provider: 'VirusTotal', lastAnalysisEpoch: count(a.last_analysis_date),
        malicious: stats.malicious, suspicious: count(stats.suspicious),
        harmless: count(stats.harmless), undetected: count(stats.undetected) };
    } catch (e) {
      const status = { 404: 'not_found', 429: 'rate_limited', 401: 'unauthorized', 403: 'unauthorized' };
      return { status: status[e.status] || 'unavailable' };
    }
  }
  return async function call(name, args) {
    const tool = tools.find(t => t.name === name);
    if (!tool || !args || Array.isArray(args) || typeof args !== 'object' ||
      Object.keys(args).length !== tool.inputSchema.required.length ||
      !tool.inputSchema.required.every(k => Object.hasOwn(args,k))) throw new Error('Invalid tool arguments');
    if (name === 'mitre_technique' && typeof args.techniqueId === 'string' && technique.test(args.techniqueId)) {
      const id = args.techniqueId;
      const match=catalog.lookup(id);
      if (!match) return { status: 'not_found' };
      return { status: 'ok', ...match,
        catalog: config.stix ? 'local-stix' : 'starter',
        url: 'https://attack.mitre.org/techniques/' + id.replace('.', '/') + '/' };
    }
    if (name === 'virustotal_reputation' && validIndicator(args.type, args.value)) {
      const section = { ipv4: 'ip_addresses', domain: 'domains', sha256: 'files' }[args.type];
      return vt(section + '/' + encodeURIComponent(args.value.toLowerCase()), false);
    }
    throw new Error('Invalid tool arguments');
  };
}

}
export const createTools=(config,transport=fetch)=>new McpToolsFactory(config,transport).create();
