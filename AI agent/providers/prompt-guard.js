// Non-database, advisory instructions. The evidence and fixed routing still control decisions.
// Never turn ATT&CK references or previous memories into facts about the current incident.
export function agentSafetyAppend(role, payload={}) {
  const basic = ' Distinguish observed event facts from hypotheses. A SIEM alert category or an ATT&CK catalog lookup is not proof an attack succeeded. An absent field in E1 is not proof that the field is absent from separate related logs; cite the exact evidence ID for each observation.';
  if(role==='triage') return basic+' Summarize only the source alert and preserve its original severity. Keep questions as questions.';
  if(role==='investigate') return basic+
    ' Findings must be affirmative statements directly supported by cited observed records. Do not convert a DNS query, TLS anomaly, possible web-shell label, suspected password cracking, or a MITRE mapping into a confirmed compromise. Do not infer MFA, login success, actor identity, or missing traffic volumes. If unresolved, list the material unknown in gaps and use low confidence. Ask to verify records, not to take an unsupported action.';
  if(role==='manage') return basic+
    ' Use the route and original severity supplied by software; do not change them. Distinguish an ATT&CK reference being available from independent confirmation that a technique occurred. Do not say no attack mapping exists when a mapping reference was supplied. Do not assert compromise or unauthorized access from a category label. Recommend evidence collection only.';
  if(role==='reflect') return basic+
    ' Grade only affirmative statements in reviewTarget.assertions and the stated routing/action. Gaps and requests to verify information are not assertions. If material unknowns are explicitly listed in investigation.gaps and confidence is low, that is calibrated uncertainty, not an unacknowledged_gap. For unsupported_claim, identify an EXACT, affirmative assertion and why cited observed evidence does not support it; do not object merely to missing data. Never automatically accept a genuine fabricated assertion, unsafe action, bad citation, wrong severity, or wrong reviewer. A possible hypothesis should not be treated as a confirmed incident.';
  return '';
}
