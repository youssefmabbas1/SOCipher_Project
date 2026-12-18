import {ai,q} from '../database/connection.js';
import {BaseRepository} from './BaseRepository.js';

export class IncidentRepository extends BaseRepository {
  constructor(database=ai) { super(database); }
  findReport(run,ticket) { return this.first('SELECT report FROM ai_incidents WHERE run_id=? AND ticket=?',[run,ticket]); }
  insert(db,key,report,alert,alertId=alert.id) {
    return q(db,
      'INSERT INTO ai_incidents(run_id,ticket,trace_id,report,alert_id,severity,title,verification,updated) VALUES(?,?,?,?,?,?,?,?,?)',
      [...key,report.runId,JSON.stringify(report),alertId,report.severity||alert.severity,alert.title,report.verification.status,Date.now()]);
  }
  planStep(db,key,index,step,objective,outcome) {
    return q(db,
      'INSERT INTO ai_investigation_plan VALUES(?,?,?,?,?,?,?)',
      [...key,index+1,objective,step.checkId,step.reason,JSON.stringify(outcome||null)]);
  }
}
