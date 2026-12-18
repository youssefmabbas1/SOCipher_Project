const retired='Notify account owner';
const oldRate='Rate-limit traffic';
const isRetired=value=>typeof value==='string'&&value.toLowerCase()===retired.toLowerCase();
const eventText=event=>Array.isArray(event)?event[1]:typeof event==='string'?event:event?.action??event?.text;
export function obsoleteEvent(event){
  const text=eventText(event);
  return typeof text==='string'&&/(?:^|\s[—-]\s)(?:Notify account owner(?:\s[—-]| not verified|$)|User notification requested for\b|Rate limit requested for\b)/i.test(text);
}
export function scrubPolicy(value){
  if(Array.isArray(value))return value.map(scrubPolicy);
  if(!value||typeof value!=='object')return value;
  for(const [key,item] of Object.entries(value)){
    if(key==='action_types'&&Array.isArray(item))value[key]=item.filter(v=>!isRetired(v)).map(v=>v===oldRate?'Rate Limit':v);
    else if(typeof item==='object'&&item!==null)value[key]=scrubPolicy(item);
  }
  return value;
}
export function cleanIncident(payload){
  if(payload.category==='Unauthorized Access'){
    delete payload.userNotificationRequests;
    for(const key of ['authPlaybook','unauthorizedPlaybook'])if(payload[key]){
      for(const field of ['notifyRequested','notifyRequestedAt','userNotified'])delete payload[key][field];
    }
    if(payload.simulationExecutions)delete payload.simulationExecutions[retired];
  }
  if(payload.networkPlaybook){
    delete payload.networkPlaybook.rateLimitRequested;
    delete payload.networkPlaybook.rateLimitRequestedAt;
    // Old blocks were only in the old container namespace and cannot be claimed as active.
    if(payload.networkPlaybook.blockExecution?.persisted!==true){
      for(const field of ['blockExecution','ipBlocked','ipBlockRequested','blockedSource'])delete payload.networkPlaybook[field];
    }
  }
  for(const key of ['events','actionsTaken'])if(Array.isArray(payload[key]))payload[key]=payload[key].filter(e=>!obsoleteEvent(e));
  return scrubPolicy(payload);
}
