import {q, one, current, iso, requireThat} from '../database/connection.js';

// Source timestamps remain available for evidence correlation. Arrival is UTC.
export const sqlTime = ms => iso(ms).replace('T',' ').slice(0,-1);
export const arrival = stamp => stamp ? Date.parse(stamp.replace(' ','T')+'Z') : null;

export async function setDeadline(...args){ return defaultResolutionSlaService.setDeadline(...args); }

// Run under the existing worker lock. DDL must precede the data transaction.
export async function ensureArrivalClock(...args){ return defaultResolutionSlaService.ensureArrivalClock(...args); }


/** Object-oriented service; original named functions remain compatibility delegates. */
export class ResolutionSlaService {
  async setDeadline(db, incident, limits = null) {
   const key = 'sla_'+incident.severity.toLowerCase();
   const hours = Number(limits?.[key] ?? (await one(db,
    'SELECT setting_value v FROM application_settings WHERE setting_key=?',[key]))?.v);
   const start = Date.parse(incident.detectedAt || incident.created);
   requireThat(Number.isFinite(start) && hours > 0 && hours <= 8760, 'Invalid resolution SLA');
   const due = start + Math.round(hours * 3600000);
   incident.dueAt = iso(due);
   if (incident.aiTimer) {
    incident.aiTimer.resolution_due = due;
    if (due > Date.now()) {
     incident.aiTimer.breached = null;
     incident.aiTimer.breachTier = 0;
    }
   }
  }

  async ensureArrivalClock(db) {
   if (!(await one(db, "SHOW COLUMNS FROM siem_alerts LIKE 'detectedAt'"))) {
    await q(db, 'ALTER TABLE siem_alerts ADD COLUMN IF NOT EXISTS detectedAt DATETIME(6) NULL');
   }
   const state = await current(db);
   if (!state || state.arrivalClock) return;
   await db.beginTransaction();
   try {
    await q(db, 'SELECT id FROM users ORDER BY id FOR UPDATE');
    const clock = await current(db, true);
    const released = await q(db, 'SELECT id,ai_released FROM logs WHERE ai_released IS NOT NULL');
    for (const row of released) {
     await q(db, 'UPDATE siem_alerts SET detectedAt=? WHERE id=? AND detectedAt IS NULL',
      [sqlTime(Number(row.ai_released)),row.id]);
    }
    const settings = await q(db, "SELECT setting_key,setting_value FROM application_settings WHERE setting_key LIKE 'sla_%'");
    const limits = Object.fromEntries(settings.map(x=>[x.setting_key,x.setting_value]));
    const cases = await q(db, 'SELECT i.id,i.payload,i.status,s.detectedAt FROM incidents i LEFT JOIN siem_alerts s ON s.id=i.alert_id FOR UPDATE');
    for (const row of cases) {
     const incident = JSON.parse(row.payload);
     const detected = arrival(row.detectedAt);
     incident.detectedAt = Number.isFinite(detected) ? iso(detected) : incident.created;
     // Keep the original duration for completed tickets when policy has since changed.
     const duration = Date.parse(incident.dueAt) - Date.parse(incident.created);
     if (['Closed','Resolved'].includes(row.status) && duration > 0 && duration <= 8760*3600000) {
      incident.dueAt = iso(Date.parse(incident.detectedAt) + duration);
      if (incident.aiTimer) incident.aiTimer.resolution_due = Date.parse(incident.dueAt);
     } else {
      await setDeadline(db, incident, limits);
     }
     await q(db, 'UPDATE incidents SET payload=?,updated_at=updated_at WHERE id=?',[JSON.stringify(incident),row.id]);
    }
    clock.seconds = [30,60].includes(Number(clock.seconds)) ? Number(clock.seconds) : 60;
    clock.next = Date.now() + clock.seconds*1000;
    clock.arrivalClock = true;
    await q(db, "UPDATE application_settings SET setting_value=? WHERE setting_key='socipher_intake'", [JSON.stringify(clock)]);
    await db.commit();
   } catch (error) {
    await db.rollback();
    throw error;
   }
  }
}
const defaultResolutionSlaService=new ResolutionSlaService();
