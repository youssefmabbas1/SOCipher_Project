import {MODEL} from '../config/config.js';
import {checkRoute,readAudit,needsEvidence} from '../agents/review.js';
import {checked} from '../agents/contracts.js';
import {validateSourceAddress} from '../agents/source-address.js';
import {priorities} from '../utils/inputs.js';

const sequence=['triage','plan','investigate','manage','reflect'];
export function verified(report) {
  if(report?.mode!=='live'||report.provider!=='ollama'||report.model!==MODEL||
    report.verification?.status!=='passed'||report.reflection?.pass!==true||report.failure||
    !Array.isArray(report.calls)||report.sourceLogId!==report.evidence?.[0]?.data?.id)return false;
  if(report.reviewHistory){
    const final=report.calls.slice(-3);
    if(final.length!==3 || !final.every((c,i)=>c.role===sequence[i+2] && c.model===MODEL &&
      c.completed===true && c.stop==='stop' && c.inputTokens>0 && c.outputTokens>0))return false;
  }
  let next=0;
  for(const c of report.calls) {
    if(c.role===sequence[next] && c.model===MODEL && c.completed===true && c.stop==='stop' &&
       c.inputTokens>0 && c.outputTokens>0)next++;
  }
  if(next!==sequence.length)return false;
  try {
    const ids=report.evidence.map(e=>e.id);
    for(const [role,part] of Object.entries({triage:report.triage,plan:report.plan,investigate:report.investigation,
      manage:report.manager,reflect:report.reflection}))checked(role,part,ids);
    if(report.reviewHistory){
      const last=report.reviewHistory.at(-1);
      if(last?.stage!=='reflect'||last.attempt!==report.verification.attempts||
        last.issues.length||!readAudit(last.grades).pass)return false;
      checkRoute(report.manager,report);
      if(report.fixedWorkflow){
        if([report.severity,report.triage.severity,report.investigation.severity].some(s=>s!==report.evidence[0].data.severity))return false;
        if(report.sourceAddressValidation==='v1'){
          validateSourceAddress('triage',report.triage,report.evidence);
          validateSourceAddress('investigate',report.investigation,report.evidence);
          validateSourceAddress('manage',report.manager,report.evidence);
        }
      }
      if(needsEvidence(report) && (report.investigation.confidence!=='low'||!report.investigation.gaps.length))return false;
      if(report.investigation.gaps.length&&report.investigation.confidence==='high')return false;
    }
    return report.plan.steps.some(s=>s.checkId==='correlate') &&
      report.checks.some(c=>c.checkId==='correlate'&&c.status==='ok') &&
      [report.triage.severity,report.investigation.severity,report.evidence[0].data.severity]
        .every(s=>priorities.includes(s)&&priorities.indexOf(s)<=priorities.indexOf(report.severity));
  } catch { return false; }
}
