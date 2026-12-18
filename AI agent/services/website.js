import {arrival} from './resolution-sla.js';
import {q, web, current, requireThat} from '../database/connection.js';
import {locked, openTicket, record, getCase, urgent, highest, terminal, handoff, tier, roles, notice, syncTimer} from './incidents.js';
import {finalizeSimulation} from './workflow.js';
import {scrub} from '../utils/inputs.js';
import {observe, nearby, indicators} from './intelligence.js';

export function asAlert(...args){ return defaultWebsiteBridge.asAlert(...args); }
export async function website(...args){ return defaultWebsiteBridge.website(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class WebsiteBridge {
  asAlert(row){
   return {...observe(row),title:row.title,originalTitle:scrub(row.ai_original_title||row.title,240),
    detectedAt:row.detectedAt?new Date(arrival(row.detectedAt)).toISOString():null,
    source:row.provider_code,originalTime:row.event_time_utc,category:row.category,severity:row.severity,
    eventId:row.rule_id||'',isSecurityAlert:true};
  }

  async website(op,b){
   if(op==='released'){
    const r=await current(web);
    const rows=await q(web,`SELECT l.ai_seq seq,l.id alert_id,l.ai_released released FROM logs l
     LEFT JOIN incidents i ON i.alert_id=l.id
     WHERE l.ai_released IS NOT NULL AND l.ai_history=0 AND l.ai_group=l.id
     AND (i.id IS NULL OR COALESCE(JSON_VALUE(i.payload,'$.aiPublished'),0)=0) ORDER BY l.ai_seq`);
    requireThat((await current(web)).id===r.id,'Run changed');
    return {run:r.id,rows};
   }
   return locked(b.run,async(db,r,users)=>{
    if(op==='open'){
     const valid=await q(db,'SELECT id FROM logs WHERE id=? AND ai_group=id AND ai_history=0 AND ai_released IS NOT NULL',[b.alert]);
     if(!valid.length)return {closed:true};
     const [row]=await q(db,'SELECT s.*,l.ai_original_title FROM logs l JOIN siem_alerts s USING(id) WHERE l.id=? AND l.ai_seq=? AND s.is_visible=1',[b.alert,b.seq]);
     requireThat(row,'Alert unavailable');
     const alert=asAlert(row);
     alert.groupSize=1;
     alert.group=[{id:alert.id,severity:alert.severity,time:alert.originalTime,ip:alert.sourceIp,host:alert.hostname,category:alert.category}];
     const x=await openTicket(db,r,users,alert);
     const logs=await nearby(db,alert);
     return {ticket:x.id,closed:terminal(x)?x.aiResolved?'resolved':true:false,manual:!x.aiCreated,payload:{alert,logs,indicators:process.env.ALLOW_VT_LOOKUPS==='true'?indicators(alert):[]}};
    }
    const x=await getCase(db,b.ticket);
    if(op==='investigate'){
     if(terminal(x))return {closed:true};
     if(x.aiCreated&&!x.aiPublished&&x.status==='New'){
      x.status='Under Investigation';
      await record(db,x,'aiInvestigate','SOC 1 AI started investigating');
     }
     return {closed:false};
    }
    if(op==='publish'){
     return finalizeSimulation(db,r,x,users,b);
    }
    throw Error('Unknown website operation');
   });
  }
}
const defaultWebsiteBridge=new WebsiteBridge();
