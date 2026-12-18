import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
import {versions} from './protocol.js';
import {tools} from './tools.js';

/** Adapter: isolates the MCP transport behind a stable object interface. */
export class McpAdapter {
  #request;
  constructor(close,tools,request) {
    this.tools=tools;
    this.close=close;
    this.#request=request;
    // Own call() allows existing rate-limited adapters to delegate without
    // changing the client protocol or its published return shape.
    this.call=this.call.bind(this);
  }
  async call(name,args) {
    const result=await this.#request('tools/call',{name,arguments:args});
    const data=JSON.parse(result.content[0].text);
    if(typeof data?.status!=='string'||(result.isError&&data.status==='ok'))throw new Error('Malformed tool result');
    return data;
  }
}

export async function connectMcp(config = {}) {
  config.signal?.throwIfAborted();
  // Avoid inheriting provider and application secrets.
  const env = { ALLOW_VT_LOOKUPS: String(config.external === true), VT_API_KEY: config.vtKey || '',
    MITRE_STIX_PATH: config.stix || '' };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  const entry = fileURLToPath(new URL('./server.js', import.meta.url));
  const child = spawn(process.execPath, [entry, '--isolated'], { env, windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'] });
  const output = createInterface({ input: child.stdout, crlfDelay: Infinity });
  let serial = 0;
  const pending = new Map();
  let stopped = false;
  function close() {
    if (stopped) return;
    stopped = true;
    config.signal?.removeEventListener('abort',close);
    for (const p of pending.values()) p.reject(new Error('MCP connection closed'));
    pending.clear();
    output.close();
    child.stdin.destroy();
    if (child.exitCode === null) child.kill();
  }
  config.signal?.addEventListener('abort',close,{once:true});
  child.on('exit', close);
  child.on('error', close);
  child.stdin.on('error', close);
  output.on('line', line => {
    try {
      const msg = JSON.parse(line);
      const callback = pending.get(msg.id);
      if (!callback) return;
      pending.delete(msg.id);
      if (msg.error || msg.jsonrpc !== '2.0') callback.reject(new Error('MCP request rejected'));
      else callback.resolve(msg.result);
    } catch { close(); }
  });
  const send = packet => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...packet }) + '\n');
  async function request(method, params = {}) {
    if (stopped) throw new Error('MCP unavailable');
    const id = ++serial;
    const timer = setTimeout(close, 12_000);
    try {
      return await new Promise((resolve,reject) => {
        pending.set(id, { resolve, reject });
        send({ method, id, params });
      });
    } finally { clearTimeout(timer); pending.delete(id); }
  }
  try {
    const ready = await request('initialize', { protocolVersion: versions[0], capabilities: {},
      clientInfo: { name: 'socipher-agent', version: '1.0.0' } });
    if (!versions.includes(ready.protocolVersion) || !ready.capabilities?.tools) throw new Error('MCP negotiation failed');
    send({ method: 'notifications/initialized' });
    const discovered = (await request('tools/list')).tools;
    if (!tools.every(t => discovered.some(x => x.name === t.name))) throw new Error('Required MCP tools missing');
    return new McpAdapter(close,discovered,request);
  } catch (e) { close(); throw e; }
}
