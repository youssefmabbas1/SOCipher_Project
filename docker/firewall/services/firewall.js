import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isIP } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

const table = 'socipher_sim';
const dir = process.env.FIREWALL_STATE_DIR || '/app/state';
export function canonicalIP(value) {
  if (typeof value !== 'string' || !isIP(value) || value.includes('%')) throw new RangeError('Invalid IP address');
  return isIP(value) === 6 ? new URL('http://['+value+']/').hostname.slice(1,-1) : value;
}
const ruleName = ip => 'limit_' + createHash('sha256').update(ip).digest('hex').slice(0,24);
const match = ip => isIP(ip) === 4 ? 'ip' : 'ip6';
export function ruleset(policies, exists=false) {
  const blocks = family => policies.filter(p=>p.blocked && isIP(p.ip)===family).map(p=>p.ip);
  const set = family => {
    const ips=blocks(family);
    return 'set blocked_ipv'+family+' { type ipv'+family+'_addr; '+(ips.length?'elements = { '+ips.join(', ')+' }; ':'')+'}';
  };
  const limits=policies.filter(p=>p.rate!==null);
  return [
    ...(exists?['delete table inet '+table]:[]),
    'table inet '+table+' {',set(4),set(6),
    'chain forward { type filter hook forward priority 0; policy drop;',
    'ip saddr @blocked_ipv4 counter drop','ip6 saddr @blocked_ipv6 counter drop',
    ...limits.map(p=>match(p.ip)+' saddr '+p.ip+' limit rate over '+p.rate+'/second burst '+p.rate+' packets counter drop comment "'+ruleName(p.ip)+'"'),
    'ip saddr 10.10.10.0/24 ip daddr 10.10.20.0/24 counter accept',
    'ip saddr 10.10.20.0/24 ip daddr 10.10.10.0/24 counter accept',
    '}', '}',''
  ].join('\n');
}
function nft(args,input) {
  return execFileSync('/usr/sbin/nft',args,{input,encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024,stdio:['pipe','pipe','pipe']});
}
export function createFirewall({directory=dir, kernel=nft}={}) {
  fs.mkdirSync(directory,{recursive:true,mode:0o700});
  const file=path.join(directory,'firewall.sqlite');
  const db=new DatabaseSync(file);
  fs.chmodSync(file,0o600);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS policies(ip TEXT PRIMARY KEY, blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked IN (0,1)), rate INTEGER CHECK(rate BETWEEN 1 AND 1000)); CREATE TABLE IF NOT EXISTS actions(id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, rate INTEGER, incident_id TEXT, actor_id TEXT);');
  const policies=()=>db.prepare('SELECT * FROM policies ORDER BY ip').all();
  const read=()=>JSON.parse(kernel(['-j','list','table','inet',table]));
  const exists=()=>{try{read();return true;}catch(error){if(String(error.stderr||error.message).includes('No such file or directory'))return false;throw error;}};
  const apply=()=>kernel(['-f','-'],ruleset(policies(),exists()));
  function verified(ip,action,rate) {
    if (action==='Rate Limit'||action==='Remove Rate Limit') {
      const rule=read().nftables.map(row=>row.rule).find(r=>r?.chain==='forward'&&r.comment===ruleName(ip));
      if(action==='Remove Rate Limit')return !rule;
      return Boolean(rule?.expr?.some(e=>e.limit?.rate===rate&&e.limit?.per==='second'&&e.limit?.inv===true)&&rule.expr.some(e=>Object.hasOwn(e,'drop')));
    }
    let present;
    try{kernel(['get','element','inet',table,'blocked_ipv'+isIP(ip),'{',ip,'}']);present=true;}
    catch(error){if(!String(error.stderr||error.message).includes('No such file or directory'))throw error;present=false;}
    return action==='Block source IP'?present:!present;
  }
  function initialize() {
    apply();
    for(const p of policies()){
      if(p.blocked&&!verified(p.ip,'Block source IP'))throw Error('Restored block not verified');
      if(p.rate!==null&&!verified(p.ip,'Rate Limit',p.rate))throw Error('Restored rate limit not verified');
    }
  }
  function execute(action,target,rate,context={}) {
    const ip=canonicalIP(target);
    if(!['Block source IP','Unblock source IP','Rate Limit','Remove Rate Limit'].includes(action))throw new RangeError('Unsupported firewall action');
    if(action==='Rate Limit'&&(!Number.isInteger(rate)||rate<1||rate>1000))throw new RangeError('Rate must be 1–1000 packets per second');
    const previous=db.prepare('SELECT * FROM policies WHERE ip=?').get(ip)||{blocked:0,rate:null};
    const next={blocked:action==='Block source IP'?1:action==='Unblock source IP'?0:previous.blocked,
      rate:action==='Rate Limit'?rate:action==='Remove Rate Limit'?null:previous.rate};
    db.exec('BEGIN IMMEDIATE');
    try{
      if(next.blocked||next.rate!==null)db.prepare('INSERT INTO policies(ip,blocked,rate) VALUES(?,?,?) ON CONFLICT(ip) DO UPDATE SET blocked=excluded.blocked,rate=excluded.rate').run(ip,next.blocked,next.rate);
      else db.prepare('DELETE FROM policies WHERE ip=?').run(ip);
      apply();
      if(!verified(ip,action,rate))throw Error('Kernel policy verification failed');
      db.prepare('INSERT INTO actions(at,action,target,rate,incident_id,actor_id) VALUES(?,?,?,?,?,?)').run(new Date().toISOString(),action,ip,action==='Rate Limit'?rate:null,context.incidentId??null,context.actorId??null);
      db.exec('COMMIT');
    }catch(error){
      db.exec('ROLLBACK');
      // Recover committed desired state if kernel update occurred before a failed commit.
      try{apply();}catch(recovery){console.error('Firewall reconciliation failed:',recovery.message);throw recovery;}
      throw error;
    }
    return {action,target:ip,rate:action==='Rate Limit'?rate:null,success:true,verified:true,persisted:true,
      environment:'simulation',verification:action.includes('Rate Limit')?'nftables-rate-rule':'firewall-rule'};
  }
  return {initialize,execute,state:()=>({policies:policies(),kernel:read()}),events:()=>db.prepare('SELECT * FROM actions ORDER BY id DESC LIMIT 500').all(),close:()=>db.close()};
}
