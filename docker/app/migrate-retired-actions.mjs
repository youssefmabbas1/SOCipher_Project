import {web,ai,txn,q,done} from '../../AI agent/database/connection.js';
import {cleanIncident,obsoleteEvent,scrubPolicy} from './retired-actions.mjs';
try {
  await txn(web,async db=>{
    // Display timezone only; SQL and SLA continue to use UTC.
    const marker=await q(db,"SELECT setting_key FROM application_settings WHERE setting_key='cairo_display_v1' FOR UPDATE");
    if(!marker.length){
      await q(db,"INSERT INTO application_settings (setting_key,setting_value,value_type) VALUES ('timezone','Africa/Cairo','string') ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)");
      await q(db,"INSERT INTO application_settings (setting_key,setting_value,value_type) VALUES ('cairo_display_v1','1','number')");
    }
    // Historical audit history remains untouched. Normalize retired *current* statuses only.
    await q(db,"UPDATE incidents SET status='Under Investigation',payload=JSON_SET(payload,'$.status','Under Investigation'),updated_at=updated_at WHERE status IN ('Response in Progress','Contained','Pending Approval')");
    const candidates=await q(db,"SELECT id,payload FROM incidents WHERE payload LIKE '%Notify account owner%' OR payload LIKE '%notifyRequested%' OR payload LIKE '%userNotified%' OR payload LIKE '%userNotificationRequests%' OR payload LIKE '%rateLimitRequested%' OR payload LIKE '%Rate-limit traffic%' OR payload LIKE '%blockExecution%' OR payload LIKE '%ipBlockRequested%' OR payload LIKE '%ipBlocked%' FOR UPDATE");
    for(const row of candidates){
      const updated=JSON.stringify(cleanIncident(JSON.parse(row.payload)));
      if(updated!==row.payload)await q(db,'UPDATE incidents SET payload=?,updated_at=updated_at WHERE id=?',[updated,row.id]);
    }
    await q(db,"DELETE FROM notifications WHERE notification_type='requestUserNotification'");
    await q(db,"DELETE FROM incident_history WHERE action='requestUserNotification'");
    const rows=await q(db,"SELECT id,details FROM incident_history WHERE details LIKE '%Notify account owner%' OR details LIKE '%User notification requested for%' OR details LIKE '%Rate limit requested for%' OR details LIKE '%userNotificationRequests%' FOR UPDATE");
    for(const row of rows){
      const detail=JSON.parse(row.details);
      if(Array.isArray(detail.events))detail.events=detail.events.filter(e=>!obsoleteEvent(e));
      if(Array.isArray(detail.changed))detail.changed=detail.changed.filter(key=>key!=='userNotificationRequests');
      // Keep other history and status transitions; remove only exclusive retired-action events.
      await q(db,'UPDATE incident_history SET details=? WHERE id=?',[JSON.stringify(detail),row.id]);
    }
    console.log('Website retired-action migration checked '+candidates.length+' incident(s).');
  });
  await txn(ai,async db=>{
    for(const row of await q(db,'SELECT category,action_types FROM ai_action_policies FOR UPDATE')){
      const current=JSON.parse(row.action_types);
      const next=scrubPolicy({action_types:current}).action_types;
      if(JSON.stringify(next)!==JSON.stringify(current))await q(db,'UPDATE ai_action_policies SET action_types=? WHERE category=?',[JSON.stringify(next),row.category]);
    }
    for(const row of await q(db,"SELECT run_id,ticket,report FROM ai_incidents WHERE report LIKE '%Notify account owner%' OR report LIKE '%Rate-limit traffic%' FOR UPDATE")){
      const report=JSON.parse(row.report);
      await q(db,'UPDATE ai_incidents SET report=? WHERE run_id=? AND ticket=?',[JSON.stringify(scrubPolicy(report)),row.run_id,row.ticket]);
    }
    console.log('AI retired-action policy migration completed.');
  });
}finally{await done();}
