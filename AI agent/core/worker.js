import {limitedClient} from '../mcp/limit.js';
import {queueLookup} from '../services/reputation.js';
import {enrich, writeEvidence} from '../services/intelligence.js';
import {verified} from './response.js';
import {q, one, ai, txn, id64, env, current, web} from '../database/connection.js';
import {policy} from '../services/actions.js';
import {InvestigationEngine} from './engine.js';
import {AgentConfig,MODEL} from '../config/config.js';
import {AlertRepository} from '../repositories/AlertRepository.js';
import {IncidentRepository} from '../repositories/IncidentRepository.js';
import {MemoryRepository} from '../repositories/MemoryRepository.js';

export async function engine(){
 const config=new AgentConfig().live();
 return run=>{
  const agent=new InvestigationEngine(config,{connect:limitedClient,run});
  return {investigate:agent.investigate.bind(agent),store:agent.store,write:config.store?.writeMemory};
 };
}
/** Owns one alert-processing pass; DB and API behavior are unchanged. */
export class AlertWorker {
  constructor({alerts=new AlertRepository(), incidents=new IncidentRepository(), memories=new MemoryRepository()}={}) {
    this.alerts=alerts;
    this.incidents=incidents;
    this.memories=memories;
  }
  async stage(job,name,ticket){
 await this.alerts.stage(job,name,ticket);
}
  async processOne(api,make){
 const {run,rows}=await api('released',{});
 const now=Date.now();
 await this.alerts.enqueue(run,rows,now);
 const job=await this.alerts.next(run,now);
 if(!job)return;
 const claim=await this.alerts.claim(job,now);
 if(!claim.affectedRows)return;
 try{
  const {ticket,payload,closed,manual}=await api('open',{run,alert:job.alert_id,seq:job.seq});
  if(manual)return this.stage(job,'manual_ticket',ticket);
  if(closed)return this.stage(job,closed==='resolved'?'resolved':'closed',ticket);
  await this.stage(job,'opening',ticket);
  const transition=await api('investigate',{run,ticket});
  if(transition.closed)return this.stage(job,'closed',ticket);
  await this.stage(job,'investigating',ticket);
  const key=[run,ticket];
  const previous=await this.incidents.findReport(...key);
  const {investigate}=make(run);
  const proposal=await policy(payload.alert);
  proposal.eventCount=payload.alert.groupSize;
  proposal.fixedWorkflow=true;

  let report=previous?JSON.parse(previous.report):null;
  if(!report){
   try{
    report=await investigate(payload,name=>this.stage(job,name,ticket),proposal);
   }catch(error){
    // A malformed source or failed investigator is recorded as incomplete.
    // No fabricated analysis and no new inference retry at the worker level.
    report={runId:id64(),provider:'ollama',model:MODEL,mode:'failed',sourceLogId:payload.alert.id,
      category:payload.alert.category,severity:payload.alert.severity,
      verification:{status:'incomplete'},failure:'Investigation could not start or complete ('+
        String(error.name||'Error').slice(0,60)+')',calls:[],checks:[],references:[],warnings:[],
      evidence:[{id:'E1',kind:'alert',data:payload.alert}]};
   }
  }
  const passed=verified(report);
  if(!previous){
   report.severity=payload.alert.severity;
   report.evidence??=[{id:'E1',kind:'alert',data:payload.alert}];
   if(passed){
    report.evidence.push({id:'G1',kind:'source_group',data:{events:payload.alert.group}});
    await enrich(report,payload.alert,payload.logs);
    report.status='assessed';
   }else{
    report.mode='failed';
    report.status='unverified';
    report.failure||='Report failed final validation';
    if(report.verification.status==='passed')report.verification.status='rejected';
   }
   report.vtStatus=report.checks?.find(c=>c.tool==='virustotal_reputation')?.status||report.vtStatus;
   queueLookup(report,env.ALLOW_VT_LOOKUPS==="true");
   delete report.oversight;delete report.incidentDraft;
   await txn(ai,async db=>{
    await this.incidents.insert(db,key,report,payload.alert,job.alert_id);
    for(const [index,step] of (report.plan?.steps||[]).entries()){
     const outcome=report.checks?.find(c=>c.checkId===step.checkId);
     await this.incidents.planStep(db,key,index,step,report.plan.objective,outcome);
    }
    await writeEvidence(db,'',key,report);
   });
  }
  const response=await api('publish',{run,ticket,passed,summary:passed?report.triage.summary:undefined,
    aiNotes:passed?report.notes:'Unverified investigation. '+(report.failure||'No verified Ollama report.'),
    notes:passed?report.investigation.findings.map(f=>f.claim+' ['+f.evidenceIds.join(', ')+']').join('\n'):undefined});
  console.info('Ticket',ticket,'source severity',payload.alert.severity,'workflow',response.stage,'verification',report.verification.status);
  await this.stage(job,response.stage||'preserved',ticket);
 }catch(error){
  console.error('Job',job.seq,'failed',error.code||error.status||error.name);
  await this.alerts.retry(job,error);
 }
}
  async indexOne(make){
 const run=(await current(web)).id;
 const {write,store}=make(run);
 if(!write)return;
 const item=await this.memories.next(run);
 if(!item||(!item.ticket.startsWith('hist:')&&!verified(JSON.parse(item.report))))return;
 const id=await store.record(item.ticket,item.summary,item.available,!!item.confirmed,item.alert_id||item.ticket.slice(5));
 await this.memories.markIndexed(run,item,id);
}

}
const defaultWorker = new AlertWorker();
export const processOne = (api,make) => defaultWorker.processOne(api,make);
export const indexOne = make => defaultWorker.indexOne(make);
