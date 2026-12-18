import {verified} from '../core/response.js';
import {q, one, ai, AI, requireThat} from '../database/connection.js';
import {locked, getCase, record, roles} from './incidents.js';
import {scrub} from '../utils/inputs.js';
import {isIP} from 'node:net';

const operations={Phishing:'watch_indicator','Unauthorized Access':'watch_identity','Network Attack':'watch_source'};
export async function validatePolicies(...args){ return defaultResponseService.validatePolicies(...args); }
export async function policy(...args){ return defaultResponseService.policy(...args); }
function reviewer(users,user,x){
 requireThat(users.some(u=>u.id===user.id&&u.role_name===user.role)&&(user.role===roles[2]&&Number(x.assignedUserId)===Number(user.id)),'Reviewer required',403);
}
export async function saveMemory(...args){ return defaultResponseService.saveMemory(...args); }
export async function feedback(...args){ return defaultResponseService.feedback(...args); }
/** Object-oriented service; original named functions remain compatibility delegates. */
export class ResponseService {
  async validatePolicies(db=ai,prefix=''){
   const rows=await q(db,'SELECT category,operation,action_types FROM '+prefix+'ai_action_policies');
   for(const [category,operation] of Object.entries(operations)){
    const row=rows.find(r=>r.category===category);
    let types;try{types=JSON.parse(row?.action_types);}catch{}
    requireThat(row?.operation===operation && Array.isArray(types) && types.length && types.every(t=>typeof t==='string'&&t.trim()),'Missing or invalid database action policy: '+category);
   }
  }

  async policy(alert,db=ai,prefix=''){
   const p=await one(db,'SELECT * FROM '+prefix+'ai_action_policies WHERE category=?',[alert.category]);
   let target=alert.category==='Network Attack'?alert.sourceIp:alert.category==='Unauthorized Access'?alert.username:(alert.originalTitle||alert.title);
   requireThat(p&&p.operation===operations[alert.category],'No matching SOCipher action policy');
   if(!target||/^(unknown|none|n\/a|\[email\]|-)$/i.test(target)||(alert.category==='Network Attack'&&!isIP(target))){
    target=alert.originalTitle||alert.title;
    p.operation='watch_indicator';
    p.impact='Monitor this alert title for future occurrences in SOCipher.';
   }
   const prior=await one(db,'SELECT ticket FROM '+prefix+'ai_response_actions WHERE operation=? AND target=? AND state=? LIMIT 1',[p.operation,target,'verified']);
   return {...p,action_types:JSON.parse(p.action_types),target,previousMatch:prior?.ticket||null};
  }

  async saveMemory(db,run,ticket){
   const item=await one(db,'SELECT r.report,a.state,a.operation FROM '+AI+'ai_incidents r LEFT JOIN '+AI+'ai_response_actions a USING(run_id,ticket) WHERE r.run_id=? AND r.ticket=?',[run,ticket]);
   if(!item)return;
   const report=JSON.parse(item.report);
   if(!verified(report))return;
   const f=await one(db,'SELECT * FROM '+AI+'ai_learning_feedback WHERE run_id=? AND ticket=?',[run,ticket]);
   const summary=scrub([report.category,report.severity,f?.correction||report.manager.summary,item.operation,item.state,
    f?f.outcome:'Unconfirmed AI assessment'].join(' | '),700);
   const confirmed=!!f&&f.outcome!=='Unresolved';
   await q(db,"INSERT INTO "+AI+"ai_learning_memory VALUES(?,?,NULL,?,?,?,'queued') ON DUPLICATE KEY UPDATE available=VALUES(available),state='queued',summary=VALUES(summary),confirmed=VALUES(confirmed)",[run,ticket,summary,confirmed,Date.now()]);
  }

  async feedback(b,user){
   return locked(b.run,async(db,r,users)=>{
    const x=await getCase(db,b.ticket);reviewer(users,user,x);
    requireThat(['Confirmed threat','False positive','Unresolved'].includes(b.outcome),'Invalid outcome',400);
    await q(db,'INSERT INTO '+AI+'ai_learning_feedback VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE outcome=VALUES(outcome),correction=VALUES(correction),reviewer=VALUES(reviewer),updated=VALUES(updated)',[r.id,x.id,b.outcome,scrub(b.comment,500),user.id,Date.now()]);
    await record(db,x,'analystFeedback','Reviewer outcome - '+b.outcome,user.id);
    await saveMemory(db,r.id,x.id);return {ok:true};
   });
  }


}
const defaultResponseService=new ResponseService();
