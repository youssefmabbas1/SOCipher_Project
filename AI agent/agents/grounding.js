// Read-only source snapshot for the LLM. This is NOT an analyst or a fallback:
// it reports available telemetry verbatim and never creates investigation findings.
const fields=['id','category','severity','title','message','timestamp','hostname','username',
  'sourceIp','destinationIp','domain','eventId','source','details'];
export function sourceScope(...args){ return defaultGroundingService.sourceScope(...args); }


// Split factual assertions from unresolved questions for the independent LLM review.
// This is a read-only representation of generated text, NOT a rules-based decision.
export function reviewTarget(...args){ return defaultGroundingService.reviewTarget(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class GroundingService {
  sourceScope(evidence=[]) {
    const observed=evidence.filter(e=>e.kind==='alert'||e.kind==='related_log').map(e=>({
      evidenceId:e.id,kind:e.kind,
      present:Object.fromEntries(fields.filter(k=>e.data?.[k]!==undefined && e.data[k]!==null &&
        (typeof e.data[k]!=='string'||e.data[k].trim())).map(k=>[k,e.data[k]]))
    }));
    return {observed,interpretationRules:[
      'A missing field means NOT PROVIDED, not false, zero, no event or an unauthorized identity.',
      'Observed records, not the investigation plan or MITRE catalog, establish case facts.',
      'An ATT&CK reference is a possible classification, not proof the technique occurred.',
      'Source IP/username are observations only when present in the source record; do not assume compromise.',
      'Only assert sender authorization, click outcomes, traffic volume, MFA use or successful compromise when directly present in an observed record.',
      'For a limited-evidence human handoff, one concise E1 observation, explicit unknowns, low confidence, and a source-specific human verification request are sufficient.',
      'The category Unauthorized Access is an alert classification, not proof that the sign-in was unauthorized. An unexpected sign-in with unknown approval must be investigated, not called a confirmed breach.'
    ]};
  }

  reviewTarget(investigation, manager) {
    return {
      assertions: [
        ...investigation.findings.map((f,i)=>({field:`investigation.findings[${i}].claim`,text:f.claim,evidenceIds:f.evidenceIds})),
        {field:'manager.summary',text:manager.summary,evidenceIds:manager.evidenceIds},
        {field:'manager.rationale',text:manager.rationale,evidenceIds:manager.evidenceIds}
      ],
      questions:investigation.gaps,
      followUps:manager.recommendations,
      note:'Classify as unsupported_claim only an unsupported affirmative assertion in assertions. Questions in gaps and requested checks are not assertions. A category label is not proof.'
    };
  }
}
const defaultGroundingService=new GroundingService();
