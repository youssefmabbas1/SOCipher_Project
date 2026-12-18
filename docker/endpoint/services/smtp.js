import net from 'node:net';
import { address, audit, constantEqual } from './state.js';
import { blockedDomain, deliverMessage } from './email.js';

export function startSMTP({ port, token, host = '0.0.0.0' }) {
  const server = net.createServer(socket => {
    let buffer = '', authorized = false, from = '', to = '', inData = false, data = [], bytes = 0;
    socket.setEncoding('utf8');
    socket.setTimeout(15000, () => socket.destroy());
    socket.on('error', () => {});
    const reply = (code, text) => socket.write(String(code) + ' ' + text + '\r\n');
    const reset = () => {from='';to='';inData=false;data=[];bytes=0;};
    reply(220, 'SOCipher isolated lab SMTP');
    function handle(line) {
      if (inData) {
        if (line === '.') {
          try { deliverMessage(from, to, data); reply(250, 'Lab message delivered'); }
          catch (error) { reply(error.status === 552 ? 552 : 550, 'Lab delivery rejected'); }
          reset();
          return;
        }
        const value = line.startsWith('..') ? line.slice(1) : line;
        bytes += Buffer.byteLength(value) + 2;
        if (bytes > 65536) {reply(552, 'Message too large');socket.end();return;}
        data.push(value);
        return;
      }
      if (/^(EHLO|HELO) /i.test(line)) {
        socket.write('250-SOCipher lab\r\n250-AUTH PLAIN\r\n250 SIZE 65536\r\n');return;
      }
      if (/^QUIT$/i.test(line)) {reply(221,'Goodbye');socket.end();return;}
      if (/^NOOP$/i.test(line)) {reply(250,'OK');return;}
      if (/^RSET$/i.test(line)) {reset();reply(250,'OK');return;}
      const auth = /^AUTH PLAIN ([A-Za-z0-9+/=]+)$/i.exec(line);
      if (auth) {
        const parts = Buffer.from(auth[1], 'base64').toString('utf8').split('\0');
        authorized = parts.length === 3 && parts[1] === 'lab' && constantEqual(parts[2],token);
        reply(authorized ? 235 : 535, authorized ? 'Authenticated' : 'Lab authentication rejected');
        return;
      }
      if (!authorized) {reply(530,'Lab authentication required');return;}
      const sender = /^MAIL FROM:\s*<([^>]+)>$/i.exec(line);
      if (sender) {
        reset();
        try {
          const value = address(sender[1]);
          if (blockedDomain(value.domain)) {
            audit('smtp.sender_rejected', value.email, { code: 550, reason: 'Blocked domain' });
            reply(550,'Sender domain blocked by SOCipher');return;
          }
          from=value.email;
          audit('smtp.sender_accepted', from, {code:250});
          reply(250,'Sender accepted');
        } catch { reply(501,'Invalid sender'); }
        return;
      }
      const recipient = /^RCPT TO:\s*<([^>]+)>$/i.exec(line);
      if (recipient) {
        if (!from) {reply(503,'MAIL FROM required');return;}
        try {
          const value = address(recipient[1]);
          if (value.domain !== 'lab.example.test') {reply(550,'External delivery disabled');return;}
          if (to) {reply(452,'Only one lab recipient per message');return;}
          to=value.email;reply(250,'Lab recipient accepted');
        } catch {reply(501,'Invalid recipient');}
        return;
      }
      if (/^DATA$/i.test(line)) {
        if (!from || !to) {reply(503,'MAIL FROM and RCPT TO required');return;}
        data=[];bytes=0;inData=true;reply(354,'End with <CRLF>.<CRLF>');return;
      }
      reply(502,'Command not supported');
    }
    socket.on('data',chunk=>{
      buffer += chunk;
      if(Buffer.byteLength(buffer)>70000){reply(552,'Too much data');socket.destroy();return;}
      let index;
      while ((index=buffer.indexOf('\n'))>=0) {
        const line=buffer.slice(0,index).replace(/\r$/,'');
        buffer=buffer.slice(index+1);
        if (Buffer.byteLength(line)>8192) {reply(500,'Line too long');socket.destroy();return;}
        try {handle(line);} catch {reply(451,'Lab service error');reset();}
        if(socket.destroyed)return;
      }
    });
  });
  server.maxConnections=30;
  return new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port,host,()=>resolve(server));
  });
}
