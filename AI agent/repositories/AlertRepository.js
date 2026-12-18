import {ai} from '../database/connection.js';
import {BaseRepository} from './BaseRepository.js';

export class AlertRepository extends BaseRepository {
  constructor(database=ai) { super(database); }
  enqueue(run,rows,now) {
    return rows.length?this.query("INSERT IGNORE INTO ai_alert_processing(run_id,alert_id,seq,stage,available,updated,released_at) VALUES ?",
      [rows.map(x=>[run,x.alert_id,x.seq,'queued',now,now,x.released])]):Promise.resolve();
  }
  next(run,now) {
    return this.first("SELECT * FROM ai_alert_processing WHERE run_id=? AND stage IN ('queued','retry') AND available<=? ORDER BY seq LIMIT 1",[run,now]);
  }
  claim(job,now) {
    return this.query("UPDATE ai_alert_processing SET stage='opening',attempts=attempts+1,updated=? WHERE run_id=? AND alert_id=? AND stage IN ('queued','retry')",[now,job.run_id,job.alert_id]);
  }
  stage(job,name,ticket) {
    return this.query('UPDATE ai_alert_processing SET stage=?,updated=?,ticket=COALESCE(?,ticket) WHERE run_id=? AND alert_id=?',[name,Date.now(),ticket||null,job.run_id,job.alert_id]);
  }
  retry(job,error) {
    return this.query('UPDATE ai_alert_processing SET last_error=?,stage=?,available=?,updated=? WHERE run_id=? AND alert_id=?',
      [String(error.code||error.status||error.name).slice(0,120),'retry',Date.now()+10000,Date.now(),job.run_id,job.alert_id]);
  }
}
