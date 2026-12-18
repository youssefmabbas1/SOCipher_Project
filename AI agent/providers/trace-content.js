// Explicit, opt-in project tracing. Never serialize credentials or request headers.
import {createHash} from 'node:crypto';
import {isIP} from 'node:net';

const secretField=/^(?:api[_-]?key|.*[_-]api[_-]?key|key|.*password|passwd|secret|.*token|authorization|cookie|headers|raw_event|raw_record|raw_text|thinking|reasoning)$/i;
const identityField=/^(?:username|user|account|hostname|host|asset|sender|email)$/i;
const alias=(kind,value)=>'['+kind+':'+createHash('sha256').update(String(value)).digest('hex').slice(0,8)+']';
const allowedCodes=new Set(['unsupported_claim','bad_citation','contradiction','unacknowledged_gap','overconfident','unsafe_action','false_execution','premature_closure','wrong_reviewer','incorrect_severity']);
const gradeValues=new Set(['grounded','calibrated','appropriate','correct',...allowedCodes]);
const roles=new Set(['triage','plan','investigate','manage','reflect']);
const statuses=new Set(['ok','unavailable','disabled','not_found','rate_limited','error','invalid','limited','budget','skipped','failed','completed','not_applicable']);
const knownSeverity=new Set(['Informational','Low','Medium','High','Critical']);
const knownCategory=new Set(['Phishing','Network Attack','Unauthorized Access']);
const finite=(x)=>Number.isFinite(x)?x:undefined;
const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined).map(k=>[k,obj[k]]));

export class TraceContent {
  constructor(config={}) {
    this.full=config.fullDebug===true;
    this.identities=new Map();
    this.secrets=[config.key,...Object.entries(process.env)
      .filter(([k])=>/KEY|TOKEN|PASSWORD|PASS$|SECRET/i.test(k)).map(([,v])=>v)]
      .filter(v=>typeof v==='string'&&v.length>=8);
  }
  remember(value,depth=0){
    if(depth>10||!value||typeof value!=='object')return;
    for(const [k,v] of Object.entries(value)){
      if(identityField.test(k)&&typeof v==='string'&&v.length>=4)this.identities.set(v,alias('identity',v));
      else if(v&&typeof v==='object')this.remember(v,depth+1);
    }
  }
  text(value) {
    let s=String(value);
    for(const secret of this.secrets)s=s.split(secret).join('[redacted]');
    for(const [identity,replacement] of this.identities)s=s.split(identity).join(replacement);
    return s.replace(/\b(?:bearer\s+\S+|(?:lsv2|ls__|sk)-?[a-zA-Z0-9_-]{12,})/gi,'[redacted]')
      .replace(/\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|authorization|cookie)\s*["']?\s*[:=]\s*["']?[^"',\s}]+/gi,'[redacted]')
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,x=>alias('email',x))
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,x=>isIP(x)?alias('ip',x):x)
      .replace(/(?<![\w:])(?:[\da-f]{0,4}:){2,}[\da-f:.%]+/gi,x=>isIP(x)?alias('ip',x):x)
      .slice(0,14000);
  }
  project(value,depth=0,key='') {
    if(secretField.test(key))return '[redacted]';
    if(value===null||typeof value==='boolean'||typeof value==='number')return value;
    if(depth>10)return '[depth limit]';
    if(typeof value==='string')return identityField.test(key)&&value?alias('identity',value):this.text(value);
    if(Array.isArray(value))return value.slice(0,40).map(x=>this.project(x,depth+1,key));
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).slice(0,80)
      .filter(([k])=>!['__proto__','constructor','prototype'].includes(k))
      .map(([k,v])=>[this.text(k),this.project(v,depth+1,k)]));
    return undefined;
  }
  input(name,ctx={}) {
    const d=ctx.data||{}, a=d.evidence?.[0]?.data||{};
    const base=roles.has(name)?{role:name,validation_attempt:ctx.attempt,
      category:knownCategory.has(a.category)?a.category:undefined,severity:knownSeverity.has(a.severity)?a.severity:undefined,
      evidence_ids:d.evidence?.map(e=>e.id).filter(id=>/^E\d+$/.test(id)),evidence_count:d.evidence?.length,
      memory_context_count:d.context?.length||0,correction_count:d.corrections?.length||0,fixed_workflow:d.fixedWorkflow===true}
      :name==='mitre_technique'?{technique_id:/^T\d{4}(?:\.\d{3})?$/.test(ctx.args?.techniqueId)?ctx.args.techniqueId:undefined}
      :name==='virustotal_reputation'?{indicator_type:['ipv4','domain','sha256','url'].includes(ctx.args?.type)?ctx.args.type:undefined}:{};
    if(this.full) {
      if(ctx.data){this.remember(ctx.data);base.case_context=this.project(ctx.data);}
      if(ctx.args)base.tool_arguments=this.project(ctx.args);
    }
    return base;
  }
  modelInput(ctx={}){
    if(!this.full)return {};
    return {model_messages:this.project(ctx.debug?.messages),response_schema_fields:this.project(ctx.debug?.schemaFields)};
  }
  output(name,result,ctx={},reflectionCall) {
    const c=ctx.metrics?.()||{};
    const out=roles.has(name)?{model:c.model==='qwen3.5:2b'?c.model:undefined,model_completed:c.completed,
      input_tokens:finite(c.inputTokens),output_tokens:finite(c.outputTokens),
      total_tokens:Number.isFinite(c.inputTokens)&&Number.isFinite(c.outputTokens)?c.inputTokens+c.outputTokens:undefined,
      inference_ms:finite(c.ms),stop_reason:['stop','length'].includes(c.stop)?c.stop:undefined}: {};
    if(name==='reflect'){
      out.reflection_call=reflectionCall;
      if(typeof result?.pass==='boolean'){
        out.review_passed=result.pass;
        out.issue_count=result.issues.length;
        out.issue_codes=[...new Set(result.issues.map(x=>x.match(/^\w+\s*\/\s*([a-z_]+):/)?.[1]).map(x=>allowedCodes.has(x)?x:'other'))];
      }
      const raw=ctx.rawGrades?.();
      if(typeof raw?.pass==='boolean')out.raw_review_passed=raw.pass;
      const grades=ctx.grades?.();
      if(grades)out.grades=Object.fromEntries(Object.entries(pick(grades,['claims','uncertainty','response','routing'])).filter(([,v])=>gradeValues.has(v)));
    }
    if(name==='pinecone_recall'&&result){out.memory_count=result.context?.length||0;out.partial=result.partial===true;}
    if(name==='mitre_technique'&&result){out.tool_status=statuses.has(result.status)?result.status:'other';if(/^T\d{4}(?:\.\d{3})?$/.test(result.techniqueId))out.technique_id=result.techniqueId;}
    if(name==='virustotal_reputation'&&result){
      out.tool_status=statuses.has(result.status)?result.status:'other';
      for(const field of ['malicious','suspicious','harmless','undetected'])out[field]=finite(result[field]);
    }
    if(this.full){
      if(name==='reflect'&&ctx.rawGrades?.())out.raw_grades=this.project(ctx.rawGrades());
      if(ctx.debug?.raw!==undefined)out.model_response=this.project(ctx.debug.raw);
      if(result!==undefined)out.validated_result=this.project(result);
    }
    return out;
  }
}
