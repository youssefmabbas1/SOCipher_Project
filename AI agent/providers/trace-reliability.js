// Complements the existing LangSmith adapter without replacing its full-debug projection.
// On early exits, publish bounded diagnosis for the root even when model spans were incomplete.
import {createTrace} from './langsmith.js';
import {requestJson} from '../utils/http.js';

const bounded=(x,n=180)=>String(x ?? '')
  .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'[IP]')
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[EMAIL]')
  .replace(/\b(?:sk-proj-|sk-|pcsk_|lsv2_pt_)[A-Za-z0-9_-]{12,}\b/g,'[KEY]')
  .replace(/[\x00-\x1f<>]/g,' ').slice(0,n);
const limitedRecord=(input)=>{
  const alert=input?.alert||input?.case?.alert||{};
  return {
    alert_id:bounded(alert.id,80), category:bounded(alert.category,80),
    original_severity:bounded(alert.severity,20), source_ip_present:Boolean(alert.sourceIp),
    context_redacted:true
  };
};
const summary=(report,status)=>({
  status:bounded(status,40),
  failure_reason:bounded(report?.failure,280),
  failure_stage:bounded(report?.failureStage||'not_reported',60),
  failure_kind:bounded(report?.failureKind||'not_reported',60),
  verification_status:bounded(report?.verification?.status,40),
  review_attempts:Array.isArray(report?.reviewHistory)?report.reviewHistory.length:0,
  reflection_issues:(Array.isArray(report?.reviewHistory)?report.reviewHistory.at(-1)?.issues:[]||[])
    ?.slice(0,3).map(s=>bounded(s,180))||[],
  model_calls:Array.isArray(report?.calls)?report.calls.map(c=>({
    role:bounded(c.role,24), completed:c.completed===true,
    input_tokens:Number(c.inputTokens)||0,output_tokens:Number(c.outputTokens)||0,
    inference_ms:Number(c.ms)||0
  })).slice(-10):[]
});
export function createReliableTrace(config,runId,transport=fetch){
  const trace=createTrace(config,runId,transport);
  let initial;
  async function patch(payload){
    if(!config?.key)return;
    try {
      await requestJson('https://api.smith.langchain.com/runs/'+runId,{
        method:'PATCH',body:payload,timeout:2800,transport,
        discard:true,headers:{'x-api-key':config.key,...(config.workspace?{'x-tenant-id':config.workspace}:{})}
      });
    } catch (error) {
      // An investigation deadline can abort its scoped transport; try bounded independent fetch.
      if(transport!==fetch){
        try{
          await requestJson('https://api.smith.langchain.com/runs/'+runId,{
            method:'PATCH',body:payload,timeout:2200,discard:true,
            headers:{'x-api-key':config.key,...(config.workspace?{'x-tenant-id':config.workspace}:{})}
          });
          return;
        }catch{}
      }
      // Tracing is observability, not authorization; never fail the investigation on trace loss.
      if(process.env.SOCIPHER_DIAG_LOGS!=='false')
        console.warn('[SOCipher trace] Root diagnostic delivery unavailable.');
    }
  }
  return {
    get fullDebug(){return trace.fullDebug;},
    async start(input){
      initial=input;
      const result=await trace.start(input);
      // Preserve rich root inputs when full-debug already handles them.
      if(!trace.fullDebug)await patch({inputs:{case:limitedRecord(input),trace_detail:'summary'}});
      return result;
    },
    span(name,fn,context){return trace.span(name,fn,context);},
    async finish(status,report){
      const result=await trace.finish(status,report);
      // Early-exit reports must be actionable in LangSmith; diagnostics contain no raw credentials.
      if(report?.status==='unverified'||report?.mode==='failed')
        await patch({inputs:{case:limitedRecord(initial),trace_detail:'early_failure'},
          outputs:summary(report,status),error:bounded(report?.failure||'SOCipher investigation unverified',240)});
      return result;
    }
  };
}
