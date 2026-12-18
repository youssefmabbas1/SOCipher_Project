// Import reconciliation only. AlertClock.php remains the sole release producer.
import {web, q, txn, current} from '../../../AI agent/database/connection.js';
import {groupAlerts} from '../../../AI agent/services/alerts.js';

export function scheduleNewAlerts(){
  return txn(web,async db=>{
    await q(db,'SELECT id FROM users ORDER BY id FOR UPDATE');
    const state=await current(db,true);
    if(state?.individual) await groupAlerts(db,state);
  });
}
