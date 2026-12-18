import {AgentConfig} from './config/config.js';
import {backfill} from './services/reputation.js';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {web, ai, q, one, env, requireThat, webName, checkIntake} from './database/connection.js';
import {ensureArrivalClock} from './services/resolution-sla.js';
import {deadlines} from './services/incidents.js';
import {website} from './services/website.js';
import {feedback, validatePolicies} from './services/actions.js';
import {dashboard,activityReport} from './services/dashboard.js';
import {engine, processOne, indexOne} from './core/worker.js';
import http from 'node:http';

/** Main application facade. Its lifecycle, routes and scheduling are unchanged. */
export class AgentServer {
  constructor(environment=env) {
    this.env=environment;
    this.intervals=new AgentConfig(environment).intervals;
    this.port=Number(environment.AGENT_PORT||3200);
    this.phpPort=Number(environment.PHP_PORT||3299);
    this.local='127.0.0.1';
    this.base='http://'+this.local+':'+this.port;
    this.upstream='http://'+this.local+':'+this.phpPort;
    this.token=randomBytes(32).toString('hex');
    this.manual=environment.SOCIPHER_MANUAL_DEMO==='1';
    this.make=null;
    this.leader=null;
    this.server=null;
    this.child=null;
  }

  json(res,status,data) {
    res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
    res.end(JSON.stringify(data));
  }

  async body(req) {
    const chunks=[];let length=0;
    for await(const part of req){length+=part.length;requireThat(length<=65536,'Body too large',413);chunks.push(part);}
    try{return JSON.parse(Buffer.concat(chunks).toString());}catch{requireThat(false,'Invalid JSON',400);}
  }

  async api(op,b) {
    const r=await fetch(this.base+'/ai/internal/'+op,{method:'POST',headers:{authorization:'Bearer '+this.token,'content-type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(15000)});
    requireThat(r.ok,'Bridge unavailable',r.status);return r.json();
  }

  notifyWebsite() {
    if(this.child?.connected)this.child.send({type:'dashboard-change'},()=>{});
  }

  proxy(req,res) {
    const headers={...req.headers,host:this.local+':'+this.phpPort};
    if(headers.origin)headers.origin=this.upstream;
    const dest=http.request(this.upstream+req.url,{headers,method:req.method},r=>{
      res.writeHead(r.statusCode,r.headers);r.pipe(res);
    });
    dest.on('error',()=>{if(!res.headersSent)this.json(res,502,{error:'PHP service unavailable'});else res.destroy();});
    res.on('close',()=>dest.destroy());
    req.pipe(dest);
  }

  async handle(req,res) {
    try{
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Cache-Control','no-store');
      const allowed=[this.local+':'+this.port,'localhost:'+this.port];
      requireThat(allowed.includes(req.headers.host)&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host),'Use the local website',403);
      requireThat(req.url.startsWith('/')&&!req.url.startsWith('//'),'Invalid request',400);
      const url=new URL(req.url,this.base),path=url.pathname;
      if(!path.startsWith('/ai/'))return this.proxy(req,res);
      if(path.startsWith('/ai/internal/')){
        requireThat(req.method==='POST'&&req.headers.authorization==='Bearer '+this.token,'Unauthorized',401);
        const op=path.slice(13);
        const result=await website(op,await this.body(req));
        if(op!=='released')this.notifyWebsite();
        return this.json(res,200,result);
      }
      const auth=await fetch(this.upstream+'/api/auth/me',{headers:{cookie:req.headers.cookie||''},redirect:'error'});
      requireThat(auth.ok,'Sign in required',401);
      const user=(await auth.json()).user;
      if(req.method==='GET'&&path==='/ai/api/activity-report')return this.json(res,200,await activityReport(user));
      if(req.method==='GET'&&path==='/ai/api/cases')return this.json(res,200,await dashboard(user,url.searchParams.get('incident')));
      const fn=new Map([['/ai/api/feedback',feedback]]).get(path);
      requireThat(fn&&req.method==='POST','Unknown operation',404);
      requireThat(req.headers.origin==='http://'+req.headers.host&&req.headers['content-type']==='application/json'&&req.headers['x-socipher']==='agent','Invalid request',403);
      const b=await this.body(req);
      requireThat(typeof b?.run==='string'&&b.run.length===36&&typeof b.ticket==='string'&&b.ticket.length<=64&&
        Object.values(b).every(v=>typeof v==='string'&&v.length<=600),'Invalid parameters',400);
      const result=await fn(b,user);
      this.notifyWebsite();
      return this.json(res,200,result);
    }catch(e){this.json(res,e.status||500,{error:e.status?e.message:'Unable to complete operation'});if(!e.status)console.error(e.code||e.name);}
  }

  loop(name,delay,work) {
    const next=async()=>{try{await work();}catch(e){console.error(name,e.code||e.status||e.name);}finally{setTimeout(next,delay);}};
    next();
  }

  async start() {
    // Preserve setup and lock order: configure -> check -> lock -> clock -> website -> queue.
    this.make=this.manual?null:await engine();
    await checkIntake();
    await validatePolicies();
    this.leader=await web.getConnection();
    if(!(await one(this.leader,"SELECT GET_LOCK(?,0) AS ok",['worker_'+webName])).ok)
      throw Error('Stop the running SOCipher agent before starting another instance.');
    this.leader.on('error',()=>process.exit(1));
    await ensureArrivalClock(this.leader);

    this.server=http.createServer(this.handle.bind(this));
    const siteEnv={...this.env,SOCIPHER_AGENT:'1',PORT:String(this.phpPort),DB_NAME:webName,SOCIPHER_CLOCK_RESUME:process.argv.includes('--resume')?'1':'0'};
    for(const key of Object.keys(siteEnv))if(/^(OLLAMA|OPENAI|LANGCHAIN|PINECONE|VT_|LANGSMITH|AI_DB_|SOCIPHER_SERVICE_TOKEN)/.test(key))delete siteEnv[key];
    const root=fileURLToPath(new URL('../',import.meta.url));
    this.child=spawn(process.execPath,['server.js'],{cwd:root,env:siteEnv,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
    this.child.stderr.on('data',s=>console.error(s.toString().slice(0,300)));
    this.child.on('exit',()=>process.exit(1));
    process.on('exit',()=>this.child.kill());
    for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>process.exit(0));
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('PHP startup timed out')),20000);
      this.child.stdout.on('data',s=>{const output=s.toString();process.stdout.write(output);if(output.includes('Connected to '+webName)){clearTimeout(timer);resolve();}});
    });
    if(!this.manual)await q(ai,"UPDATE ai_alert_processing SET stage='retry' WHERE stage IN ('opening','triage','investigating','verifying')");
    this.server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port '+this.port+' is busy. Stop the previous launcher or change AGENT_PORT.':e.code);process.exit(1);});
    const bind=this.env.AGENT_BIND_HOST||this.local;
    if(![this.local,'0.0.0.0'].includes(bind))throw Error('Invalid AGENT_BIND_HOST');
    this.server.listen(this.port,bind,async()=>{
      console.log('SOCipher | '+this.base+' | '+(this.manual?'Manual demo':'Ollama configured '+(this.env.OLLAMA_MODEL||'qwen3.5:2b'))+' | '+(this.env.SIM_FIREWALL_URL&&this.env.SIMULATION_API_TOKEN?'simulation firewall configured':'simulation firewall not configured'));
      this.loop('deadlines',this.intervals.deadlines,async()=>{if(await deadlines())this.notifyWebsite();});
      if(!this.manual){
        this.loop('queue',this.intervals.queue,()=>processOne(this.api.bind(this),this.make));
        this.loop('reputation',this.intervals.reputation,backfill);
        this.loop('memory',this.intervals.memory,()=>indexOne(this.make));
      }
      this.loop('database',this.intervals.database,()=>q(this.leader,'SELECT 1'));
    });
  }
}

await new AgentServer().start();
