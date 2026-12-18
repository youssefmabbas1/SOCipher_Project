import {q,one} from '../database/connection.js';

/** Repository base: all request values travel as query parameters. */
export class BaseRepository {
  constructor(database) { this.database=database; }
  query(sql,params=[]) { return q(this.database,sql,params); }
  first(sql,params=[]) { return one(this.database,sql,params); }
}
