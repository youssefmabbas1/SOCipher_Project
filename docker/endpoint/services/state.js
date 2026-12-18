import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

// A new, isolated data store. Legacy resources.json is not imported as enforced state.
export const stateDir = path.resolve(process.env.SOCIPHER_LAB_STATE_DIR || '/app/state/lab-v2');
fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 });
const dbPath = path.join(stateDir, 'lab.sqlite');
export const db = new DatabaseSync(dbPath);
fs.chmodSync(dbPath, 0o600);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
db.exec(
  'CREATE TABLE IF NOT EXISTS events(' +
  'id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL, detail TEXT NOT NULL);' +
  'CREATE TABLE IF NOT EXISTS operations(' +
  'id TEXT PRIMARY KEY, action TEXT NOT NULL, target TEXT NOT NULL, resource_id TEXT NOT NULL, result TEXT NOT NULL);'
);
export const stamp = () => new Date().toISOString();
export const sha = value => createHash('sha256').update(value).digest('hex');
export const opaque = (size = 32) => randomBytes(size).toString('base64url');

export class LabError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function check(value, message, status = 400) {
  if (!value) throw new LabError(message, status);
}
export function constantEqual(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
}
export function validRef(value) {
  check(typeof value === 'string' && /^[A-Za-z0-9._:-]{1,160}$/.test(value), 'Invalid lab resource ID');
  return value;
}
export function validAccount(value) {
  check(typeof value === 'string' && /^[\p{L}\p{N}_.@+\\-]{1,128}$/u.test(value.trim())
    && !/^(unknown|not recorded|none|null|-|n\/a)$/i.test(value.trim()), 'Invalid lab account');
  return value.trim();
}
export function validDomain(value) {
  const domain = String(value || '').trim().toLowerCase();
  check(domain.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain), 'Invalid lab sender domain');
  return domain;
}
export function address(value) {
  const email = String(value || '').trim();
  const match = email.match(/^([A-Za-z0-9._%+!-]{1,64})@(.+)$/);
  check(match, 'Invalid SMTP address');
  const domain = validDomain(match[2]);
  return { email: match[1] + '@' + domain, domain };
}
export function audit(kind, target, detail = {}) {
  const at = stamp();
  db.prepare('INSERT INTO events(at,kind,target,detail) VALUES(?,?,?,?)')
    .run(at, kind, String(target), JSON.stringify(detail));
  // No credentials, session tokens or original email contents in audit events.
  console.log(JSON.stringify({ at, kind, target, ...detail }));
}
export function events(limit = 100) {
  limit = Math.max(1, Math.min(500, Number(limit) || 100));
  return db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT ?').all(limit)
    .map(row => ({ ...row, detail: JSON.parse(row.detail) }));
}
export function cachedOperation(id, action, target, resourceId) {
  const row = db.prepare('SELECT * FROM operations WHERE id=?').get(validRef(id));
  if (!row) return null;
  check(row.action === action && row.target === target && row.resource_id === resourceId,
    'Operation ID was already used for a different action', 409);
  return { ...JSON.parse(row.result), replayed: true };
}
export function saveOperation(id, action, target, resourceId, result) {
  if (result.verified !== true) return;
  db.prepare('INSERT OR IGNORE INTO operations(id,action,target,resource_id,result) VALUES(?,?,?,?,?)')
    .run(validRef(id), action, target, resourceId, JSON.stringify(result));
}
