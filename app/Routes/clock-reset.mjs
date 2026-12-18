import {web, q, one, txn, done, AI, current, id64, requireThat, webName} from '../../AI agent/database/connection.js';
import {ensureArrivalClock} from '../../AI agent/services/resolution-sla.js';
import {groupAlerts} from '../../AI agent/services/alerts.js';
import {saveIntakeState as save} from '../../AI agent/database/connection.js';
import {mkdir, writeFile, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';

try{
 await txn(web,async db=>{
  requireThat((await one(db,"SELECT GET_LOCK(?,0) ok",['worker_'+webName])).ok,'Stop SOCipher before resetting.');
  if(process.argv.includes('--confirm')){
   await db.commit();
   await ensureArrivalClock(db);
   await db.beginTransaction();
  }
  await q(db,'SELECT id FROM users ORDER BY id FOR UPDATE');
  const r=await current(db,true);
  requireThat(r?.individual,'Run setup before resetting.');
  const all=process.argv.includes('--all');
  const tickets=await q(db,"SELECT * FROM incidents"+(all?"":" WHERE JSON_VALUE(payload,'$.aiCreated')=1")+" FOR UPDATE");
  const ids=tickets.map(t=>t.id);
  const forget=all||process.argv.includes('--forget');
  console.log('Tickets to archive:',ids.length,all?'All tickets including manual.':'AI tickets only.', 'Clear AI history:',forget);
  if(!process.argv.includes('--confirm')){console.log('Preview only. Use --confirm to reset.');return;}
  const data={clock:r,incidents:tickets,logs:await q(db,'SELECT l.id,l.ai_seq,l.ai_group,l.ai_history,l.ai_released,l.ai_original_title,l.log_override,l.alert_override,s.is_visible,s.detectedAt FROM logs l JOIN siem_alerts s USING(id)')};
  for(const table of ['notifications','incident_history'])data[table]=all?await q(db,'SELECT * FROM '+table+' FOR UPDATE'):ids.length?await q(db,'SELECT * FROM '+table+' WHERE incident_id IN (?)',[ids]):[];
  const tables=['ai_response_actions','ai_evidence','ai_investigation_plan','ai_alert_processing','ai_incidents','ai_learning_feedback','ai_learning_memory'];
  for(const table of tables)data[table]=await q(db,'SELECT * FROM '+AI+table+(forget?' FOR UPDATE':' WHERE run_id=? FOR UPDATE'),forget?[]:[r.id]);
  const dir=process.env.SOCIPHER_BACKUP_DIR||join(homedir(),'SOCipher-backups');
  await mkdir(dir,{recursive:true});
  const file=join(dir,'reset-'+Date.now()+'.json'),body=JSON.stringify(data);
  await writeFile(file,body,{flag:'wx',mode:0o600});
  requireThat(await readFile(file,'utf8')===body,'Archive verification failed');
  console.log('Archive saved:',file);
  if(all){
   for(const table of ['notifications','incident_history','incidents'])await q(db,'DELETE FROM '+table);
   await q(db,'UPDATE logs SET alert_override=NULL,log_override=NULL WHERE alert_override IS NOT NULL OR log_override IS NOT NULL');
  }else if(ids.length){
   for(const table of ['notifications','incident_history'])await q(db,'DELETE FROM '+table+' WHERE incident_id IN (?)',[ids]);
   await q(db,'DELETE FROM incidents WHERE id IN (?)',[ids]);
  }
  for(const table of tables)await q(db,'DELETE FROM '+AI+table+(forget?'':' WHERE run_id=?'),forget?[]:[r.id]);
  const seconds=[30,60].includes(Number(r.seconds))?Number(r.seconds):60;
  const next={...r,id:id64(),seconds,paused:true,next:Date.now()+seconds*1000};
  if(!forget){
   const aliases=new Map();
   for(const table of ['ai_learning_memory','ai_learning_feedback']){
    for(const item of data[table]){
     item.run_id=next.id;
     if(!item.ticket.startsWith('hist:')&&!item.ticket.startsWith('past:')){if(!aliases.has(item.ticket))aliases.set(item.ticket,'past:'+id64());item.ticket=aliases.get(item.ticket);}
     if(table==='ai_learning_memory'){item.state='queued';item.vector_id=null;}
     await q(db,'INSERT INTO '+AI+table+' SET ?',[item]);
    }
   }
  }
  console.log(await groupAlerts(db,next,{restart:true}));
  await save(db,next);
  if(forget){
   for(const t of [...(all?['incidents','incident_history','notifications']:[]),...tables.map(t=>AI+t)])requireThat(!(await one(db,'SELECT 1 FROM '+t+' LIMIT 1')),'Remaining data in '+t);
  }
 });
 if(process.argv.includes('--confirm'))console.log('Reset committed. Intake paused.');
}catch(e){console.error(e.code||e.message);process.exitCode=1;}finally{await done();}