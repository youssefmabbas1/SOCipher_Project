import {randomUUID} from 'node:crypto';
import {requestJson} from '../utils/http.js';
import {TraceContent} from './trace-content.js';

const now=()=>new Date().toISOString();
const names=new Set(['triage','plan','investigate','manage','reflect','pinecone_recall','mitre_technique','virustotal_reputation','pinecone_write']);
const finalStatuses=new Set(['pending_human_review','assessed','unverified','diagnostic','completed','failed','resolved','investigated']);
/** One root per investigation; delivery is isolated from model execution. */
export class LangSmithTrace {
  #config; #runId; #transport; #content; #failed=false; #queue=Promise.resolve();
  #controller=new AbortController(); #reflectionCalls=0; #active=new Map(); #sealed=false;
  constructor(config,runId,transport=fetch) {
    this.#config=config;this.#runId=runId;this.#transport=transport;
    this.#content=new TraceContent(config||{});
  }
  get fullDebug(){return this.#content.full;}
  #send(suffix,body){
    if(!this.#config)return;
    this.#queue=this.#queue.then(async()=>{
      if(this.#failed||this.#controller.signal.aborted)return;
      try{
        await requestJson('https://api.smith.langchain.com/runs'+suffix,{
          method:suffix?'PATCH':'POST',body,timeout:3000,discard:true,
          transport:(url,init)=>this.#transport(url,{...init,signal:AbortSignal.any([init.signal,this.#controller.signal])}),
          headers:{'x-api-key':this.#config.key,...(this.#config.workspace?{'x-tenant-id':this.#config.workspace}:{})}
        });
      }catch{this.#failed=true;}
    });
  }
  #open(id,name,inputs,root=false){
    this.#send('',{id,name,run_type:'chain',start_time:now(),session_name:this.#config.project,inputs,
      ...(root?{}:{parent_run_id:this.#runId})});
  }
  #end(id,outputs,inputs){this.#send('/'+id,{end_time:now(),outputs,...(inputs?{inputs}:{})});}
  start(caseInput){
    if(!this.#config)return;
    const inputs={trace_version:'5',data_policy:this.fullDebug?'project_redacted_full_debug':'allowlisted_metadata'};
    if(this.fullDebug&&caseInput){try{this.#content.remember(caseInput);inputs.case=this.#content.project(caseInput);}catch{inputs.case={redaction:'failed'};}}
    this.#open(this.#runId,this.#config.diagnostic?'SOCipher diagnostic':'SOCipher investigation',inputs,true);
  }
  async span(name,fn,context={}){
    if(!this.#config||this.#sealed)return fn();
    const id=randomUUID(),start=Date.now();
    const safeName=names.has(name)?name:'operation';
    const call=name==='reflect'?++this.#reflectionCalls:undefined;
    let inputs={};try{inputs=this.#content.input(name,context);}catch{}
    this.#open(id,safeName,inputs);
    this.#active.set(id,{start,call});
    let result,status='failed',failureType;
    try{result=await fn();status='completed';return result;}
    catch(error){failureType=error?.name==='InvalidOutput'||error?.constructor?.name==='InvalidOutput'?'invalid_output':
      ['AbortError','TimeoutError'].includes(error?.name)?'timeout':'operation_error';throw error;}
    finally{
      let details={};
      try{details=this.#content.output(name,result,context,call);}catch{}
      if(this.#active.delete(id)){
        let updated;
        if(this.fullDebug){try{updated={...inputs,...this.#content.modelInput(context)};}catch{}}
        this.#end(id,{status,duration_ms:Date.now()-start,...(failureType?{failure_type:failureType}:{}),...details},updated);
      }
    }
  }
  async finish(status,report){
    if(!this.#config)return 'disabled';
    this.#sealed=true;
    for(const [id,{start,call}] of this.#active){
      this.#end(id,{status:'failed',failure_type:'investigation_ended',duration_ms:Date.now()-start,...(call?{reflection_call:call}:{})});
    }
    this.#active.clear();
    const output={status:finalStatuses.has(status)?status:'other'};
    if(report){
      output.verification=report.verification?.status;
      output.model_calls=report.calls?.length;
      if(this.fullDebug){try{output.report=this.#content.project({mode:report.mode,verification:report.verification,
        severity:report.severity,reviewHistory:report.reviewHistory,investigation:report.investigation,
        manager:report.manager,unverifiedDraft:report.unverifiedDraft,failure:report.failure,retrieval:report.retrieval});}catch{}}
    }
    this.#end(this.#runId,output);
    // All writes preserve root/child order; a failing network cannot hold intake indefinitely.
    let timer;
    await Promise.race([this.#queue,new Promise(resolve=>{timer=setTimeout(()=>{this.#failed=true;this.#controller.abort();resolve();},6000);})]);
    clearTimeout(timer);
    return this.#failed?'unavailable':'sent';
  }
}
export function createTrace(config,runId,transport=fetch){return new LangSmithTrace(config,runId,transport);}
