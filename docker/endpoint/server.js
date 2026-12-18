import http from 'node:http';
import fs from 'node:fs';
import { db, audit, events, check, LabError, constantEqual, validRef, validAccount, address, validDomain, cachedOperation, saveOperation } from './services/state.js';
import { retireOwnerNotices } from './services/migrations.js';
import { startSMTP } from './services/smtp.js';
import { listMail, messageStatus, prepareEmail, executeEmail } from './services/email.js';
import { login, logout, sessionInfo, identityState, prepareIdentity, executeIdentity, migrateCredentials } from './services/identity.js';

const PORT = Number(process.env.ENDPOINT_PORT || 4200);
const SMTP_PORT = Number(process.env.SMTP_PORT || 2525);
const HOST = process.env.SOCIPHER_LAB_BIND_HOST || '0.0.0.0';
const TOKEN=process.env.SIMULATION_API_TOKEN;
const ENDPOINT_ID=process.env.ENDPOINT_ID;
if(!TOKEN||TOKEN.length<32||/[\r\n]/.test(TOKEN))throw new Error('Missing or invalid simulation API token');
if(!['endpoint-01','endpoint-02'].includes(ENDPOINT_ID))throw new Error('Invalid endpoint configuration');
const config=JSON.parse(fs.readFileSync(new URL('./config/'+ENDPOINT_ID+'.json',import.meta.url),'utf8'));
const isMail=ENDPOINT_ID==='endpoint-01';
const isIdentity=ENDPOINT_ID==='endpoint-02';
const authBase='http://127.0.0.1:'+PORT;
const smtp={host:'127.0.0.1',port:SMTP_PORT,token:TOKEN};
const mailActions=new Set(['Block sender domain','Quarantine email']);
const identityActions=new Set(['Reset password','Secure account with MFA','Block account','Revoke active sessions']);
db.exec('CREATE TABLE IF NOT EXISTS preparations(resource_id TEXT PRIMARY KEY, target TEXT NOT NULL, kind TEXT NOT NULL);');
const preparation=id=>db.prepare('SELECT * FROM preparations WHERE resource_id=?').get(validRef(id));
const savePreparation=(id,target,kind)=>{
  const prior=preparation(id);
  check(!prior||(prior.target===target&&prior.kind===kind),'This incident already has a different prepared resource',409);
  db.prepare('INSERT OR IGNORE INTO preparations(resource_id,target,kind) VALUES(?,?,?)').run(id,target,kind);
};
retireOwnerNotices();
if(isIdentity)migrateCredentials();
if(isMail) await startSMTP({port:SMTP_PORT,token:TOKEN,host:HOST});
let queue=Promise.resolve();
function enqueue(fn) { const result=queue.then(fn);queue=result.catch(()=>{});return result; }
function respond(res,status,data) {
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(data));
}
async function body(req) {
  let text='';
  for await (const chunk of req){text+=chunk;if(Buffer.byteLength(text)>8192)throw new LabError('Request body too large',413);}
  let input;
  try {input=JSON.parse(text);} catch {throw new LabError('Invalid JSON body');}
  check(input&&typeof input==='object'&&!Array.isArray(input),'Invalid request body');
  return input;
}
const bearer=req=>String(req.headers.authorization||'').replace(/^Bearer /,'');
const envelope=(verified,values)=>({success:verified===true,verified:verified===true,environment:'simulation',endpoint:ENDPOINT_ID,hostname:config.hostname,...values});
// Local lab authentication only; reject external or unauthenticated control requests.
const rate=new Map();
function limitLogin(req) {
  const key=req.socket.remoteAddress, now=Date.now();
  const prior=rate.get(key);
  const current=!prior||now-prior.start>=60000?{start:now,count:0}:prior;
  current.count++;rate.set(key,current);
  if(rate.size>200)for(const [k,v] of rate)if(now-v.start>=60000)rate.delete(k);
  check(current.count<=120,'Lab login rate limit',429);
}
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://127.0.0.1');
    // These are actual login/session endpoints, not privileged simulation controls.
    if(isIdentity&&req.method==='POST'&&url.pathname==='/identity/login'){
      limitLogin(req);const r=login(await body(req));return respond(res,r.status,r.body);
    }
    if(isIdentity&&req.method==='GET'&&url.pathname==='/identity/me'){
      const r=sessionInfo(bearer(req));return respond(res,r.status,r.body);
    }
    if(isIdentity&&req.method==='POST'&&url.pathname==='/identity/logout'){
      const r=logout(bearer(req));return respond(res,r.status,r.body);
    }
    if(!constantEqual(req.headers.authorization,'Bearer '+TOKEN))return respond(res,401,{success:false,message:'Unauthorized'});
    if(req.method==='GET'&&url.pathname==='/health')return respond(res,200,{success:true,endpoint:ENDPOINT_ID,environment:'simulation',labVersion:2,smtp:isMail,identity:isIdentity});
    if(req.method==='GET'&&url.pathname==='/state')return respond(res,200,{success:true,endpoint:ENDPOINT_ID,config,state:isMail?listMail():identityState(),labVersion:2});
    if(req.method==='GET'&&url.pathname==='/events')return respond(res,200,{success:true,endpoint:ENDPOINT_ID,events:events(url.searchParams.get('limit'))});
    if(isMail&&req.method==='GET'&&url.pathname==='/mailbox/message'){
      const message=messageStatus(url.searchParams.get('id'));
      return respond(res,message?200:404,{success:Boolean(message),message});
    }
    if(req.method==='POST'&&url.pathname==='/prepare'){
      const input=await body(req);
      const output=await enqueue(async()=>{
        const id=validRef(input.resourceId);
        const target=isMail?address(input.sender).domain:validAccount(input.target);
        const kind=isMail?'mail':'identity';
        const prior=preparation(id);
        check(!prior||(prior.target===target&&prior.kind===kind),'This incident already has a different prepared resource',409);
        const result=isMail?await prepareEmail(input,smtp):await prepareIdentity(input,authBase);
        if(result.verified===true&&result.prepared)savePreparation(id,target,kind);
        return envelope(result.verified,{...result, target: isMail?id:target});
      });
      return respond(res,output.verified?200:409,output);
    }
    if(req.method==='POST'&&url.pathname==='/actions'){
      const input=await body(req);
      const output=await enqueue(async()=>{
        const {action}=input, id=validRef(input.resourceId), operationId=validRef(input.operationId);
        check(isMail?mailActions.has(action):identityActions.has(action),'Unsupported action for this lab endpoint');
        const target=isMail?(action==='Block sender domain'?validDomain(input.target):validRef(input.target)):validAccount(input.target);
        const prepared=preparation(id);
        check(prepared&&prepared.kind===(isMail?'mail':'identity'),'Prepare the incident lab resource before executing an action',409);
        check(isMail?(action==='Quarantine email'?target===id:target===prepared.target):target===prepared.target,'Action target does not match the prepared resource',409);
        const existing=cachedOperation(operationId,action,target,id);
        if(existing)return existing;
        const result=isMail?await executeEmail(action,target,id,smtp):await executeIdentity(action,target,authBase);
        const output=envelope(result.verified,{action,target,resourceId:id,verification:result.verification,evidence:result.evidence});
        saveOperation(operationId,action,target,id,output);
        return output;
      });
      return respond(res,output.verified?200:409,output);
    }
    respond(res,404,{success:false,message:'Route not found'});
  } catch(error) {
    const status=error instanceof LabError?error.status:500;
    if(status===500)console.error('Lab request failed:',error.name,error.message);
    respond(res,status,{success:false,verified:false,environment:'simulation',endpoint:ENDPOINT_ID,
      message:error instanceof LabError?error.message:'Lab execution failed; inspect endpoint logs'});
  }
});
server.requestTimeout=15000;
server.headersTimeout=5000;
server.listen(PORT,HOST,()=>{audit('lab.started',ENDPOINT_ID,{labVersion:2,smtpPort:isMail?SMTP_PORT:null,auth:isIdentity});});
