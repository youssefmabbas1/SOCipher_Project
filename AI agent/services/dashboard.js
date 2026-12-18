import {loadPlaybook} from '../playbooks/loader.js';
import {ai, web, current, q, txn, requireThat} from '../database/connection.js';
import {roles, decode, tier, terminal} from './incidents.js';

export async function dashboard(...args){ return defaultDashboardService.dashboard(...args); }
export async function activityReport(actor){ return defaultDashboardService.activityReport(actor); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class DashboardService {
  /** Manager-only export; select recorded metadata, not raw evidence or private credentials. */
  async activityReport(actor){
   requireThat(Number.isSafeInteger(Number(actor?.id))&&Number(actor.id)>0&&actor.role===roles[3],'Manager required',403);
   const run=(await current(web))?.id;
   requireThat(run,'No active intake run',409);
   const data=await txn(ai,async db=>{
    const processing=await q(db,'SELECT alert_id,ticket,stage,attempts,released_at,updated FROM ai_alert_processing WHERE run_id=? ORDER BY seq,alert_id',[run]);
    const incidents=await q(db,`SELECT i.ticket,i.alert_id,i.title,i.severity,i.status,i.verification,i.resolved_at,i.updated,
      (SELECT COUNT(*) FROM ai_evidence e WHERE e.run_id=i.run_id AND e.ticket=i.ticket) evidence_count,
      (SELECT COUNT(*) FROM ai_investigation_plan p WHERE p.run_id=i.run_id AND p.ticket=i.ticket) plan_count
      FROM ai_incidents i WHERE i.run_id=? ORDER BY i.updated,i.ticket`,[run]);
    const actions=await q(db,'SELECT ticket,operation,state,verdict,enforcement,updated,decided FROM ai_response_actions WHERE run_id=? ORDER BY updated,id',[run]);
    const feedback=await q(db,'SELECT ticket,outcome,reviewer,updated FROM ai_learning_feedback WHERE run_id=? ORDER BY updated,ticket',[run]);
    return {processing,incidents,actions,feedback};
   });
   requireThat((await current(web))?.id===run,'Intake reset during export; retry',409);
   return {run,...data};
  }

  async dashboard(actor,detail){
   // Apply the same analyst scope to both summary and detail requests.
   requireThat(Number.isSafeInteger(Number(actor?.id))&&Number(actor.id)>0&&roles.slice(1).includes(actor.role),'SOC account required',403);
   const run=(await current(web)).id;
   const byTicket=async(pool,sql)=>new Map((await q(pool,sql,[run])).map(r=>[r.ticket,r]));
   const [incidents,jobs,actions,feedback]=await Promise.all([
    q(web,'SELECT * FROM incidents ORDER BY JSON_VALUE(payload,\'$.created\') DESC,id DESC'),
    byTicket(ai,'SELECT ticket,stage,updated FROM ai_alert_processing WHERE run_id=?'),
    byTicket(ai,'SELECT * FROM ai_response_actions WHERE run_id=?'),
    byTicket(ai,'SELECT * FROM ai_learning_feedback WHERE run_id=?')]);
   const policies=new Map((await q(ai,'SELECT category,action_types FROM ai_action_policies')).map(p=>[p.category,JSON.parse(p.action_types||'[]')]));
   const rows=[];
   const visible=actor.role===roles[2]?incidents.filter(row=>Number(row.assigned_user_id)===Number(actor.id)):incidents;
   const ids=new Set(visible.map(row=>row.id));
   for(const raw of visible){
    if(detail&&raw.id!==detail)continue;
    const x=decode(raw);
    const aiClosed=!!x.aiResolved&&terminal(x);
    const timer=x.aiTimer,action=actions.get(x.id),job=jobs.get(x.id);
    const assignedToMe=Number(x.assignedUserId)===Number(actor.id);
    const reviewer=actor.role===roles[2]&&assignedToMe;
    const row={id:x.id,assignedToMe,title:x.title,status:x.status,severity:x.severity,category:x.category,owner:tier(x),
     autoResolved:aiClosed,from:x.aiCreated||aiClosed?'AI':'Manual',timer,stage:job?.stage||'manual',action,assigned:aiClosed?"AI":x.assigned,created:x.created,escalated:!!x.escalatedAt,updated:job?.updated||Date.parse(x.updatedAt||x.created),
     canReview:reviewer,feedback:reviewer||actor.role===roles[3]?feedback.get(x.id):undefined};
    if(detail){
     const rec=(await q(ai,'SELECT report FROM ai_incidents WHERE run_id=? AND ticket=?',[run,x.id]))[0];
     row.report=rec?JSON.parse(rec.report):null;
     row.recommendation=row.report?.recommendation||row.report?.manager?.recommendations?.[0];
     row.references=row.report?.references||[];
     row.vtStatus=row.report?.vtStatus;
     if(row.report?.vtNext!=null&&process.env.ALLOW_VT_LOOKUPS==='true'&&/activation|disabled|historical/i.test(row.vtStatus||''))row.vtStatus='Queued for VirusTotal';
     row.actions=x.actionsTaken||[];
     row.responseOptions=policies.get(x.category)||[];
     row.playbook=(row.report ? row.report.playbook : await loadPlaybook(x.category))?.steps?.map(s=>s.instruction)||[];
     row.aiNotes=x.aiNotes||row.report?.notes;
     row.account=x.user||x.authPlaybook?.verifiedAccount;
     row.accountOrigin=!x.user&&x.authPlaybook?.verifiedAccount?'Analyst-verified account':'Account';
     row.evidence=(await q(ai,'SELECT ref,kind,details FROM ai_evidence WHERE run_id=? AND ticket=? ORDER BY ref',[run,x.id])).map(e=>({...e,details:JSON.parse(e.details)}));
     row.escalations=x.aiEscalations||[];row.resolution=x.resolution;row.resolvedBy=x.resolvedBy;row.resolvedAt=x.resolvedAt;
     row.description=x.summary;row.asset=x.asset;row.ip=x.ip||x.network?.sourceIp||x.unauthorized?.sourceIp||row.report?.evidence?.find(e=>e.id==='E1')?.data?.sourceIp||row.evidence.find(e=>e.kind==='alert')?.details?.ip;row.notes=x.investigationNotes||x.notes;row.events=x.events;
     row.related=x.logId?await q(web,"SELECT s.id,l.ai_original_title originalTitle,s.event_time_utc time,s.source_ip ip,s.agent_name asset,s.severity FROM logs l JOIN siem_alerts s USING(id) WHERE l.ai_group=? ORDER BY s.event_time_utc",[x.logId]):[];
     row.logId=x.logId;row.created=x.created;
    }
    // A prior-match reference is not permission to see that ticket.
    if(actor.role!==roles[3]){
     const clean=JSON.stringify(row,(_,v)=>typeof v==='string'?v.replace(/\bINC-\d{4}-\d+\b/g,id=>ids.has(id)?id:'another incident'):v);
     rows.push(JSON.parse(clean));
    }else rows.push(row);
   }
   requireThat(!detail||rows.length,'Ticket outside your queue',404);
   requireThat((await current(web)).id===run,'Refresh the page');
   return {run,rows,role:actor.role,provider:'ollama',model:process.env.OLLAMA_MODEL||'qwen3.5:2b'};
  }
}
const defaultDashboardService=new DashboardService();
