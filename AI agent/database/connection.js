import {loadLocalEnv} from '../config/config.js';
import mysql from 'mysql2/promise';

loadLocalEnv();
export const env=process.env;
export const webName=env.WEB_DB || 'socipher_data', aiName=env.AI_DB || 'socipher_ai';
if (
    ![webName, aiName].every(x =>
        /^[a-zA-Z][a-zA-Z0-9_]{0,47}$/.test(x)
    ) ||
    webName.toLowerCase() === aiName.toLowerCase()
) {
    throw Error('Set two distinct database names');
}
export const base={host:env.DB_HOST||'127.0.0.1', port:Number(env.DB_PORT||3306), user:env.DB_USER||'root', password:env.DB_PASS||'', timezone:'Z', dateStrings:true,charset:'utf8mb4_unicode_ci',connectionLimit:6,jsonStrings:true};
export const web=mysql.createPool({...base,database:webName});
export const ai=mysql.createPool({...base,database:aiName});
export const q=(...args)=>database.query(...args);
export const one=(...args)=>database.first(...args);
export const txn=(...args)=>database.transaction(...args);
export const done=()=>database.close();
export const iso=ms=>new Date(ms).toISOString();
export function requireThat(ok, message, status=409){
 if(!ok) throw Object.assign(new Error(message),{status});
}
export async function current(db,lock=false){
 const row=await one(db,"SELECT setting_value v FROM application_settings WHERE setting_key='socipher_intake'"+(lock?" FOR UPDATE":""));
 return row?JSON.parse(row.v):null;
}
export function saveIntakeState(db,state){
 return q(db,"INSERT INTO application_settings(setting_key,setting_value,value_type) VALUES ('socipher_intake',?,'string') ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)",[JSON.stringify(state)]);
}
// Both supported dumps already contain individually scheduled events.
export async function checkIntake(){
 const state=await current(web);
 requireThat(state?.presentation===8 || (state?.individual && state.grouped && !state.presentation),
  'Expected the SOCipher individual-event database or presentation version 8.');
 await q(web,'SELECT ai_group,ai_released,ai_history,ai_seq,ai_original_title FROM logs LIMIT 0');
 await q(ai,'SELECT title,status FROM ai_incidents LIMIT 0');
 return state;
}
export const id64=()=>crypto.randomUUID();
export const AI=aiName+'.';

/** Database facade. Two independent pools, transaction ordering and query API retained. */
export class DatabaseConnection {
  constructor(webPool=web,agentPool=ai) { this.website=webPool; this.agent=agentPool; }
  async query(database,sql,params=[]) { return (await database.query(sql,params))[0]; }
  async first(database,sql,params=[]) { return (await this.query(database,sql,params))[0]; }
  async transaction(database,work) {
    const db=await database.getConnection();
    try { await db.beginTransaction(); const value=await work(db); await db.commit(); return value; }
    catch(err){ await db.rollback(); throw err; } finally { db.release(); }
  }
  close() { return Promise.all([this.website.end(),this.agent.end()]); }
}

const database=new DatabaseConnection();
