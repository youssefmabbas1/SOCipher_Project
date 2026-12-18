import {connectMcp} from './client.js';

// Share the same request budget between new investigations and existing tickets.
const cache=new Map();
let next=0;
export class ToolRateLimiter {
 constructor(client,config) { this.client=client; this.config=config; this.tools=client.tools; this.close=client.close; }
 async call(name,args){
  if(name!=='virustotal_reputation'||!this.config.external)return this.client.call(name,args);
  const key=args.type+':'+args.value,now=Date.now();
  const old=cache.get(key);
  if(old?.until>now)return old.result;
  if(now<next)return {status:'queued',retryAt:next};
  next=now+16000;
  const result=await this.client.call(name,args);
  if(['ok','not_found'].includes(result.status)){
   if(cache.size>=512)cache.delete(cache.keys().next().value);
   cache.set(key,{result,until:now+86400000});
  }
  if(result.status==='rate_limited')next=Date.now()+60000;
  if(result.status==='unauthorized')next=Date.now()+600000;
  return result;
 }
}

export async function limitedClient(config){
 return new ToolRateLimiter(await connectMcp(config),config);
}
