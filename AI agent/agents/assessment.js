// Display names and lookup identifiers only.
const clean=t=>String(t||'').replace(/\s+/g,' ').trim();
export function assessment(...args){ return defaultAssessmentPolicy.assessment(...args); }



/** Object-oriented service; original named functions remain compatibility delegates. */
export class AssessmentPolicy {
  assessment(a){
   const original=clean(a.originalTitle||a.title),message=clean(a.message);
   const text=original+' '+message;
   const source=a.sourceIp?' from '+a.sourceIp:'';
   const account=a.username&&a.username!=='[email]'?' for '+a.username:'';
   function candidate(techniqueId,summary){
    return {summary:clean(summary),reference:{techniqueId}};
   }
   if(a.category==='Phishing')return candidate('T1566',original||'Suspicious email');
   if(a.category==='Network Attack'){
    if(/denial of service|traffic flood|\bddos\b/i.test(text))
     return candidate('T1498','Possible traffic flood'+source);
    if(/invalid handshake|invalid record|TLS/i.test(text))
     return candidate('T1573',(/handshake/i.test(text)?'Invalid TLS handshake':'Anomalous TLS traffic')+source);
    if(/APT User-Agent|package management/i.test(text))
     return candidate('T1071.001','Outbound package manager request'+source);
    if(/HTTP/i.test(text))
     return candidate('T1071.001','Unmatched HTTP response'+source);
    return candidate('T1071','Network protocol anomaly'+source);
   }
   if(/crack_passwords|password cracking/i.test(text))
    return candidate('T1110.002','Suspected password cracking on '+(a.hostname||'monitored host'));
   if(/brute force|auth fail|password spray/i.test(text))
    return candidate('T1110','Repeated authentication failures'+account+source);
   if(/webshell_cmd|web shell/i.test(text))
    return candidate('T1505.003','Possible web shell activity on '+(a.hostname||'monitored host'));
   if(/sudo|escalated_command/i.test(text))
    return candidate('T1548.003','Privileged command activity'+account);
   if(/\bvpn\b|attacker_vpn/i.test(text))
    return candidate('T1133','VPN session activity'+account+source);
   return candidate('T1078',(/change_user|\bsu\[/i.test(text)?'Account switch':'Account access under review')+account+source);
  }
}
const defaultAssessmentPolicy=new AssessmentPolicy();
