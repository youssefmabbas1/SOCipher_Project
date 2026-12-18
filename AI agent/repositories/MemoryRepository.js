import {ai} from '../database/connection.js';
import {BaseRepository} from './BaseRepository.js';

export class MemoryRepository extends BaseRepository {
  constructor(database=ai) { super(database); }
  next(run) {
    return this.first("SELECT m.*,j.alert_id,i.report FROM ai_learning_memory m LEFT JOIN ai_incidents i USING(run_id,ticket) LEFT JOIN ai_alert_processing j USING(run_id,ticket) WHERE m.run_id=? AND m.state='queued' AND (m.ticket LIKE 'hist:%' OR (JSON_VALUE(i.report,'$.provider')='ollama' AND i.verification='passed')) ORDER BY m.available LIMIT 1",[run]);
  }
  markIndexed(run,item,id) {
    return this.query("UPDATE ai_learning_memory SET state='indexed',vector_id=? WHERE run_id=? AND ticket=? AND available=?",[id,run,item.ticket,item.available]);
  }
}
