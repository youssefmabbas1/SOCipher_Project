import fs from 'node:fs';
import path from 'node:path';
import { createHmac, randomBytes, scryptSync } from 'node:crypto';
import { db, stateDir, stamp, sha, opaque, validAccount, validRef, check, constantEqual, audit } from './state.js';

db.exec(
  'CREATE TABLE IF NOT EXISTS accounts(username TEXT PRIMARY KEY, salt TEXT NOT NULL, password_hash TEXT NOT NULL, password_version INTEGER NOT NULL, enabled INTEGER NOT NULL, mfa_secret TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);' +
  'CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES accounts(username), active INTEGER NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL);' +
  'CREATE INDEX IF NOT EXISTS sessions_account ON sessions(username,active);' +
  'CREATE TABLE IF NOT EXISTS lab_credentials(username TEXT PRIMARY KEY REFERENCES accounts(username), password TEXT NOT NULL, previous_password TEXT, mfa_secret TEXT, saved_session TEXT);'
);
const fixturePath = username => path.join(stateDir, 'demo-credentials', sha(validAccount(username)) + '.json');
export function readFixture(username) {
  const name=validAccount(username);
  const row=db.prepare('SELECT username,password,previous_password AS previousPassword,mfa_secret AS mfaSecret,saved_session AS savedSession FROM lab_credentials WHERE username=?').get(name);
  if(row)return row;
  // Upgrade an old identity's local credentials without resetting its password or MFA.
  const legacy=fixturePath(name);
  check(fs.existsSync(legacy),'Prepare this lab identity first',409);
  const fixture=JSON.parse(fs.readFileSync(legacy,'utf8'));
  const account=rowFor(name);
  check(account&&fixture.username===name&&constantEqual(passwordHash(fixture.password,account.salt),account.password_hash),'Legacy lab credential fixture inconsistent',409);
  saveFixture(name,fixture);
  fs.rmSync(legacy,{force:true});
  return fixture;
}
export function saveFixture(username,fixture) {
  db.prepare('INSERT INTO lab_credentials(username,password,previous_password,mfa_secret,saved_session) VALUES(?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET password=excluded.password,previous_password=excluded.previous_password,mfa_secret=excluded.mfa_secret,saved_session=excluded.saved_session')
    .run(validAccount(username),fixture.password,fixture.previousPassword??null,fixture.mfaSecret??null,fixture.savedSession??null);
}
export function saveSessionFixture(username, token) {
  db.prepare('UPDATE lab_credentials SET saved_session=? WHERE username=?').run(token,validAccount(username));
}
function fixtureFor(username) { return readFixture(username); }
export function migrateCredentials() {
  for(const {username} of db.prepare('SELECT username FROM accounts').all()){
    readFixture(username);
    // A prior interrupted migration may have committed the database before deleting the file.
    fs.rmSync(fixturePath(username),{force:true});
  }
  const folder=path.join(stateDir,'demo-credentials');
  if(fs.existsSync(folder)&&fs.readdirSync(folder).length===0)fs.rmdirSync(folder);
}
function rowFor(username) { return db.prepare('SELECT * FROM accounts WHERE username=?').get(validAccount(username)); }
function passwordHash(password,salt) { return scryptSync(password,Buffer.from(salt,'hex'),32).toString('hex'); }
function passwordRecord(password) {
  const salt=randomBytes(16).toString('hex');
  return {salt,hash:passwordHash(password,salt)};
}
function expire(username) {
  db.prepare('UPDATE sessions SET active=0 WHERE username=? AND expires_at<=?').run(username, Date.now());
}
export function accountState(username) {
  const row = rowFor(username);
  if (!row) return null;
  expire(username);
  const count = db.prepare('SELECT count(*) n FROM sessions WHERE username=? AND active=1').get(username).n;
  return { username:row.username, enabled:Boolean(row.enabled), mfaEnabled:Boolean(row.mfa_secret),
    passwordVersion:row.password_version, activeSessions:count, createdAt:row.created_at, updatedAt:row.updated_at };
}
export function identityState() {
  return {
    accounts:db.prepare('SELECT username FROM accounts ORDER BY username').all().map(row=>accountState(row.username))
  };
}
// RFC 6238-style six-digit time-based one-time password, using a local demo secret.
export function totp(secret, time=Date.now()) {
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time/30000)));
  const digest=createHmac('sha1', Buffer.from(secret,'hex')).update(counter).digest();
  const offset=digest[digest.length-1]&15;
  return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
function validOtp(secret, code) {
  return typeof code==='string' && /^\d{6}$/.test(code) &&
    [-1,0,1].some(step=>constantEqual(code,totp(secret,Date.now()+step*30000)));
}
function revoke(username) {
  return db.prepare('UPDATE sessions SET active=0 WHERE username=? AND active=1').run(username).changes;
}
function loginDenied(username,code,reason) {
  audit('identity.login_denied',username,{code,reason});
  return {status:code, body:{success:false,reason}};
}
export function login(input) {
  let username;
  try { username=validAccount(input.username); }
  catch { return {status:400,body:{success:false,reason:'invalid_account'}}; }
  const supplied = typeof input.password==='string' && input.password.length<=256 ? input.password : '';
  const row=rowFor(username);
  const hash=passwordHash(supplied,row?.salt || '00000000000000000000000000000000');
  if (!row || !constantEqual(hash,row.password_hash)) return loginDenied(username,401,'invalid_credentials');
  if (!row.enabled) return loginDenied(username,403,'account_blocked');
  if (row.mfa_secret && !validOtp(row.mfa_secret,input.otp))
    return loginDenied(username,401,input.otp?'invalid_otp':'mfa_required');
  const token=opaque();
  db.prepare('INSERT INTO sessions(token_hash,username,active,expires_at,created_at) VALUES(?,?,1,?,?)')
    .run(sha(token),username,Date.now()+60*60*1000,stamp());
  audit('identity.login_accepted',username,{code:200,mfa:Boolean(row.mfa_secret)});
  return {status:200,body:{success:true,token,username}};
}
export function sessionInfo(token) {
  if(typeof token!=='string'||token.length>128||!token)return {status:401,body:{success:false,reason:'session_denied'}};
  const row=db.prepare('SELECT s.*,a.enabled FROM sessions s JOIN accounts a USING(username) WHERE token_hash=?').get(sha(token));
  if(!row||!row.active||row.expires_at<=Date.now()||!row.enabled) {
    if(row) audit('identity.session_denied',row.username,{code:401,reason:'inactive_or_blocked'});
    return {status:401,body:{success:false,reason:'session_denied'}};
  }
  return {status:200,body:{success:true,username:row.username}};
}
export function logout(token) {
  if(typeof token==='string'&&token.length<=128)db.prepare('UPDATE sessions SET active=0 WHERE token_hash=?').run(sha(token));
  return {status:200,body:{success:true}};
}
async function request(base, route, payload, bearer) {
  const response=await fetch(base+route,{method:payload===undefined?'GET':'POST',
    headers:{...(payload===undefined?{}:{'content-type':'application/json'}),...(bearer?{'authorization':'Bearer '+bearer}:{})},
    ...(payload===undefined?{}:{body:JSON.stringify(payload)}),signal:AbortSignal.timeout(6000)});
  return {code:response.status, data:await response.json()};
}
async function checkLogin(base, username, password, withOtp=false) {
  const row=rowFor(username);
  return request(base,'/identity/login',{username,password,...(withOtp&&row?.mfa_secret?{otp:totp(row.mfa_secret)}:{})});
}
const proof = response => ({ code:response.code, reason:response.data.reason || (response.data.success?'accepted':'rejected') });
async function endProbe(base, result) {
  if(result?.data?.token)await request(base,'/identity/logout',{},result.data.token);
}
export async function prepareIdentity(input, base) {
  const username=validAccount(input.target);
  const existing=rowFor(username);
  if(existing) {
    const fixture=fixtureFor(username);
    check(constantEqual(passwordHash(fixture.password,existing.salt),existing.password_hash), 'Lab credential fixture inconsistent',409);
    return {verified:true,prepared:true,alreadyPrepared:true,resourceId:validRef(input.resourceId),
      verification:'existing-lab-identity',evidence:{account:accountState(username)}};
  }
  const password=opaque(18), {salt,hash}=passwordRecord(password), now=stamp();
  const fixture={username,password,previousPassword:null,mfaSecret:null,savedSession:null};
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO accounts(username,salt,password_hash,password_version,enabled,mfa_secret,created_at,updated_at) VALUES(?,?,?,1,1,NULL,?,?)').run(username,salt,hash,now,now);
    saveFixture(username,fixture);db.exec('COMMIT');
  } catch(error) { db.exec('ROLLBACK');throw error; }
  const authenticated=await checkLogin(base,username,password);
  let access={code:401,data:{success:false}};
  if(authenticated.code===200) {
    fixture.savedSession=authenticated.data.token;
    saveFixture(username,fixture);
    access=await request(base,'/identity/me',undefined,fixture.savedSession);
  }
  const verified=authenticated.code===200&&access.code===200;
  audit('identity.prepared',username,{verified,loginCode:authenticated.code,sessionCode:access.code});
  return {verified,prepared:verified,resourceId:validRef(input.resourceId),verification:'identity-login-session',
    evidence:{account:accountState(username),login:proof(authenticated),session:proof(access)}};
}

export async function executeIdentity(action,target,base) {
  const username=validAccount(target);
  const row=rowFor(username);
  check(row,'Prepare this lab account before executing the response',409);
  const fixture=fixtureFor(username);
  check(constantEqual(passwordHash(fixture.password,row.salt),row.password_hash),'Lab credential fixture inconsistent',409);
  const before=accountState(username);
  let result;
  if(action==='Reset password') {
    check(before.enabled,'Password rotation requires an enabled lab account; block it last',409);
    const oldPassword=fixture.password;
    const beforeLogin=await checkLogin(base,username,oldPassword,true);
    check(beforeLogin.code===200,'Existing lab password could not authenticate',409);
    const newPassword=opaque(18), {salt,hash}=passwordRecord(newPassword);
    let revoked;db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE accounts SET salt=?,password_hash=?,password_version=password_version+1,updated_at=? WHERE username=?').run(salt,hash,stamp(),username);
      revoked=revoke(username);fixture.previousPassword=oldPassword;fixture.password=newPassword;saveFixture(username,fixture);db.exec('COMMIT');
    } catch(error) { db.exec('ROLLBACK');throw error; }
    const oldLogin=await checkLogin(base,username,oldPassword,true), newLogin=await checkLogin(base,username,newPassword,true);
    const oldSession=await request(base,'/identity/me',undefined,beforeLogin.data.token);
    await endProbe(base,newLogin);
    const after=accountState(username);
    result={verified:oldLogin.code===401&&oldLogin.data.reason==='invalid_credentials'&&newLogin.code===200&&oldSession.code===401&&after.passwordVersion===before.passwordVersion+1,
      verification:'identity-password-change',evidence:{before,after,oldPasswordLogin:proof(oldLogin),newPasswordLogin:proof(newLogin),oldSession:proof(oldSession),revokedSessions:revoked}};
  } else if(action==='Secure account with MFA') {
    check(before.enabled,'MFA requires an enabled lab account; block it last',409);
    if(!row.mfa_secret) {
      const secret=randomBytes(20).toString('hex');
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE accounts SET mfa_secret=?,updated_at=? WHERE username=?').run(secret,stamp(),username);
        fixture.mfaSecret=secret;saveFixture(username,fixture);revoke(username);db.exec('COMMIT');
      } catch(error) { db.exec('ROLLBACK');throw error; }
    }
    const without=await checkLogin(base,username,fixture.password,false), withCode=await checkLogin(base,username,fixture.password,true);
    const wrong=await request(base,'/identity/login',{username,password:fixture.password,otp:'invalid'});
    await endProbe(base,withCode);
    result={verified:without.code===401&&without.data.reason==='mfa_required'&&wrong.code===401&&withCode.code===200&&accountState(username).mfaEnabled,
      verification:'identity-mfa-challenge',evidence:{before,after:accountState(username),passwordOnly:proof(without),incorrectOtp:proof(wrong),validOtp:proof(withCode)}};
  } else if(action==='Revoke active sessions') {
    check(before.enabled&&before.activeSessions>0,'Log in to the prepared account before testing session revocation',409);
    const probe=await checkLogin(base,username,fixture.password,true);
    check(probe.code===200,'Could not establish an authenticated verification session',409);
    const accessBefore=await request(base,'/identity/me',undefined,probe.data.token);
    const revoked=revoke(username);
    const accessAfter=await request(base,'/identity/me',undefined,probe.data.token);
    const after=accountState(username);
    result={verified:accessBefore.code===200&&accessAfter.code===401&&revoked>0&&after.activeSessions===0,
      verification:'identity-session-denial',evidence:{before,after,sessionBefore:proof(accessBefore),sessionAfter:proof(accessAfter),revokedSessions:revoked}};
  } else if(action==='Block account') {
    let probe=null, accessBefore=null;
    if(before.enabled) {
      probe=await checkLogin(base,username,fixture.password,true);
      check(probe.code===200,'Could not establish an authenticated verification session',409);
      accessBefore=await request(base,'/identity/me',undefined,probe.data.token);
    }
    db.prepare('UPDATE accounts SET enabled=0,updated_at=? WHERE username=?').run(stamp(),username);
    const revoked=revoke(username);
    const denied=await checkLogin(base,username,fixture.password,true);
    const accessAfter=probe?await request(base,'/identity/me',undefined,probe.data.token):null;
    const after=accountState(username);
    result={verified:denied.code===403&&denied.data.reason==='account_blocked'&&(!probe||accessBefore.code===200&&accessAfter.code===401)&&!after.enabled&&after.activeSessions===0,
      verification:'identity-login-denial',evidence:{before,after,loginAfter:proof(denied),sessionBefore:accessBefore?proof(accessBefore):null,sessionAfter:accessAfter?proof(accessAfter):null,revokedSessions:revoked}};
  } else throw new Error('Unsupported identity action');
  audit('identity.response',username,{action,verification:result.verification,verified:result.verified});
  return result;
}
