import net from 'node:net';
import readline from 'node:readline';
import { check, address, validRef } from './state.js';

const header = value => String(value || '').replace(/[\r\n\x00-\x1f\x7f]/g, ' ').slice(0, 200);
export async function smtpExchange({ host = '127.0.0.1', port = 2525, token, sender, recipient = 'mailbox@lab.example.test', id, subject, body, probe = false }) {
  const from = address(sender).email;
  const to = address(recipient).email;
  const socket = net.createConnection({ host, port });
  socket.setTimeout(5000, () => socket.destroy(new Error('SMTP timeout')));
  // readline's async iterator is attached before the greeting arrives.
  const lines = readline.createInterface({ input: socket, crlfDelay: Infinity });
  const it = lines[Symbol.asyncIterator]();
  socket.on('error', () => lines.close());
  async function reply() {
    for (;;) {
      const row = await it.next();
      if (row.done) throw new Error('SMTP connection closed before reply');
      const match = /^(\d{3})([- ])(.*)$/.exec(row.value);
      if (match && match[2] === ' ') return { code: Number(match[1]), text: match[3] };
    }
  }
  async function command(line) {
    socket.write(line + '\r\n');
    return await reply();
  }
  try {
    let r = await reply();
    check(r.code === 220, 'SMTP service unavailable', 503);
    r = await command('EHLO socipher.lab');
    check(r.code === 250, 'SMTP EHLO failed', 503);
    const credentials = Buffer.from('\0lab\0' + token).toString('base64');
    r = await command('AUTH PLAIN ' + credentials);
    check(r.code === 235, 'SMTP lab authentication failed', 503);
    r = await command('MAIL FROM:<' + from + '>');
    if (r.code !== 250 || probe) {
      await command('QUIT').catch(() => {});
      return { stage: 'MAIL FROM', ...r };
    }
    r = await command('RCPT TO:<' + to + '>');
    if (r.code !== 250) return { stage: 'RCPT TO', ...r };
    r = await command('DATA');
    if (r.code !== 354) return { stage: 'DATA', ...r };
    const message = [
      'From: ' + from,
      'To: ' + to,
      'Subject: ' + header(subject),
      'Message-ID: <' + validRef(id).replace(/:/g, '.') + '@lab.example.test>',
      'X-SOCipher-Resource-ID: ' + validRef(id),
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      String(body || '').slice(0, 2000)
    ].join('\r\n').replace(/(^|\r\n)\./g, '$1..');
    r = await command(message + '\r\n.');
    await command('QUIT').catch(() => {});
    return { stage: 'DATA', ...r };
  } finally {
    lines.close();
    socket.destroy();
  }
}
