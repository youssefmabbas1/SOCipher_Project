import {createInterface} from 'node:readline';
import {McpToolsFactory} from './tools.js';
import {McpSession, failure} from './protocol.js';
import {loadLocalEnv, toolConfig} from '../config/config.js';

// Only protocol messages go to stdout. The agent starts an isolated child.
export class McpToolServer {
  async start() {
    if (!process.argv.includes('--isolated')) loadLocalEnv();
    const session=new McpSession(new McpToolsFactory(toolConfig(process.env)).create());
    const input=createInterface({input:process.stdin,crlfDelay:Infinity});
    for await (const line of input) {
      let reply;
      try {
        reply=line.length>32_768 ? failure(null,-32600,'Frame too large') : await session.handle(JSON.parse(line));
      } catch { reply=failure(null,-32700,'Parse error'); }
      if (reply) process.stdout.write(JSON.stringify(reply)+'\n');
    }
  }
}
try {
  await new McpToolServer().start();
} catch {
  console.error('MCP startup failed. Check provider configuration and local STIX bundle.');
  process.exitCode=1;
}
