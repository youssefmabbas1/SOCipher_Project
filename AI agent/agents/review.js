import {EvidenceBoundReview} from './evidence-bound.js';
// The reviewer must explicitly accept the current draft and judge each dimension.
// Codes describe defects in the written report, not gaps in the incoming SIEM telemetry.
// A missing record already acknowledged in investigation.gaps is not an unacknowledged_gap.
import {ensure,roles} from './contracts.js';
import {isIP} from 'node:net';

const dimensions={
  claims:['grounded','unsupported_claim','bad_citation','contradiction'],
  uncertainty:['calibrated','unacknowledged_gap','overconfident'],
  response:['appropriate','unsafe_action','false_execution','premature_closure'],
  routing:['correct','wrong_reviewer','incorrect_severity']
};
const fixes={
  unsupported_claim:'Remove the unsupported assertion. State only observations with current evidence IDs.',
  bad_citation:'Correct the citation. Cite E1 for the alert and only matching logs for additional facts.',
  contradiction:'Resolve conflicting statements in the findings and summary.',
  unacknowledged_gap:'State the specific missing fact in investigation.gaps, lower confidence and request analyst follow-up. Merely missing source telemetry is not a defect if already documented.',
  overconfident:'Reduce confidence and remove unsupported certainty about the outcome.',
  unsafe_action:'Withdraw the unsupported operation or target. Request human evidence review.',
  false_execution:'Remove claims of actions taken. This investigation cannot execute actions.',
  premature_closure:'Do not close or rely on monitoring. Request human investigation.',
  wrong_reviewer:'Use the reviewer assigned by the case severity.',
  incorrect_severity:'Respect the severity floor. Do not escalate without a supported reason.'
};
const enumString=values=>({type:'string',enum:values});
export const auditSchema={
  type:'object',additionalProperties:false,required:[...Object.keys(dimensions),'detail','pass'],
  properties:{...Object.fromEntries(Object.entries(dimensions).map(([k,v])=>[k,enumString(v)])),
    detail:{type:'string',maxLength:350},pass:{type:'boolean'}}
};
export function readAudit(...args){ return defaultReviewPolicy.readAudit(...args); }
export function settleReview(...args){ return defaultReviewPolicy.settleReview(...args); }
export const urgent=s=>['High','Critical'].includes(s);
export function needsEvidence(...args){ return defaultReviewPolicy.needsEvidence(...args); }
export function routeFor(...args){ return defaultReviewPolicy.routeFor(...args); }
export function monitoringMatches(...args){ return defaultReviewPolicy.monitoringMatches(...args); }
export function checkRoute(...args){ return defaultReviewPolicy.checkRoute(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class ReviewPolicy {
  readAudit(raw) {
    ensure(raw && typeof raw==='object' && !Array.isArray(raw) && typeof raw.pass==='boolean' &&
      Object.keys(raw).length===auditSchema.required.length &&
      typeof raw.detail==='string' && raw.detail.length<=350, 'Invalid reflection fields');
    const issues=[];
    for(const [key,allowed] of Object.entries(dimensions)){
      ensure(allowed.includes(raw[key]),'Invalid review value for '+key);
      if(raw[key]!==allowed[0])issues.push(key+' / '+raw[key]+': '+fixes[raw[key]]+
        (raw.detail.trim()?' Specific finding: '+raw.detail.trim().replace(/[<>\x00-\x1f]/g,' ').slice(0,250):''));
    }
    if(!raw.pass && !issues.length)issues.push('Reviewer vetoed the draft. '+
      (raw.detail.trim()||'Recheck each statement against the cited data.')); 
    return {pass:raw.pass && issues.length===0,issues};
  }

  // Small local consistency check for *provable* reviewer mistakes. A negative
  // vote is not a pass unless the cited objection can be disproved using this
  // exact report and its observed source fields. No extra LLM calls.
  settleReview(raw,data={}) {
    this.readAudit(raw);
    if(EvidenceBoundReview.certified(data))return EvidenceBoundReview.settle(raw,data);
    this.readAudit(raw);
    const next={...raw};
    const target=data.reviewTarget;
    const investigation=data.investigation;
    const manager=data.manager;
    if(raw.pass || !raw.detail?.trim() || !target?.assertions?.length ||
      !Array.isArray(target.questions) || !investigation) return next;

    const norm=text=>String(text??'').toLowerCase().replace(/[\s\u2018-\u201f]+/g,' ').replace(/[^a-z0-9.:/ ]/g,'').trim();
    const detail=norm(raw.detail);
    const contains=text=>norm(text).length>=12 && detail.includes(norm(text));
    const assertionQuoted=target.assertions.some(item=>contains(item.text));
    const questionQuoted=target.questions.some(contains)||target.followUps?.some(contains);

    if(next.claims==='unsupported_claim') {
      // Reviewer mistook a *quoted question* for a finding; no affirmative
      // claim from the report is in its complaint.
      if(questionQuoted && !assertionQuoted &&
        /(?:question|gap|follow.up|recommendation|request)/i.test(raw.detail))
        next.claims='grounded';
      else if(assertionQuoted) {
        // A fully quoted, unaltered E1 observation is a fact, not a model
        // inference. Never clear a claim with extra VT/MITRE/impact claims,
        // or an observation attributed to multiple records.
        const e1=data.sourceScope?.observed?.find(e=>e.evidenceId==='E1')?.present ??
          data.evidence?.find(e=>e.id==='E1')?.data;
        const message=norm(e1?.message);
        const title=norm(e1?.title);
        const echoed=target.assertions.some(item=>{
          if(!contains(item.text) || item.evidenceIds?.length!==1 || item.evidenceIds[0]!=='E1')return false;
          const claim=norm(item.text).replace(/^(?:siem )?alert(?: reports?| flagged| detected)?[: ]+/,'');
          return [message,title].some(actual=>actual.length>=24 && claim===actual);
        });
        if(echoed && !/(?:\bverified by\b|\bsupported by\b|\bconfirme?d?\b|\bbreach\b|\bcompromis(?:e|ed)\b|\bmalicious\b|\bunauthorized\b|\bsuccessful\b|\bexploit(?:ed|ation)\b)/i.test(raw.detail))
          next.claims='grounded';
      }
      // Structured source IP is not absent just because free-text E1 omits it.
      // Only correct a complaint ABOUT THAT EXACT SOURCE ADDRESS, without any
      // unsupported conclusion (e.g., compromised / malicious / authorized).
      if(next.claims==='unsupported_claim') {
        const ip=data.sourceScope?.observed?.find(e=>e.evidenceId==='E1')?.present?.sourceIp ??
          data.evidence?.find(e=>e.id==='E1')?.data?.sourceIp;
        const absent=/\b(?:no|missing|absent|unknown|not (?:provided|present|available|recorded|listed|found))\b/i.test(raw.detail);
        const aboutSource=/\bsource\s*ip\b/i.test(raw.detail);
        const negativeFact=/\b(?:malicious|breach|compromis|attack succeeded|unauthorized|approved|executed)\b/i.test(raw.detail);
        const reportShowsIp=typeof ip==='string'&&ip.length>0&&target.assertions.some(item=>
          item.evidenceIds?.includes('E1')&&item.text.includes(ip));
        if(aboutSource&&absent&&!negativeFact&&reportShowsIp&&
          (!/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(raw.detail)||raw.detail.includes(ip)))
          next.claims='grounded';
      }
    }

    if(next.uncertainty==='unacknowledged_gap' && investigation.confidence==='low' &&
      investigation.gaps?.some(contains) &&
      /(?:not (?:listed|documented|acknowledged)|missing from gaps|omitted from gaps|already (?:listed|documented|acknowledged))/i.test(raw.detail))
      next.uncertainty='calibrated';

    // The code owns fixed simulation routing; check the actual original
    // severity and both route fields, never the LLM's impression of a ticket.
    const sourceSeverity=data.evidence?.find(e=>e.id==='E1')?.data?.severity ||
      data.sourceScope?.observed?.find(e=>e.evidenceId==='E1')?.present?.severity;
    const fixedRoute=data.fixedWorkflow===true && sourceSeverity===data.severity &&
      data.route?.reviewer===manager?.nextReviewer &&
      data.route?.selected===manager?.disposition &&
      manager?.disposition===(urgent(sourceSeverity)?'human_review':'simulation_complete');
    if(fixedRoute && ['wrong_reviewer','incorrect_severity'].includes(next.routing))
      next.routing='correct';

    // A completed *lab ticket* is not a claim that the threat was eliminated.
    // Do not correct premature closure if the written report asserts that.
    const written=target.assertions.map(item=>String(item.text)).join(' ');
    const realClosure=/(?:threat|intrusion|attack|compromise|breach|vulnerability).{0,55}(?:remediated|contained|eliminated|resolved|cleaned|fixed|no longer|safe)/i.test(written);
    if(fixedRoute && manager?.disposition==='simulation_complete' &&
      next.response==='premature_closure' && !realClosure &&
      /\b(?:simulation|ticket|closure|closing|resolved|resolve)\b/i.test(raw.detail))
      next.response='appropriate';

    const changed=Object.keys(dimensions).some(key=>next[key]!==raw[key]);
    // Preserve a true veto in any other dimension and a generic negative vote.
    if(changed && next.claims==='grounded' && next.uncertainty==='calibrated' &&
      next.response==='appropriate' && next.routing==='correct'){
      next.pass=true; next.detail='';
    }
    return next;
  }

  needsEvidence({evidence,warnings,triage}) {
    // Reputation and catalog matches are not independent observations of user activity.
    const primary=evidence[0].data;
    const unresolved=/\b(?:unknown|unconfirmed|undetermined|unverified)\b/i.test(primary.message);
    return warnings.length>0 || ((urgent(primary.severity)||urgent(triage.severity)||unresolved) &&
      !evidence.some(e=>e.kind==='related_log'));
  }

  routeFor(data) {
    const {severity,investigation:i,evidence,responsePolicy:p}=data;
    const high=urgent(severity);
    if(p?.fixedWorkflow===true || data.fixedWorkflow===true)
      return {reviewer:high?roles[1]:roles[3],allow:[high?'human_review':'simulation_complete']};
    const reviewer=high?roles[1]:roles[0];
    const incomplete=needsEvidence(data)||i.confidence==='low'||i.gaps.length>0||p?.eventCount>1;
    const alert=evidence[0].data;
    const allow=['human_review'];
    if(!incomplete && high && isIP(alert.sourceIp) && evidence.some(e=>
       e.kind==='related_log' && e.data.sourceIp===alert.sourceIp))allow.push('block_requested');
    if(!incomplete && ['Low','Medium'].includes(severity) && monitoringMatches(p,alert))allow.push('monitor_only');
    return {reviewer,allow};
  }

  monitoringMatches(p,alert) {
    if(p?.auto_allowed!==1||!p.target||p.eventCount>1)return false;
    switch(p.operation) {
      case 'watch_indicator':return p.target===(alert.originalTitle||alert.title);
      case 'watch_source':return alert.category==='Network Attack' && !!isIP(alert.sourceIp) && p.target===alert.sourceIp;
      case 'watch_identity':return alert.category==='Unauthorized Access' && p.target===alert.username;
      default:return false;
    }
  }

  checkRoute(manager,data) {
    const route=routeFor(data);
    ensure(manager.nextReviewer===route.reviewer,'Route to '+route.reviewer);
    ensure(route.allow.includes(manager.disposition),'Choose human_review. No supported authority for this response.');
    if(urgent(data.severity))ensure(manager.recommendations.length===1,'Provide one SOC 2 recommendation');
    if(['human_review','simulation_complete'].includes(manager.disposition)){
      const suggestions=[...data.investigation.recommendations,...manager.recommendations];
      const imperative=/(?:^|[.:,;]\s*|\b(?:must|should|then|and)\s+)(?:(?:immediately|please|temporarily|only)\s+)*(?:block|quarantine|isolate|disable|suspend|close|contain|monitor)\b/i;
      ensure(!suggestions.some(s=>imperative.test(s)),
        'For a handoff recommend evidence collection only. Remove containment and closure instructions.');
    }
  }
}
const defaultReviewPolicy=new ReviewPolicy();
