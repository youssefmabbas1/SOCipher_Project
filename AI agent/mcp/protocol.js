import {tools} from './tools.js';

export const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export const serverInfo = { name: 'socipher-intelligence', version: '1.0.0' };
export const failure = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

export function createSession(call) {
  let state = 'new';
  return async function dispatch(msg) {
    const { id, method, params = {} } = msg ?? {};
    if (msg?.jsonrpc !== '2.0' || typeof method !== 'string' ||
        (id !== undefined && typeof id !== 'string' && !Number.isSafeInteger(id))) {
      return failure(null, -32600, 'Invalid Request');
    }
    if (id === undefined) {
      if (method === 'notifications/initialized' && state === 'initializing') state = 'ready';
      return null;
    }
    const ok = result => ({ jsonrpc: '2.0', id, result });
    if (!params || typeof params !== 'object' || Array.isArray(params)) return failure(id, -32602, 'Invalid params');
    if (method === 'ping') return ok({});
    if (method === 'initialize') {
      if (state !== 'new' || typeof params.protocolVersion !== 'string') return failure(id, -32602, 'Invalid initialization');
      state = 'initializing';
      return ok({ protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
        capabilities: { tools: { listChanged: false } }, serverInfo });
    }
    if (state !== 'ready') return failure(id, -32002, 'Not initialized');
    if (method === 'tools/list') return ok({ tools });
    if (method !== 'tools/call') return failure(id, -32601, 'Method not found');
    if (!tools.some(t => t.name === params.name)) return failure(id, -32602, 'Unknown tool');
    try {
      const value = await call(params.name, params.arguments);
      return ok({ content: [{ type: 'text', text: JSON.stringify(value) }],
        isError: value.status !== 'ok' });
    } catch {
      return failure(id, -32602, 'Invalid tool arguments');
    }
  };
}

/** MCP session abstraction; one session per protocol connection. */
export class McpSession {
  constructor(call) { this.dispatch=createSession(call); }
  handle(message) { return this.dispatch(message); }
}
