import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { createFirewall } from './services/firewall.js';

const token=process.env.SIMULATION_API_TOKEN;
if(!token||token.length<32||/[\r\n]/.test(token))throw Error('Missing or invalid simulation API token');
const firewall=createFirewall();
firewall.initialize();
const authenticated=req=>{
  const actual=Buffer.from(req.headers.authorization||''), expected=Buffer.from('Bearer '+token);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
};
function respond(res,status,data){
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
  res.end(JSON.stringify(data));
}
async function body(req){
  let raw='';
  for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>8192)throw new RangeError('Body too large');}
  const input=JSON.parse(raw);
  if(!input||typeof input!=='object'||Array.isArray(input))throw new RangeError('Invalid request');
  for(const key of ['incidentId','actorId'])if(input[key]!==undefined&&(typeof input[key]!=='string'||input[key].length>128))throw new RangeError('Invalid action context');
  return input;
}
const server=http.createServer(async(req,res)=>{
  if(!authenticated(req))return respond(res,401,{success:false,message:'Unauthorized'});
  try{
    if(req.method==='GET'&&req.url==='/health')return respond(res,200,{success:true,service:'sim-firewall'});
    if(req.method==='GET'&&req.url==='/state')return respond(res,200,{success:true,state:firewall.state()});
    if(req.method==='GET'&&req.url==='/events')return respond(res,200,{success:true,events:firewall.events()});
    if(req.method==='POST'&&req.url==='/actions'){
      const input=await body(req);
      return respond(res,200,firewall.execute(input.action,input.target,input.rate,input));
    }
    return respond(res,404,{success:false,message:'Route not found'});
  }catch(error){
    if(error instanceof RangeError||error instanceof SyntaxError)return respond(res,400,{success:false,message:error.message});
    console.error('Firewall action failed:',error.message);
    return respond(res,500,{success:false,verified:false,message:'Firewall execution failed; inspect lab logs'});
  }
});
server.requestTimeout=15000;
server.headersTimeout=5000;
server.listen(4100,'0.0.0.0',()=>console.log('SOCipher firewall restored and ready'));
