import {bundledMitre} from '../knowledge/mitre.js';
import {loadEnvFile} from 'node:process';
import {isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';

export function loadLocalEnv() {
  try { loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}

export class InputError extends Error {}
export class ConfigError extends Error {}

const flag = (env, key) => {
  const value = env[key] ?? 'false';
  if (value !== 'true' && value !== 'false') throw new ConfigError(key + ' must be true or false');
  return value === 'true';
};

function required(env, key) {
  const value = env[key]?.trim();
  if (!value) throw new ConfigError('Set ' + key + ' in .env');
  return value;
}

export const MODEL = 'qwen3.5:2b';
export const loopIntervals = Object.freeze({deadlines:2000,queue:1500,reputation:16500,memory:8000,database:30000});

/** All configuration validation is performed by this class. */
export class AgentConfig {
  constructor(environment=process.env) { this.environment=environment; }
  tools() {
  const env=this.environment;
  const stix = env.MITRE_STIX_PATH || bundledMitre;
  if (stix && !isAbsolute(stix)) throw new ConfigError('MITRE_STIX_PATH must be absolute');
  const external = flag(env, 'ALLOW_VT_LOOKUPS');
  return { stix, external, vtKey: external ? required(env, 'VT_API_KEY') : '' };
}

  ollama() {
  const env=this.environment;
  const value = env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  if (!/^http:\/\/(?:localhost|127\.0\.0\.1|host\.docker\.internal)(?::\d{1,5})?\/?$/.test(value))
    throw new ConfigError('Choose localhost, 127.0.0.1 or host.docker.internal for Ollama');
  const model = env.OLLAMA_MODEL || MODEL;
  if (model !== MODEL) throw new ConfigError('This build requires ' + MODEL);
  const timeout = Number(env.OLLAMA_TIMEOUT_MS || 120000);
  const numCtx = Number(env.OLLAMA_NUM_CTX || 6144);
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 300000 ||
      !Number.isInteger(numCtx) || numCtx < 4096 || numCtx > 16384)
    throw new ConfigError('Invalid Ollama timeout or context size');
  return {baseUrl:new URL(value).origin, model, timeout, numCtx};
}

  live() {
  const env=this.environment;
  for (const name of ['LANGSMITH_TRACING', 'LANGCHAIN_TRACING_V2', 'LANGCHAIN_TRACING', 'LANGSMITH_TRACING_V2']) {
    if (env[name] && env[name] !== 'false') throw new ConfigError('Disable automatic tracing. Use SOCIPHER_TRACE instead.');
  }
  const scope = env.SOCIPHER_SCOPE || 'socipher';
  if (!/^[a-z0-9_-]{1,48}$/.test(scope)) throw new ConfigError('Invalid SOCIPHER_SCOPE');
  const pinecone = flag(env, 'PINECONE_ENABLED');
  const writeMemory = flag(env, 'PINECONE_WRITE_MEMORY');
  if (writeMemory && !pinecone) throw new ConfigError('Memory requires PINECONE_ENABLED=true');
  const host = pinecone ? required(env, 'PINECONE_INDEX_HOST').replace(/^https:\/\//i,'').replace(/\/$/,'') : '';
  if (pinecone && !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.pinecone\.io$/i.test(host)) {
    throw new ConfigError('Expected a Pinecone index hostname');
  }
  const trace = flag(env, 'SOCIPHER_TRACE');
  const fullDebug = flag(env, 'SOCIPHER_TRACE_FULL');
  if (trace && env.LANGSMITH_WORKSPACE_ID && !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(env.LANGSMITH_WORKSPACE_ID))
    throw new ConfigError('Use a workspace UUID or leave LANGSMITH_WORKSPACE_ID empty');
  return {
    scope, tools: this.tools(), ...this.ollama(),
    store: pinecone ? { host, scope, key: required(env, 'PINECONE_API_KEY'), writeMemory } : null,
    tracing: trace ? { key: required(env,'LANGSMITH_API_KEY'), project: env.LANGSMITH_PROJECT || 'socipher',
      workspace: env.LANGSMITH_WORKSPACE_ID, fullDebug } : null
  };
}

  get intervals() { return loopIntervals; }
}
export const toolConfig=env=>new AgentConfig(env).tools();
export const ollamaConfig=env=>new AgentConfig(env).ollama();
export const liveConfig=env=>new AgentConfig(env).live();
