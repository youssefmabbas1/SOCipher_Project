'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);

class ClockRunner {
  constructor(env=process.env) {
    this.env=env;
    this.timer=null;
    this.running=false;
    const name=process.platform==='win32'?'php.exe':'php';
    const paths=[env.PHP_CLI_PATH,env.PHP_CGI_PATH&&path.join(path.dirname(env.PHP_CGI_PATH),name),
      env.XAMPP_HOME&&path.join(env.XAMPP_HOME,'php',name),
      ...[...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map(d=>d+':/xampp/php/'+name),
      ...(env.PATH||'').split(path.delimiter).filter(Boolean).map(dir=>path.join(dir,name))];
    this.php=paths.find(p=>p&&fs.existsSync(p)&&fs.statSync(p).isFile());
    if(!this.php)throw new Error('PHP CLI missing. Set PHP_CLI_PATH to php.exe or php.');
  }
  async command(op,value) {
    const args=[path.join(__dirname,'../../Routes/clock.php'),op];
    if(value!==undefined)args.push(value);
    const {stdout}=await run(this.php,args,{env:{...this.env,DB_NAME:this.env.DB_NAME||this.env.WEB_DB||'socipher_data'},windowsHide:true,timeout:30000});
    return JSON.parse(stdout);
  }
  async start(resume=false,onChange=()=>{}) {
    const state=await this.command(resume?'resume':'status');
    console.log(state.paused?'Intake paused. Use npm run clock -- resume.':'Intake active every '+state.seconds+' seconds.');
    this.running=true;
    const tick=async()=>{
      if(!this.running)return;
      try {
        const result=await this.command('tick');
        if(result?.scheduleRequired){
          const {scheduleNewAlerts}=await import('./schedule.mjs');
          await scheduleNewAlerts();
          onChange();
        } else if(result?.id) {
          onChange();
        }
      }
      catch(e){console.error('Website clock:',String(e.stderr||e.message).slice(0,300));}
      if(this.running)this.timer=setTimeout(tick,1000);
    };
    this.timer=setTimeout(tick,1000);
  }
  stop() {
    this.running=false;
    clearTimeout(this.timer);
  }
}
module.exports={ClockRunner};
