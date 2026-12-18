import {workflow} from '../core/workflow.js';
import {verified} from '../core/response.js';
import {one,q,AI,iso,id64,requireThat} from '../database/connection.js';
import {record,terminal,handoff,notice,tier} from './incidents.js';
import {policy,saveMemory} from './actions.js';
import {monitoringMatches} from '../agents/review.js';
import {scrub} from '../utils/inputs.js';

// Called inside the website transaction with the incident and users locked.
// The persisted report is the only source of verification status.
export async function finalizeSimulation(...args){ return defaultWorkflowService.finalizeSimulation(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class WorkflowService {
  async finalizeSimulation(db,r,x,users) {
    const key=[r.id,x.id];
    const sync=async(stage)=>{
      const now=Date.now();
      await q(db,'UPDATE '+AI+'ai_incidents SET status=?,resolved_at=?,updated=? WHERE run_id=? AND ticket=?',
        [x.status,x.aiResolved?Date.parse(x.resolvedAt):null,now,...key]);
      await q(db,'UPDATE '+AI+'ai_alert_processing SET stage=?,updated=? WHERE run_id=? AND ticket=?',[stage,now,...key]);
      return {stage,severity:x.severity,status:x.status};
    };
    if(terminal(x))return sync(x.aiResolved?'resolved':'closed');
    if(x.aiPublished)return sync(tier(x)>1?'investigated':'preserved');
    if(!workflow.owns(x))return sync('preserved');
    const source=await one(db,'SELECT severity,category FROM siem_alerts WHERE id=? FOR UPDATE',[x.logId]);
    requireThat(source && source.category===x.category,'Source alert changed');
    const severity=x.sourceSeverity||source.severity;
    // Freeze the source severity captured when this ticket was opened.
    const row=await one(db,'SELECT report FROM '+AI+'ai_incidents WHERE run_id=? AND ticket=? FOR UPDATE',key);
    requireThat(row,'Investigation report must be saved before completing the ticket');
    const report=JSON.parse(row.report);
    requireThat(report.evidence?.[0]?.data?.id===x.logId,'Investigation source mismatch');
    const passed=verified(report)&&report.severity===severity;
    if(!passed&&report.verification?.status==='passed'){
      report.unverifiedDraft={investigation:report.investigation,manager:report.manager};
      delete report.investigation;delete report.manager;delete report.notes;delete report.recommendation;
      report.mode='failed';report.verification.status='rejected';report.failure='Final saved report validation failed';
      await q(db,'UPDATE '+AI+'ai_incidents SET verification=?,report=? WHERE run_id=? AND ticket=?',
        ['rejected',JSON.stringify(report),...key]);
    }
    const decision=workflow.decide(severity);
    const verification=passed?'passed':report.verification?.status==='passed'?'rejected':report.verification?.status||'incomplete';
    const description=workflow.describe(severity,passed);
    x.severity=severity;
    x.aiPublished=true;
    x.aiVerification=verification;
    x.aiNotes=passed?scrub(report.manager.summary,600):'Unverified investigation. '+scrub(report.failure||'No verified report.',550);
    x.l1Notes=passed?report.triage.summary:'Unverified investigation';
    x.investigationNotes=passed?report.investigation.findings.map(f=>f.claim+' ['+f.evidenceIds.join(', ')+']').join('\n'):'See investigation evidence and unverified draft.';
    if(!x.notes)x.notes=x.aiNotes;
    // Record only a permitted local tracking operation, on a verified report. The
    // ticket status never depends on this optional operation or any model proposal.
    if(decision==='resolve'){
      if(passed){
        const alert=report.evidence[0].data;
        const p=await policy(alert,db,AI);
        if(monitoringMatches(p,alert)){
          const message='SOCipher local monitoring record created. No external response performed.';
          const id=id64();
          const inserted=await q(db,'INSERT IGNORE INTO '+AI+'ai_response_actions(id,run_id,ticket,operation,target,impact,state,result,updated,enforcement) VALUES(?,?,?,?,?,?,?,?,?,?)',
            [id,...key,p.operation,p.target,p.impact,'verified',message,Date.now(),'local_only']);
          if(inserted.affectedRows){
          x.aiResponse={id,operation:p.operation,target:p.target,state:'verified',enforcement:'local_only',recordedAt:iso(Date.now())};
          (x.actionsTaken??=[]).push(message);
          }
        }
      }
      const now=Date.now();
      if(x.aiTimer)x.aiTimer.owner=null;
      Object.assign(x,{assignedUserId:null,l1OwnerUserId:null,assigned:'AI',status:'Resolved',
        resolution:'Resolved by SOCipher AI. '+description,resolvedAt:iso(now),resolvedBy:'SOCipher AI',resolvedByUserId:null,aiResolved:true});
      await record(db,x,'aiResolve',x.resolution);
      await notice(db,x.id,1,'Resolved by SOCipher AI');
      if(passed)await saveMemory(db,r.id,x.id);
      return sync('resolved');
    }
    await record(db,x,'aiFindings',description);
    if(decision==='escalate'){
      await q(db,'INSERT IGNORE INTO '+AI+'ai_response_actions(id,run_id,ticket,operation,target,impact,state,result,updated) VALUES(?,?,?,?,?,?,?,?,?)',
        [id64(),...key,'review_case',x.logId,'SOC 2 analyst reviews the incident.','recommended',description,Date.now()]);
      await handoff(db,r,x,users,2,description);
      return sync('investigated');
    }
    return sync('preserved');
  }
}
const defaultWorkflowService=new WorkflowService();
