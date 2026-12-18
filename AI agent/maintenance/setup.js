import {ensureArrivalClock} from '../services/resolution-sla.js';
import {validatePolicies} from '../services/actions.js';
import {updatePresentation, groupAlerts} from '../services/alerts.js';
import {q, one, current, AI, base, webName, aiName, id64, requireThat, env} from '../database/connection.js';
import {saveIntakeState as save} from '../database/connection.js';
import {enrich, nearby, writeEvidence} from '../services/intelligence.js';
import {asAlert} from '../services/website.js';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';

// Called under the intake lock. DDL is repeatable, then both schemas update in one transaction.
export async function upgrade(db){
 const state=await current(db);
 await q(db,'ALTER TABLE '+AI+'ai_action_policies ADD COLUMN IF NOT EXISTS action_types JSON');
 if(await one(db,"SHOW COLUMNS FROM "+AI+"ai_incidents LIKE 'summary'"))
  await q(db,'ALTER TABLE '+AI+'ai_incidents CHANGE COLUMN summary title TEXT');
 await q(db,'ALTER TABLE siem_alerts ADD INDEX IF NOT EXISTS ix_ai_event_time(event_time_utc)');
 await db.beginTransaction();
 try{
  await validatePolicies(db,AI);
  if(!state.presentation){
   await q(db,"UPDATE logs SET alert_override=JSON_SET(alert_override,'$.status','Investigating') WHERE JSON_VALUE(alert_override,'$.status')='Acknowledged'");
   await q(db,'UPDATE '+AI+'ai_incidents a JOIN incidents i ON i.id=a.ticket SET a.title=i.title');
   const rows=await q(db,'SELECT i.id ticket,i.payload,i.status currentStatus,a.report,r.state actionState,r.result,s.*,l.ai_original_title FROM incidents i LEFT JOIN '+AI+'ai_incidents a ON a.ticket=i.id AND a.run_id=? LEFT JOIN '+AI+'ai_response_actions r ON r.ticket=i.id AND r.run_id=a.run_id LEFT JOIN logs l ON l.id=i.alert_id LEFT JOIN siem_alerts s ON s.id=l.id',[state.id]);
   for(const row of rows){
    const x=JSON.parse(row.payload),key=[state.id,row.ticket];
    if(x.aiTimer)for(const k of Object.keys(x.aiTimer))if(/^ack/i.test(k))delete x.aiTimer[k];
    x.status=row.currentStatus==='Acknowledged'?'Under Investigation':row.currentStatus;
    if(row.id){
     const a=asAlert(row);
     const logs=await nearby(db,a);
     x.aiNotes??=a.message;
     if(!x.notes)x.notes=x.aiNotes;
     if(a.sourceIp&&!x.ip)x.ip=a.sourceIp;
     if(a.username&&!x.user)x.user=a.username;
     if(a.hostname&&(!x.asset||x.asset==='monitoring'))x.asset=a.hostname;
     if(x.aiCreated&&(a.telemetry||!x.summary||x.summary.startsWith('{')))x.summary=a.message;
     if(row.report){
      const report=JSON.parse(row.report);
      await enrich(report,a,logs,{historical:true});
      if(row.actionState==='verified'&&row.result&&!(x.actionsTaken||[]).includes(row.result))(x.actionsTaken??=[]).push(row.result);
      await q(db,'UPDATE '+AI+'ai_incidents SET report=?,status=? WHERE run_id=? AND ticket=?',[JSON.stringify(report),x.status,...key]);
      await writeEvidence(db,AI,key,report);
      // The source-group copy remains in the full report for references to G1.
      await q(db,"DELETE FROM "+AI+"ai_evidence WHERE run_id=? AND ticket=? AND kind='source_group'",key);
     }
    }
    await q(db,'UPDATE incidents SET payload=?,status=? WHERE id=?',[JSON.stringify(x),x.status,row.ticket]);
   }
   state.presentation=7;
   await save(db,state);
   console.log('Updated incident details:',rows.length);
  }
  // Early versions copied full host metrics into related logs. Keep original SIEM events intact.
  if(!state.accessEvidence){
   const reports=await q(db,"SELECT ticket,report FROM "+AI+"ai_incidents WHERE run_id=? AND report LIKE '%metricbeat%'",[state.id]);
   for(const row of reports){
    const report=JSON.parse(row.report);
    if(report.mode!=='local')continue;
    const old=report.evidence.filter(e=>e.kind==='related_log'&&/metricbeat/i.test(e.data.message)&&/cpu/i.test(e.data.message));
    if(!old.length)continue;
    const refs=old.map(e=>e.id);
    report.evidence=report.evidence.filter(e=>!refs.includes(e.id));
    for(const entry of [...report.checks,...(report.investigation?.findings||[])])
     if(entry.evidenceIds)entry.evidenceIds=entry.evidenceIds.filter(id=>!refs.includes(id));
    await q(db,'DELETE FROM '+AI+"ai_evidence WHERE run_id=? AND ticket=? AND kind='related_log' AND ref IN (?)",[state.id,row.ticket,refs]);
    await q(db,'UPDATE '+AI+'ai_incidents SET report=? WHERE run_id=? AND ticket=?',[JSON.stringify(report),state.id,row.ticket]);
   }
   await save(db,{...state,presentation:7,accessEvidence:true});
  }
  await updatePresentation(db);
  await db.commit();
 }catch(e){await db.rollback();throw e;}
}

import mysql from 'mysql2/promise';

const db = await mysql.createConnection(base);

const tables = [
    'users',
    'assets',
    'siem_alerts',
    'logs',
    'incidents',
    'incident_history',
    'notifications',
    'siem_labels',
    'application_settings'
];

const names = async schema => (
    await q(
        db,
        "SELECT TABLE_NAME t FROM information_schema.tables WHERE TABLE_SCHEMA=?",
        [schema]
    )
).map(x => x.t);

const archive = join(
    env.SOCIPHER_BACKUP_DIR || join(homedir(), 'SOCipher-backups'),
    new Date().toISOString().replace(/[:.]/g, '-')
);

async function backup(schema) {
    await mkdir(archive, {
        recursive: true,
        mode: 0o700
    });

    const file = join(archive, schema + '.sql');

    const bin = env.DUMP_PATH || (
        process.platform === 'win32'
            ? 'C:/xampp/mysql/bin/mysqldump.exe'
            : 'mysqldump'
    );

    const result = spawnSync(bin, [
        '--no-defaults',
        '--host=' + base.host,
        '--port=' + base.port,
        '--user=' + base.user,
        '--single-transaction',
        '--hex-blob',
        '--result-file=' + file,
        schema
    ], {
        windowsHide: true,
        env: {
            ...env,
            MYSQL_PWD: base.password
        }
    });

    requireThat(
        result.status === 0,
        'Backup failed. Check DUMP_PATH and database permissions.'
    );

    const bytes = await readFile(file);

    requireThat(
        bytes.length > 100 &&
        bytes.subarray(-256).toString().includes('Dump completed'),
        'Incomplete backup'
    );

    const hash = Buffer.from(
        await crypto.subtle.digest('SHA-256', bytes)
    ).toString('hex');

    await writeFile(
        file + '.sha256',
        hash + '  ' + schema + '.sql\n'
    );

    console.log('Backup saved:', file);
}

async function ensure(schema) {
    await q(
        db,
        'CREATE DATABASE IF NOT EXISTS ' + schema +
        ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
    );

    await q(db, 'USE ' + schema);
}

async function prepareAI() {
    const desired = ["ai_alert_processing", "ai_incidents", "ai_evidence", "ai_action_policies", "ai_investigation_plan", "ai_response_actions", "ai_learning_feedback", "ai_learning_memory"];
    const before = await names(aiName);
    const missing = desired.filter(t => !before.includes(t));
    requireThat(!missing.length, 'Import existing socipher_ai database first. Missing tables: ' + missing.join(', '));
    await q(db, 'USE ' + aiName);
    await q(db, 'ALTER TABLE ai_incidents ADD COLUMN IF NOT EXISTS status VARCHAR(64)');
}

async function schedule() {
    await q(
        db,
        `ALTER TABLE logs
        ADD COLUMN IF NOT EXISTS ai_seq INT UNIQUE,
        ADD COLUMN IF NOT EXISTS ai_released BIGINT,
        ADD COLUMN IF NOT EXISTS ai_history TINYINT DEFAULT 0,
        ADD COLUMN IF NOT EXISTS ai_group VARCHAR(64),
        ADD COLUMN IF NOT EXISTS ai_original_title TEXT`
    );

    const old = await current(db);

    if (old?.individual) return;

    const r = old || {
        id: id64(),
        seconds: 60,
        next: Date.now(),
        paused: false
    };

    await db.beginTransaction();

    try {
        const history = Number(env.HISTORY_COUNT || 0);

        requireThat(
            Number.isSafeInteger(history) && history >= 0,
            'Invalid HISTORY_COUNT'
        );

        console.log(
            await groupAlerts(db, r, {
                restart: !old,
                history
            })
        );

        await q(
            db,
            `UPDATE socipher_ai.ai_response_actions
             SET state='recommended'
             WHERE state='awaiting_decision'`
        );

        await save(db, {
            ...r,
            grouped: true
        });

        await db.commit();

    } catch (e) {
        await db.rollback();
        throw e;
    }
}

try {
    requireThat(
        webName === 'socipher_data' &&
        aiName === 'socipher_ai',
        'Use the new .env.example for this release.'
    );

    requireThat(
        (
            await one(
                db,
                "SELECT GET_LOCK(?,0) ok",
                ['worker_' + webName]
            )
        ).ok,
        'Stop SOCipher before setup.'
    );

    requireThat(
        process.argv[2] !== 'retire',
        'Retire is no longer supported.'
    );

    if (process.argv.includes('--enable-vt')) {
        const file = new URL('../.env', import.meta.url);

        const original = await readFile(file, 'utf8');

        requireThat(
            /^[a-f0-9]{64}$/i.test(
                env.VT_API_KEY?.trim() || ''
            ),
            'Set your VirusTotal API key in AI agent/.env first.'
        );

        const config = original
            .replace(
                /^\s*(?:export\s+)?ALLOW_VT_LOOKUPS\s*=.*$/gm,
                ''
            )
            .trimEnd() + '\nALLOW_VT_LOOKUPS=true\n';

        await writeFile(file, config, {
            mode: 0o600
        });

        env.ALLOW_VT_LOOKUPS = 'true';

        console.log(
            'VirusTotal enabled for public indicators. Requests start with the agent.'
        );
    }

    const before = await names(webName);

    const missing = tables.filter(
        t => !before.includes(t)
    );

    requireThat(
        !missing.length,
        'Import socipher_data first. Missing tables: ' +
        missing.join(', ')
    );

    await q(db, 'USE ' + webName);

    if ((await current(db))?.presentation !== 8) {
        await backup(webName);

        if ((await names(aiName)).includes('ai_incidents')) {
            await backup(aiName);
        }
    }

    await prepareAI();

    await ensure(webName);

    await q(db, 'ALTER TABLE siem_alerts ADD COLUMN IF NOT EXISTS detectedAt DATETIME(6) NULL');
    await schedule();

    await upgrade(db);
    await ensureArrivalClock(db);

    console.log(
        'Ready. Active databases:',
        webName,
        aiName
    );

} catch (e) {
    console.error(e.code || e.message);
    process.exitCode = 1;

} finally {
    await db.end();
}