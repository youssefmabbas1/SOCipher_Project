import {ai, current, web, one, q, txn, env} from '../database/connection.js';
import {toolConfig} from '../config/config.js';
import {limitedClient} from '../mcp/limit.js';
import {indicators, brief} from './intelligence.js';

export function queueLookup(...args){ return defaultReputationService.queueLookup(...args); }

export async function backfill(...args){ return defaultReputationService.backfill(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class ReputationService {
  queueLookup(report,enabled){
   const a=report.evidence?.find(e=>e.id==='E1')?.data;
   const indicator=a&&indicators(a)[0];
   const result=report.evidence?.find(e=>e.kind==='virustotal_reputation'&&e.data.result?.status==='ok');
   if(result){report.vtStatus='ok';delete report.vtNext;return;}
   if(!indicator){report.vtStatus='No public IP or sender domain in this event';delete report.vtNext;return;}
   report.vtNext=0;
   if(!enabled)report.vtStatus='VirusTotal lookup requires activation';
   else if(!['rate_limited','unauthorized','unavailable','not_found','no_usable_data'].includes(report.vtStatus))report.vtStatus='queued';
   if(['not_found','no_usable_data'].includes(report.vtStatus))delete report.vtNext;
  }

  async backfill(){
   if(env.ALLOW_VT_LOOKUPS!=='true')return;
   const run=(await current(web)).id;
   const row=await one(ai,"SELECT ticket,report FROM ai_incidents WHERE run_id=? AND CAST(JSON_VALUE(report,'$.vtNext') AS UNSIGNED)<=? ORDER BY updated DESC LIMIT 1",[run,Date.now()]);
   if(!row)return;
   const report=JSON.parse(row.report);
   const alert=report.evidence.find(e=>e.id==='E1')?.data;
   const args=alert&&indicators(alert)[0];
   let client,result;
   try{
    if(args){
     client=await limitedClient(toolConfig(env));
     result=await client.call('virustotal_reputation',args);
    }else result={status:'no_usable_data'};
   }catch{result={status:'unavailable'};}finally{client?.close();}
   const key=[run,row.ticket];
   await txn(ai,async db=>{
    const live=await one(db,'SELECT report FROM ai_incidents WHERE run_id=? AND ticket=? FOR UPDATE',key);
    if(!live||live.report!==row.report)return;
    report.vtStatus=result.status;
    delete report.vtNext;
    if(['queued','rate_limited','unauthorized','unavailable'].includes(result.status))
     report.vtNext=result.retryAt||Date.now()+(result.status==='unauthorized'?600000:60000);
    const check={checkId:'reputation-1',tool:'virustotal_reputation',args,status:result.status};
    report.checks=(report.checks||[]).filter(c=>c.tool!==check.tool);
    report.checks.push(check);
    if(result.status==='ok'){
     const e={id:'VT1',kind:check.tool,data:{indicator:args,result}};
     check.evidenceIds=[e.id];
     report.evidence.push(e);
     await q(db,'INSERT INTO ai_evidence(run_id,ticket,ref,kind,details) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE details=VALUES(details)',[...key,e.id,e.kind,JSON.stringify(brief(e.data))]);
    }
    await q(db,'UPDATE ai_incidents SET report=? WHERE run_id=? AND ticket=?',[JSON.stringify(report),...key]);
    await q(db,'UPDATE ai_investigation_plan SET result=? WHERE run_id=? AND ticket=? AND check_id=?',[JSON.stringify(check),...key,check.checkId]);
   });
  }
}
const defaultReputationService=new ReputationService();
