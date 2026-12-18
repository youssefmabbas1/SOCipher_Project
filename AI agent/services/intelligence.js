import {isIP} from 'node:net';
import {scrub} from '../utils/inputs.js';
import {validIndicator, createTools} from '../mcp/tools.js';
import {toolConfig} from '../config/config.js';
import {menuFor} from '../agents/planner.js';
import {q} from '../database/connection.js';

const firstIp=(...values)=>values.find(x=>typeof x==='string'&&isIP(x))||'';
const parse=x=>{try{return JSON.parse(x)||{};}catch{return {};}};
const compact=obj=>Object.fromEntries(Object.entries(obj).filter(([,v])=>v!=null&&v!==''));
export function observe(...args){ return defaultIntelligenceService.observe(...args); }
export function indicators(...args){ return defaultIntelligenceService.indicators(...args); }
export async function nearby(...args){ return defaultIntelligenceService.nearby(...args); }
export function brief(...args){ return defaultIntelligenceService.brief(...args); }
export async function enrich(...args){ return defaultIntelligenceService.enrich(...args); }
export async function writeEvidence(...args){ return defaultIntelligenceService.writeEvidence(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class IntelligenceService {
  observe(row){
   const raw=parse(row.raw_event),ev=raw.event||{},data=ev.data||{};
   const msg=ev.full_log||raw.record||raw.description||row.ai_original_title||row.title;
   const text=typeof msg==='string'?msg:JSON.stringify(msg),inner=parse(text);
   const vpn=text.match(/^\S+ \S+ (?:([^/\s]+)\/)?([\d.]+):\d+\s/);
   const sourceIp=firstIp(row.source_ip,data.srcip,data.src_ip,raw.source_address,inner.source?.ip,inner.sourceIp,
    text.match(/\b(?:rip|rhost|addr|src|srcip|src_ip)=([\da-f.:]+)/i)?.[1],text.match(/^([\d.]+)\s+-\s+/)?.[1],vpn?.[2],text.match(/\bfrom ([\da-f.:]+) port \d+/i)?.[1],text.match(/\bquery\[.*?\] \S+ from ([\da-f.:]+)/i)?.[1]);
   const account=[data.srcuser,data.dstuser,inner.user?.name,inner.account,text.match(/(?:user=<|acct=")([^>"]+)/i)?.[1],
    text.match(/\bsudo:\s+(\S+)\s*:\s*TTY=/)?.[1],text.match(/\bsu\[\d+\]:\s+[+-]\s+\S+\s+[^: ]+:(\S+)/)?.[1],
    text.match(/(?:of user |session opened for user )([\w.-]+)/i)?.[1]?.replace(/\.$/,''),vpn?.[1]].find(x=>x&&x!=='?'&&x!=='-'&&typeof x==='string');
   const domain=raw.sender_header?.match(/@([a-z0-9.-]+\.[a-z]{2,})/i)?.[1]?.toLowerCase();
   const hostname=scrub(inner.host?.name||inner.agent?.hostname||row.agent_name||'',110);
   const telemetry=!!inner.system?.cpu;
   const service=data.proto||data.protocol||text.match(/\{(TCP|UDP|ICMP)\}/i)?.[1]||'';
   const summary=telemetry?'Host observation on '+hostname+'. Correlate login and privilege activity.':
    row.category==='Phishing'?'Message from '+(domain||'an unidentified sender')+' | '+(raw.subject_header||row.ai_original_title||row.title):
    data.alert?.signature||text;
   return {id:row.id,sourceIp,hostname,username:scrub(account,96).replace(/^[<\s]+|[>\s]+$/g,""),domain,telemetry,
    message:scrub(summary,300),timestamp:row.event_time_utc?row.event_time_utc.replace(' ','T')+'Z':null,
    destinationIp:scrub(data.dest_ip||row.destination_address||'',100),protocol:service,port:data.dest_port||row.destination_address?.match(/:(\d+)$/)?.[1]||'',rule:row.rule_id||''};
  }

  indicators(a){
   return [['domain',a.domain],['ipv4',a.sourceIp]].filter(([t,v])=>validIndicator(t,v)).slice(0,1).map(([type,value])=>({type,value}));
  }

  async nearby(db,a){
   if(!a.timestamp)return [];
   const host=(a.hostname||"").replaceAll('-','_'),time=a.timestamp.slice(0,-1).replace('T',' ');
   const filters=[];
   const args=[time,time,a.id];
   if(a.sourceIp){filters.push('s.source_ip=?');args.push(a.sourceIp);}
   if(host&&a.category==='Unauthorized Access'){
    filters.push("(s.provider_code='telemetry' AND s.agent_name IN (?,?) AND s.agent_name<>'monitoring')");args.push(host,a.hostname);
   }
   if(a.domain){filters.push("(s.category='Phishing' AND JSON_VALUE(s.raw_event,'$.sender_header') LIKE ?)");args.push('%@'+a.domain+'%');}
   if(!filters.length)return [];
   const rows=await q(db,"SELECT s.id,s.source_ip,s.agent_name,s.title,s.category,s.rule_id,s.event_time_utc,s.destination_address,s.raw_event FROM siem_alerts s LEFT JOIN logs l ON s.id=l.id WHERE s.event_time_utc BETWEEN DATE_SUB(?,INTERVAL 30 MINUTE) AND ? AND s.id<>? AND (l.id IS NULL OR l.ai_released IS NOT NULL) AND ("+filters.join(' OR ')+") ORDER BY s.event_time_utc DESC,s.id LIMIT 70",args);
   const candidates=rows.map(observe).filter(x=>!x.telemetry&&(a.sourceIp&&a.sourceIp===x.sourceIp||host&&host===x.hostname.replaceAll('-','_')||a.domain&&a.domain===x.domain));
   // Include identity and network context without assigning a peer identity to the original alert.
   const first=[candidates.find(x=>x.username),candidates.find(x=>x.sourceIp)];
   return [...new Set([...first,...candidates].filter(Boolean))].slice(0,6).sort((a,b)=>b.timestamp.localeCompare(a.timestamp));
  }

  brief(data){
   if(data.result)return compact({indicator:data.indicator?.value,provider:data.result.provider,malicious:data.result.malicious,suspicious:data.result.suspicious,harmless:data.result.harmless,undetected:data.result.undetected,lastAnalysisEpoch:data.result.lastAnalysisEpoch});
   return compact({id:data.id,at:data.timestamp,host:data.hostname,account:data.username,ip:data.sourceIp,to:data.destinationIp,domain:data.domain,rule:data.rule||data.eventId,protocol:data.protocol,port:data.port,event:scrub(data.message,185)});
  }

  async enrich(report,a,logs,{historical=false}={}){
   const evidence=report.evidence??=[];
   const primary=evidence.find(e=>e.id==='E1');
   if(primary)Object.assign(primary.data,{...a,group:undefined});
   for(const e of evidence){
    const log=logs.find(v=>v.id===e.data.id);
    if(log)Object.assign(e.data,log);
   }
   const seen=new Set(evidence.map(e=>e.data.id));
   for(const log of logs)if(!seen.has(log.id)){
    let n=evidence.length+1;
    while(evidence.some(e=>e.id==='L'+n))n++;
    evidence.push({id:'L'+n,kind:'related_log',data:log});seen.add(log.id);
   }
   if(!historical){
    report.notes=report.triage.summary;
    report.recommendation=report.manager.recommendations[0];
   }
   report.checks??=[];report.references??=[];
   const approved=indicators(a),config=toolConfig(historical?{...process.env,ALLOW_VT_LOOKUPS:'false'}:process.env);
   if(historical){
    const catalog=createTools(config);
    for(const step of menuFor({alert:a,approved},false)){
     if(step.tool!=='mitre_technique'||report.checks.some(c=>c.checkId===step.checkId))continue;
     const result=await catalog(step.tool,step.args).catch(()=>({status:'unavailable'}));
     report.checks.push({checkId:step.checkId,tool:step.tool,args:step.args,status:result.status});
     if(result.status==='ok')report.references.push({...result,checkId:step.checkId});
    }
   }
   report.vtStatus=report.checks.find(c=>c.tool==='virustotal_reputation')?.status||
    (historical?'No historical lookup':!config.external?'Disabled in settings':approved.length?'Unavailable':'No eligible public indicator');
   return report;
  }

  async writeEvidence(db,prefix,key,report){
   for(const e of report.evidence||[]){
    if(e.kind==='source_group')continue;
    await q(db,'INSERT INTO '+prefix+'ai_evidence(run_id,ticket,ref,kind,details) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE details=VALUES(details),kind=VALUES(kind)',[...key,e.id,e.kind,JSON.stringify(brief(e.data))]);
   }
  }
}
const defaultIntelligenceService=new IntelligenceService();
