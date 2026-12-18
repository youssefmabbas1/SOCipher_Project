import {assessment} from '../agents/assessment.js';
import {observe} from './intelligence.js';
import {sqlTime} from './resolution-sla.js';
import {randomInt} from 'node:crypto';
import {q, one, AI, current, requireThat} from '../database/connection.js';
import {scrub} from '../utils/inputs.js';
import {asAlert} from './website.js';
import {queueLookup} from './reputation.js';
import {saveIntakeState as save} from '../database/connection.js';

function shuffle(items){
 for(let i=items.length-1;i>0;i--){
  const j=randomInt(i+1);
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}
// Give each category a turn while it still has pending alerts.
function mixed(items){
 const buckets=new Map();
 for(const row of shuffle(items)){
  if(!buckets.has(row.category))buckets.set(row.category,[]);
  buckets.get(row.category).push(row);
 }
 const order=[];
 while(buckets.size){
  for(const [name,list] of shuffle([...buckets])){
   order.push(list.pop());
   if(!list.length)buckets.delete(name);
  }
 }
 return order;
}
// An event's source ID is its identity. A title is only a label.
export function titleFor(...args){ return defaultAlertService.titleFor(...args); }
export async function groupAlerts(...args){ return defaultAlertService.groupAlerts(...args); }

// Run in a single transaction using the same lock order as intake and PHP edits.
export async function updatePresentation(...args){ return defaultAlertService.updatePresentation(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class AlertService {
  titleFor(row){
   const originalTitle=scrub(row.original||row.ai_original_title||row.title,240);
   const a={...observe({...row,ai_original_title:originalTitle}),category:row.category,originalTitle};
   const text=assessment(a).summary.replace(/^(?:Phishing|Network Attack|Unauthorized Access)\s*\|\s*/i,'');
   const suffix=' ['+row.id+']';
   return (row.category+' | '+text).slice(0,230-suffix.length).trim()+suffix;
  }

  async groupAlerts(db,r,{restart=false,history=0}={}){
   await q(db,'SELECT id FROM users ORDER BY id FOR UPDATE');
   const upgrade=!r.individual;
   const rows=await q(db,`SELECT l.id,COALESCE(l.ai_original_title,s.title) original,s.source_ip,s.agent_name,s.raw_event,s.title,
    s.category,l.ai_released,l.ai_group,l.ai_history,l.ai_seq,i.id ticket
    FROM logs l JOIN siem_alerts s USING(id) LEFT JOIN incidents i ON i.alert_id=l.id
    WHERE (l.ai_seq IS NOT NULL OR s.is_visible=1)
    ORDER BY s.event_time_utc,l.id FOR UPDATE`);
   const fresh=rows.filter(x=>restart||upgrade||x.ai_seq==null);
   if(restart||upgrade)await q(db,'UPDATE logs SET ai_seq=NULL WHERE ai_seq IS NOT NULL');
   let n=(await one(db,'SELECT COALESCE(MAX(ai_seq),0) n FROM logs')).n;
   for(const row of fresh){
    row.keep=!!row.ticket||(restart?(history-- > 0):!!(row.ai_history&&row.ai_group===row.id));
    row.released=row.keep?(row.ai_released||Date.now()):(!restart&&row.ai_group===row.id?row.ai_released:null);
   }
   for(const row of mixed(fresh)){
    await q(db,'UPDATE logs SET ai_original_title=?,ai_group=id,ai_seq=?,ai_history=?,ai_released=? WHERE id=?',
     [row.original,++n,row.keep,row.released,row.id]);
    await q(db,'UPDATE siem_alerts SET title=?,is_visible=?,detectedAt=? WHERE id=?',[titleFor(row),!!row.released,row.released?sqlTime(Number(row.released)):null,row.id]);
   }
   r.individual=true;
   return await one(db,'SELECT COUNT(*) source,COUNT(DISTINCT s.title) titles,SUM(l.ai_released IS NULL) pending FROM logs l JOIN siem_alerts s USING(id) WHERE l.ai_seq IS NOT NULL');
  }

  async updatePresentation(db){
   await q(db,'SELECT id FROM users ORDER BY id FOR UPDATE');
   const state=await current(db,true);
   requireThat(state?.individual&&state?.accessEvidence,'Run the database setup first.');
   if(state.presentation===8)return;
   const rows=await q(db,'SELECT s.*,l.ai_original_title,i.id ticket,i.title caseTitle,i.status caseStatus,i.payload,a.report FROM logs l JOIN siem_alerts s ON s.id=l.id LEFT JOIN incidents i ON i.alert_id=l.id LEFT JOIN '+AI+'ai_incidents a ON a.ticket=i.id AND a.run_id=? WHERE l.ai_seq IS NOT NULL ORDER BY l.ai_seq FOR UPDATE',[state.id]);
   const unique=new Set();
   for(const row of rows){
    const title=titleFor(row);
    requireThat(!unique.has(title),'Display title collision');unique.add(title);
    await q(db,'UPDATE siem_alerts SET title=? WHERE id=?',[title,row.id]);
    if(!row.ticket)continue;
    const x=JSON.parse(row.payload);
    if(!x.aiCreated&&row.caseTitle!==row.title)continue;
    const auto=x.aiResolved&&['Resolved','Closed'].includes(row.caseStatus);
    const replace=value=>typeof value==='string'?value.replaceAll(row.title,()=>title):value;
    x.title=title;
    for(const k of ['detection','resolution','l1Notes','aiNotes'])if(x[k])x[k]=replace(x[k]);
    if(auto){
     x.assigned='AI';x.assignedUserId=null;x.l1OwnerUserId=null;
     if(x.aiTimer)x.aiTimer.owner=null;
    }
    await q(db,'UPDATE incidents SET title=?,payload=?,assigned_user_id=IF(?,NULL,assigned_user_id),updated_at=updated_at WHERE id=?',[title,JSON.stringify(x),!!auto,row.ticket]);
    if(!row.report)continue;
    const alert=asAlert({...row,title});
    const report=JSON.parse(row.report);
    const primary=report.evidence?.find(e=>e.id==='E1');
    if(primary)Object.assign(primary.data,{title,originalTitle:alert.originalTitle,domain:alert.domain,sourceIp:alert.sourceIp});
    for(const section of [report.manager,report.triage])if(section?.summary)section.summary=replace(section.summary);
    queueLookup(report,process.env.ALLOW_VT_LOOKUPS==='true');
    await q(db,'UPDATE '+AI+'ai_incidents SET title=?,report=? WHERE run_id=? AND ticket=?',[title,JSON.stringify(report),state.id,row.ticket]);
   }
   await save(db,{...state,presentation:8});
   console.log('Upgraded display titles and investigation references:',rows.length);
  }
}
const defaultAlertService=new AlertService();
