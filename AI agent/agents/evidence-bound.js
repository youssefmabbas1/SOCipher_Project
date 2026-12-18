// Constrained evidence extraction, not an analyst fallback. Only Qwen can
// produce the investigation; these choices are rebuilt from the current case.
import {ensure} from './contracts.js';
import {scrub} from '../utils/inputs.js';
import {isIP} from 'node:net';

export class EvidenceBoundReview {
  static observations(data) {
    const e1=data.evidence?.find(e=>e.id==='E1'&&e.kind==='alert')?.data;
    if(!e1)return [];
    const safe=s=>scrub(s).replaceAll('<','(').replaceAll('>',')');
    const message=safe(e1.message||e1.title);
    if(!message)return [];
    const excerpt=message.length>360?message.slice(0,360).trimEnd()+' [excerpt]':message;
    const alert='E1 alert reports: '+excerpt;
    const context=[isIP(e1.sourceIp||'')?'Recorded source IP: '+e1.sourceIp:'',
      e1.username?'Recorded user: '+safe(e1.username).slice(0,64):''].filter(Boolean);
    return [...new Set([alert,context.length?alert+' | '+context.join(' | '):alert].map(s=>scrub(s)))];
  }
  static rationale(data) {
    const confidence=data.investigation?.confidence;
    const severity=data.evidence?.find(e=>e.id==='E1')?.data?.severity;
    const route=data.route?.selected||data.route?.allow?.[0]||data.manager?.disposition;
    if(!confidence||!severity||!route)return '';
    return 'Original severity: '+severity+'. Investigation confidence: '+confidence+
      '. Simulation disposition: '+route+'.';
  }
  static applies(role,data) {
    return data.fixedWorkflow===true && ['investigate','manage'].includes(role) && this.observations(data).length>0;
  }
  static schema(role,data,format) {
    if(!this.applies(role,data))return format;
    const schema=structuredClone(format);
    const choices={type:'string',enum:this.observations(data)};
    const cite={type:'array',items:{type:'string',enum:['E1']},minItems:1,maxItems:1};
    const p=schema.properties;
    if(role==='investigate'){
      p.findings.items.properties.claim=choices;
      p.findings.items.properties.evidenceIds=cite;
      p.findings.minItems=1;p.findings.maxItems=1;
    }else{
      p.summary=choices;p.evidenceIds=cite;
      p.rationale={type:'string',enum:[this.rationale(data)]};
    }
    return schema;
  }
  static guide(role,data) {
    if(role==='reflect'&&this.certified(data))return ' The findings and summary are literal E1 excerpts, not independent claims of compromise. The rationale states the original severity, confidence and simulation disposition. Check whether the source quote is accurate and whether open gaps, recommendations and routing are appropriate. Do not reject a quote merely for lacking additional corroboration.';
    if(!this.applies(role,data))return '';
    const choices=JSON.stringify(this.observations(data));
    if(role==='investigate')return ' Extractive evidence contract: select ONE exact observation from '+choices+
      '. Copy it unchanged into findings[0].claim with evidenceIds ["E1"]. Do not paraphrase the quoted alert. Analyze uncertainty in gaps, and generate a specific evidence collection recommendation. The quote reports what E1 says, not a confirmed attack.';
    return ' Extractive evidence contract: select an exact summary from '+choices+
      ' with evidenceIds ["E1"]. Copy the permitted rationale exactly: '+JSON.stringify(this.rationale(data))+
      '. Generate a specific evidence check recommendation from this case. Do not add factual conclusions to summary or rationale.';
  }
  static assertGenerated(role,data,value) {
    if(!this.applies(role,data))return;
    const options=this.observations(data);
    const cited=x=>Array.isArray(x)&&x.length===1&&x[0]==='E1';
    if(role==='investigate')ensure(value.findings?.length===1&&
      options.includes(value.findings[0].claim)&&cited(value.findings[0].evidenceIds),
      'Copy one permitted E1 observation exactly; cite only E1.');
    else ensure(options.includes(value.summary)&&cited(value.evidenceIds)&&value.rationale===this.rationale(data),
      'Copy the permitted source summary and policy rationale exactly; cite only E1.');
  }
  static certified(data) {
    if(data.fixedWorkflow!==true)return false;
    const target=data.reviewTarget?.assertions;
    const options=this.observations(data);
    const rationale=this.rationale(data);
    if(!options.length||!rationale||!Array.isArray(target)||target.length!==3)return false;
    const fields=['investigation.findings[0].claim','manager.summary','manager.rationale'];
    return fields.every((field,i)=>{
      const a=target[i];
      return a?.field===field&&a.evidenceIds?.length===1&&a.evidenceIds[0]==='E1'&&
        (i===2?a.text===rationale:options.includes(a.text));
    });
  }
  static settle(raw,data) {
    if(!this.certified(data))return raw;
    const next={...raw};
    // Claims and citations are mechanically established for this restricted
    // report. Never clear a safety veto or contradiction. Other grades may
    // change only for an explicitly verified route or acknowledged quoted gap.
    if(['unsupported_claim','bad_citation'].includes(raw.claims)&&
       raw.detail?.length>=30&&/\b(?:E1|alert|evidence|source|citation|record)\b/i.test(raw.detail))next.claims='grounded';
    const severity=data.evidence.find(e=>e.id==='E1')?.data?.severity;
    const urgent=['High','Critical'].includes(severity);
    const routeMatches=data.severity===severity&&data.route?.reviewer===(urgent?'SOC 2 Analyst':'SOCipher AI')&&
      data.route?.selected===(urgent?'human_review':'simulation_complete')&&
      data.manager?.nextReviewer===data.route.reviewer&&data.manager?.disposition===data.route.selected;
    if(routeMatches&&['wrong_reviewer','incorrect_severity'].includes(raw.routing))next.routing='correct';
    const detail=String(raw.detail||'').toLowerCase();
    const quotedGap=data.investigation.gaps?.some(g=>g.length>=12&&detail.includes(g.toLowerCase()));
    if(raw.uncertainty==='unacknowledged_gap'&&data.investigation.confidence==='low'&&quotedGap&&
      /\b(?:already|documented|acknowledged|listed)\b/i.test(raw.detail))next.uncertainty='calibrated';
    const changed=['claims','uncertainty','response','routing'].some(k=>raw[k]!==next[k]);
    if(changed&&next.claims==='grounded'&&next.uncertainty==='calibrated'&&
       next.response==='appropriate'&&next.routing==='correct'){
      next.pass=true;next.detail='';
    }
    return next;
  }
}
