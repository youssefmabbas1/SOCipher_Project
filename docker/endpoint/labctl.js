import { smtpExchange } from './services/smtp-client.js';
if (process.getuid?.() === 0) { process.setgid(1000); process.setuid(1000); }
const { readFixture, saveSessionFixture, totp } = await import('./services/identity.js');
const token=process.env.SIMULATION_API_TOKEN;
const base='http://127.0.0.1:'+(process.env.ENDPOINT_PORT||4200);
const [cmd,target,...opts]=process.argv.slice(2);
const emit=data=>{
  if(process.argv.includes('--human') && typeof data.code==='number' && data.stage) {
    console.log('SMTP '+data.stage+' -> '+data.code+' '+data.text);
  } else if(process.argv.includes('--human') && typeof data.httpStatus==='number' && (cmd==='login'||cmd==='session')) {
    console.log('HTTP '+data.httpStatus+' -> '+(data.reason||(data.success?'accepted':'rejected'))+(data.username?' ('+data.username+')':''));
    if(data.sessionSaved) console.log('Usable lab session saved for subsequent session test.');
  } else console.log(JSON.stringify(data,null,2));
};
async function request(path,{payload,bearer=token}={}) {
  const r=await fetch(base+path,{method:payload===undefined?'GET':'POST',
    headers:{...(bearer?{authorization:'Bearer '+bearer}:{}),...(payload===undefined?{}:{'content-type':'application/json'})},
    ...(payload===undefined?{}:{body:JSON.stringify(payload)}),signal:AbortSignal.timeout(6000)});
  return {httpStatus:r.status,...await r.json()};
}
try {
  if(cmd==='state'||cmd==='events'||cmd==='health')emit(await request('/'+cmd));
  else if(cmd==='mail'&&target)emit(await request('/mailbox/message?id='+encodeURIComponent(target)));
  else if(cmd==='smtp-probe'&&target)emit(await smtpExchange({token,host:'127.0.0.1',port:Number(process.env.SMTP_PORT||2525),sender:target,probe:true}));
  else if(cmd==='login'&&target){
    const fixture=readFixture(target);
    const password=opts.includes('--previous')?fixture.previousPassword:fixture.password;
    if(!password)throw new Error('No previous lab password recorded');
    if(opts.includes('--otp')&&!fixture.mfaSecret)throw new Error('MFA is not enabled for this lab account');
    const result=await request('/identity/login',{bearer:null,payload:{username:target,password,
      ...(opts.includes('--otp')?{otp:totp(fixture.mfaSecret)}:{}),...(opts.includes('--wrong-otp')?{otp:'invalid'}:{})}});
    if(result.token){saveSessionFixture(target,result.token);}
    const {token:sessionToken,...safe}=result;
    emit({...safe,sessionSaved:Boolean(sessionToken)});
  } else if(cmd==='session'&&target){
    const fixture=readFixture(target);
    if(!fixture.savedSession)throw new Error('No saved lab session; run login first');
    emit(await request('/identity/me',{bearer:fixture.savedSession}));
  } else {
    console.log('Usage: node labctl.js health|state|events|mail <resourceId>|smtp-probe <sender>|login <account> [--previous] [--otp]|session <account>');
    process.exitCode=1;
  }
} catch(error){console.error(error.message);process.exitCode=1;}
