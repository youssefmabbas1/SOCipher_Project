import fs from 'node:fs';
import path from 'node:path';
import { db, stateDir, stamp, sha, check, validRef, validDomain, address, audit } from './state.js';
import { smtpExchange } from './smtp-client.js';

db.exec(
  'CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY, sender TEXT NOT NULL, domain TEXT NOT NULL, recipient TEXT NOT NULL, subject TEXT NOT NULL, checksum TEXT NOT NULL, delivered_at TEXT NOT NULL);' +
  'CREATE TABLE IF NOT EXISTS blocked_domains(domain TEXT PRIMARY KEY, blocked_at TEXT NOT NULL);'
);
export const mailbox = path.join(stateDir, 'mailbox');
for (const folder of ['incoming', 'quarantine']) fs.mkdirSync(path.join(mailbox, folder), { recursive: true, mode: 0o700 });
const fileFor = (id, folder) => path.join(mailbox, folder, sha(validRef(id)) + '.eml');

export function blockedDomain(domain) {
  const clean = validDomain(domain);
  return db.prepare('SELECT domain FROM blocked_domains').all().some(row =>
    clean === row.domain || clean.endsWith('.' + row.domain));
}
export function messageStatus(id) {
  const row = db.prepare('SELECT * FROM messages WHERE id=?').get(validRef(id));
  if (!row) return null;
  const incoming = fileFor(id, 'incoming'), quarantine = fileFor(id, 'quarantine');
  const inMailbox = fs.existsSync(incoming), inQuarantine = fs.existsSync(quarantine);
  const status = inMailbox && !inQuarantine ? 'delivered' : !inMailbox && inQuarantine ? 'quarantined' : 'inconsistent';
  const file = status === 'delivered' ? incoming : status === 'quarantined' ? quarantine : '';
  return { id: row.id, sender: row.sender, domain: row.domain, recipient: row.recipient, subject: row.subject,
    status, inMailbox, inQuarantine, file: file ? path.relative(stateDir, file) : null,
    checksum: row.checksum, checksumVerified: Boolean(file && sha(fs.readFileSync(file)) === row.checksum),
    deliveredAt: row.delivered_at };
}
export function listMail() {
  return {
    messages: db.prepare('SELECT id FROM messages ORDER BY delivered_at DESC').all().map(row => messageStatus(row.id)),
    blockedDomains: db.prepare('SELECT domain,blocked_at FROM blocked_domains ORDER BY domain').all()
  };
}
export function deliverMessage(sender, recipient, lines) {
  const from = address(sender);
  check(!blockedDomain(from.domain), 'Sender domain blocked', 550);
  const to = address(recipient);
  check(to.domain === 'lab.example.test', 'Only lab recipients are accepted', 550);
  const headerEnd = lines.indexOf('');
  const headers = headerEnd < 0 ? lines : lines.slice(0, headerEnd);
  const header = name => headers.find(line => line.toLowerCase().startsWith(name.toLowerCase() + ':'))?.slice(name.length + 1).trim() || '';
  const id = validRef(header('X-SOCipher-Resource-ID'));
  const subject = header('Subject').slice(0, 200);
  check(!messageStatus(id), 'Lab message already exists', 550);
  const bytes = Buffer.from(lines.join('\r\n') + '\r\n', 'utf8');
  check(bytes.length <= 65536, 'Message too large', 552);
  const file = fileFor(id, 'incoming');
  fs.writeFileSync(file, bytes, { flag: 'wx', mode: 0o600 });
  try {
    db.prepare('INSERT INTO messages(id,sender,domain,recipient,subject,checksum,delivered_at) VALUES(?,?,?,?,?,?,?)')
      .run(id, from.email, from.domain, to.email, subject, sha(bytes), stamp());
  } catch (error) {
    fs.unlinkSync(file);
    throw error;
  }
  const result = messageStatus(id);
  audit('smtp.delivered', id, { sender: from.email, recipient: to.email, file: result.file, checksumVerified: result.checksumVerified });
  return result;
}
export async function prepareEmail(input, smtp) {
  const id = validRef(input.resourceId);
  const from = address(input.sender);
  const existing = messageStatus(id);
  if (existing) {
    check(existing.domain === from.domain, 'Message resource already belongs to a different sender domain', 409);
    return { verified: existing.checksumVerified, prepared: existing.checksumVerified, resourceId: id,
      verification: 'mailbox-file-present', evidence: existing, alreadyPrepared: true };
  }
  const response = await smtpExchange({ ...smtp, sender: from.email, id, subject: 'SOCipher lab: ' + String(input.subject || 'Phishing observation').slice(0, 120),
    body: 'Harmless SOCipher lab replica for incident resource ' + id + '.\nNo original email body, attachments or links are included.' });
  const evidence = messageStatus(id);
  return { verified: response.code === 250 && response.stage === 'DATA' && evidence?.status === 'delivered' && evidence.checksumVerified,
    prepared: Boolean(evidence?.checksumVerified), resourceId: id, verification: 'smtp-delivery-and-mailbox-file',
    evidence: { smtp: response, message: evidence } };
}
export async function executeEmail(action, target, resourceId, smtp) {
  const prepared = messageStatus(resourceId);
  check(prepared?.checksumVerified, 'Prepare the incident mailbox message before executing the response', 409);
  if (action === 'Quarantine email') {
    check(target === resourceId, 'Message target does not match the prepared resource');
    if (prepared.status === 'delivered') fs.renameSync(fileFor(resourceId, 'incoming'), fileFor(resourceId, 'quarantine'));
    const after = messageStatus(resourceId);
    const verified = after?.status === 'quarantined' && !after.inMailbox && after.inQuarantine && after.checksumVerified;
    audit('mail.quarantine', resourceId, { from: prepared.status, to: after?.status, checksumVerified: after?.checksumVerified, verified });
    return { verified, verification: 'mailbox-file-move', evidence: { before: prepared, after } };
  }
  check(action === 'Block sender domain', 'Unsupported mail action');
  const domain = validDomain(target);
  check(prepared.domain === domain, 'Sender domain does not match the prepared message');
  const before = await smtpExchange({ ...smtp, sender: 'probe@' + domain, probe: true });
  db.prepare('INSERT OR IGNORE INTO blocked_domains(domain,blocked_at) VALUES(?,?)').run(domain, stamp());
  const after = await smtpExchange({ ...smtp, sender: 'probe@' + domain, probe: true });
  const verified = after.stage === 'MAIL FROM' && after.code === 550 && blockedDomain(domain);
  audit('mail.domain_block', domain, { beforeCode: before.code, afterCode: after.code, verified });
  return { verified, verification: 'smtp-rejection', evidence: { before, after, policyBlocked: blockedDomain(domain) } };
}
