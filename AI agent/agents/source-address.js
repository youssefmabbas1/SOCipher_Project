import {isIP} from 'node:net';
import {ensure} from './contracts.js';

// The address is an observed field, supplied by the existing database reader.
// It is independent of the model's interpretation and of reputation/authorization.
export function sourceAddress(...args){ return defaultSourceAddressValidator.sourceAddress(...args); }
const field=String.raw`(?:source\s+ip(?:\s+address)?|sourceIp|source\s+address)`;
const missing=String.raw`(?:missing|absent|unknown|unavailable|not\s+(?:provided|present|available|recorded|listed|linked|known|identified|found))`;
const supplied=String.raw`(?:provided|present|available|recorded|listed|known|identified|found|linked(?=\s+to\s+(?:the|this)\s+(?:event|alert)))`;
// Only flag direct absence claims. "No source IP reputation" and "Is the source
// IP authorized?" concern corroboration, not absence of the recorded address.
const absencePatterns=[
  new RegExp(String.raw`\b(?:no|missing)\s+(?:valid\s+)?${field}(?=\s*(?:[,.;:)!?]|$)|\s+(?:(?:is|was|were|has\s+been)\s+)?${supplied}\b(?!\s+(?:to\s+be|as|in\s+(?:VirusTotal|reputation|threat intelligence)|for\s+(?:reputation|comparison))))`,'i'),
  new RegExp(String.raw`\b${field}\s+(?:(?:is|was|were|remains|appears)\s+)?${missing}\b(?!\s+(?:to\s+be|as|in\s+(?:VirusTotal|reputation|threat intelligence)|for\s+(?:reputation|comparison)))`,'i'),
  /\bno\s+source\s*\/\s*destination\s+(?:ip|address)(?:\s+addresses)?\b/i
];
const ipv4=String.raw`(?:\d{1,3}\.){3}\d{1,3}`;
const explicitSourcePatterns=[
 new RegExp(String.raw`\b(?:from\s+(?:(?:source\s+)?ip(?:\s+address)?\s+)?|\b${field}\s*(?:is|was|:|=)?\s*)(${ipv4})(?!\d|\.\d)`,'gi')
];

export function validateSourceAddress(...args){ return defaultSourceAddressValidator.validateSourceAddress(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class SourceAddressValidator {
  sourceAddress(evidence=[]) {
    const primary=evidence.find(e=>e.id==='E1'&&e.kind==='alert')?.data;
    const ip=typeof primary?.sourceIp==='string'?primary.sourceIp.trim():'';
    return isIP(ip)?{evidenceId:'E1',status:'present',value:ip}:{evidenceId:'E1',status:'not_provided'};
  }

  validateSourceAddress(role,value,evidence) {
    const source=sourceAddress(evidence);
    if(source.status!=='present')return;
    const correction='E1 explicitly provides sourceIp '+source.value+
      '. Keep that address. Its authorization or reputation may be unknown; do not describe the address itself as missing.';
    const all=role==='triage'?[value.summary,value.question]:
      role==='investigate'?[...value.findings.map(f=>f.claim),...value.gaps,...value.recommendations]:
      role==='manage'?[value.summary,value.rationale,...value.recommendations]:[];
    for(const entry of all){
      if(typeof entry!=='string')continue;
      ensure(!absencePatterns.some(pattern=>pattern.test(entry)),correction);
    }
    // Restrict explicit contradictory source claims to statements citing E1 alone.
    // Related evidence may legitimately contain a different source address.
    const assertions=role==='triage'?[{claim:value.summary,evidenceIds:value.evidenceIds}]:
      role==='investigate'?value.findings:
      role==='manage'?[{claim:value.summary,evidenceIds:value.evidenceIds},{claim:value.rationale,evidenceIds:value.evidenceIds}]:[];
    for(const assertion of assertions){
      if(assertion.evidenceIds.length!==1||assertion.evidenceIds[0]!=='E1')continue;
      for(const pattern of explicitSourcePatterns){
        for(const match of assertion.claim.matchAll(pattern)){
          ensure(!isIP(match[1])||match[1]===source.value,correction);
        }
      }
    }
  }
}
const defaultSourceAddressValidator=new SourceAddressValidator();
