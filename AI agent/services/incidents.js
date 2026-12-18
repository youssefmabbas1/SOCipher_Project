import {setDeadline} from './resolution-sla.js';
import {web, q, one, txn, iso, current, requireThat} from '../database/connection.js';

export const roles=['','SOC 1 Analyst','SOC 2 Analyst','SOC Manager'];
export const urgent=s=>['High','Critical'].includes(s);
export const terminal=x=>['Closed','Resolved'].includes(x.status);
export const tier=x=>x.escalationTarget==='manager'||x.status==='Escalated to Manager'?3:
 x.escalationTarget==='soc2'||['Assigned','Escalated'].includes(x.status)?2:1;
export const highest=(...v)=>['Critical','High','Medium','Low'].find(s=>v.includes(s))||'Low';
export const decode=row=>({...JSON.parse(row.payload),id:row.id,status:row.status,assignedUserId:row.assigned_user_id});

export function locked(...args){ return defaultIncidentService.locked(...args); }
export async function getCase(...args){ return defaultIncidentService.getCase(...args); }
export async function record(...args){ return defaultIncidentService.record(...args); }
export async function notice(...args){ return defaultIncidentService.notice(...args); }
async function persistTimer(db,x){
 await q(db,'UPDATE incidents SET payload=? WHERE id=?',[JSON.stringify(x),x.id]);
}
export async function syncTimer(...args){ return defaultIncidentService.syncTimer(...args); }
export async function handoff(...args){ return defaultIncidentService.handoff(...args); }
export async function deadlines(...args){ return defaultIncidentService.deadlines(...args); }
export async function openTicket(...args){ return defaultIncidentService.openTicket(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class IncidentService {
  locked(run,fn){
   return txn(web,async db=>{
    // Use the same account lock order as the PHP workflow.
    const users=await q(db,'SELECT id,name,role_name,approval_status FROM users ORDER BY id FOR UPDATE');
    const r=await current(db,true);
    requireThat(r && (!run||r.id===run),'Refresh the current session.');
    return fn(db,r,users.filter(u=>u.approval_status==='approved'));
   });
  }

  async getCase(db,id){
   const row=await one(db,'SELECT * FROM incidents WHERE id=? FOR UPDATE',[id]);
   requireThat(row,'Incident unavailable',404);return decode(row);
  }

  async record(db,x,action,message,actor=null){
   const at=iso(Date.now());
   const prev=await one(db,'SELECT status FROM incidents WHERE id=?',[x.id]);
   x.events??=[];x.events.push([at,message]);x.updatedAt=at;
   const vals=[x.status,x.assignedUserId??null,tier(x)===3,JSON.stringify(x),x.id];
   if(prev)await q(db,'UPDATE incidents SET status=?,assigned_user_id=?,escalated_to_manager=?,payload=? WHERE id=?',vals);
   else await q(db,'INSERT INTO incidents(status,assigned_user_id,escalated_to_manager,payload,id,alert_id,title) VALUES(?,?,?,?,?,?,?)',[...vals,x.logId,x.title]);
   await q(db,'INSERT INTO incident_history(incident_id,actor_id,action,previous_status,new_status,details) VALUES(?,?,?,?,?,?)',[x.id,actor,action,prev?.status||null,x.status,JSON.stringify({events:[[at,message]],changed:['status','events']})]);
  }

  async notice(db,id,level,text,recipient=null){
   await q(db,"INSERT INTO notifications(id,recipient_user_id,incident_id,notification_type,title,body,destination) SELECT UUID(),id,?,'assignment','AI Agent',?,'details' FROM users WHERE approval_status='approved' AND role_name=? AND (? IS NULL OR id=?)",[id,id+' · '+text,roles[level],recipient,recipient]);
  }

  async syncTimer(db,r,x,now=Date.now()){
   let t=x.aiTimer;
   const level=tier(x),owner=x.assignedUserId??null;
   let changed=false;
   if(!t||t.tier!==level||t.owner!==owner){
    const start=t?now:Math.min(Date.parse(x.assignedAt||x.escalatedAt||x.created)||now,now);
    const due=Date.parse(x.dueAt);
    requireThat(Number.isFinite(due), 'Missing incident deadline');
    t=x.aiTimer={owner,tier:level,started:start,
     resolution_due:due,breached:t?.breached||null,breachTier:t?.breachTier||0};
    changed=true;
   }
   if(changed)await persistTimer(db,x);
   return t;
  }

  async handoff(db,r,x,users,level,reason,now=Date.now()){
   const before=tier(x);
   const loads=await q(db,"SELECT assigned_user_id uid,COUNT(*) n FROM incidents WHERE status NOT IN ('Closed','Resolved') GROUP BY assigned_user_id");
   const load=u=>loads.find(r=>r.uid===u.id)?.n||0;
   const person=users.filter(u=>u.role_name===roles[level]).sort((a,b)=>load(a)-load(b)||a.id-b.id)[0];
   if(before>=level)return;
   Object.assign(x,{assignedUserId:person?.id??null,assigned:person?.name||'',assignedAt:iso(now),
    escalationTarget:level===2?'soc2':'manager',escalatedAt:iso(now),escalated:'SOCipher AI',escalationReason:reason,
    status:level===3?'Escalated to Manager':person?'Assigned':'Escalated',assignmentStatus:person?'Assigned':'Awaiting Manager Assignment'});
   if(level===3){x.managerEscalationReason=reason;x.managerEscalatedBy='SOCipher AI';x.escalationSource='SOC 2';}
   (x.aiEscalations??=[]).push({before_tier:before,after_tier:level,reason,happened:now});
   await record(db,x,level===3?'escalateToManager':'aiHandoff',reason+' · '+roles[level]);
   await syncTimer(db,r,x,now);
   await notice(db,x.id,level,reason,person?.id);
  }

  async deadlines(now=Date.now()){
   return locked(null,async(db,r,users)=>{
    let changed=false;
    const rows=await q(db,"SELECT * FROM incidents WHERE status NOT IN ('Resolved','Closed')");
    for(const row of rows){
     const x=decode(row);
     if(x.aiCreated&&!x.aiPublished&&!x.assignedUserId&&!x.escalationTarget)continue;
     const previous=JSON.stringify(x.aiTimer);
     const t=await syncTimer(db,r,x,now);
     if(previous!==JSON.stringify(t))changed=true;
     const late=t.resolution_due<now&&!t.breached;
     if(late){changed=true;t.breached??=now;t.breachTier=t.tier;await persistTimer(db,x);}
     if(late){
      const reason='Resolution SLA exceeded';
      if(!x.aiCreated || t.tier===3)await notice(db,x.id,3,reason);
      else await handoff(db,r,x,users,t.tier+1,reason,now);
     }
    }
    return changed;
   });
  }

  async openTicket(db,r,users,alert){
   const existing=await one(db,'SELECT * FROM incidents WHERE alert_id=?',[alert.id]);
   if(existing)return decode(existing);
   const now=Date.now(),prefix='INC-'+new Date(now).getUTCFullYear()+'-';
   const {n}=await one(db,'SELECT COALESCE(MAX(CAST(SUBSTRING(id,10) AS UNSIGNED)),0)+1 n FROM incidents WHERE id LIKE ?',[prefix+'%']);
   const id=prefix+String(n).padStart(4,'0');
   const x={id,logId:alert.id,sourceLogId:alert.id,alertId:'ALT-'+alert.id,aiCreated:true,title:alert.title,
    originalTime:alert.originalTime,summary:alert.message,severity:alert.severity,category:alert.category,ip:alert.sourceIp,asset:alert.hostname,user:alert.username,
    detectedAt:alert.detectedAt || iso(now),detection:alert.title,assignedUserId:null,l1OwnerUserId:null,assigned:"AI",sourceSeverity:alert.severity,
    reporterUserId:null,reporter:'SOC 1 AI',created:iso(now),
    status:'New',escalationTarget:'',escalatedAt:'',escalated:'',evidence:[],managerNotes:[],managerDecisions:[],actionsTaken:[],findings:[],notes:'',resolution:''};
   await setDeadline(db,x);
   await record(db,x,'aiOpen','SOC 1 AI opened the incident');
   await syncTimer(db,r,x);
   await notice(db,id,1,'Incident created');
   return x;
  }
}
const defaultIncidentService=new IncidentService();
