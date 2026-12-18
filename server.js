'use strict';
// Node owns the listening port. Only the PHP API can access MySQL.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFile, spawn} = require('node:child_process');
const {ClockRunner}=require('./app/Models/Clock/ClockRunner.cjs');
let clockRunner;
process.on('exit',()=>clockRunner?.stop());

const host = '127.0.0.1';
let port = Number(process.env.PORT || 3100);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Set PORT to a number from 1 to 65535.');
  process.exit(1);
}
let base;
const dashboardSubscribers = new Set();

function publishDashboardChange() {
  for (const stream of dashboardSubscribers) {
    if (stream.destroyed || stream.writableEnded || !stream.write('event: change\ndata: {}\n\n')) {
      stream.destroy(); // Reconnect and re-read instead of buffering a stalled subscriber.
      dashboardSubscribers.delete(stream);
    }
  }
}

async function dashboardEvents(req,res) {
  if(req.method!=='GET')return fail(res,405,'Use GET for dashboard events.');
  const auth=await fetch(base+'/api/auth/me',{
    headers:{cookie:req.headers.cookie||''},redirect:'error',signal:AbortSignal.timeout(10000)
  });
  if(!auth.ok || !(await auth.json()).authenticated)return fail(res,401,'Sign in required.');
  if(res.destroyed)return;
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store',
    'Connection':'keep-alive','X-Accel-Buffering':'no'});
  res.flushHeaders();
  dashboardSubscribers.add(res);
  // Open/reconnect always asks the browser to catch up from its authorized snapshot.
  res.write('retry: 1000\nevent: change\ndata: {}\n\n');
  const heartbeat=setInterval(()=>{
    if(!res.write(': keepalive\n\n'))res.destroy();
  },10000);
  // Reauthenticate on reconnect, so a deleted/revoked session cannot stay open indefinitely.
  const expiry=setTimeout(()=>res.end(),60000);
  res.on('close',()=>{
    clearInterval(heartbeat);clearTimeout(expiry);dashboardSubscribers.delete(res);
  });
}

if(process.send)process.on('message',message=>{
  if(message?.type==='dashboard-change')publishDashboardChange();
});

const windows = process.platform === 'win32';
const program = windows ? 'php-cgi.exe' : 'php-cgi';
const paths = [
  process.env.PHP_CGI_PATH,
  process.env.XAMPP_HOME && path.join(process.env.XAMPP_HOME, 'php', program),
  'C:/xampp/php/php-cgi.exe', 'D:/xampp/php/php-cgi.exe',
  ...[...'EFGHIJKLMNOPQRSTUVWXYZ'].map(drive => drive + ':/xampp/php/php-cgi.exe'),
  ...(process.env.PATH || '').split(path.delimiter).filter(Boolean).map(dir => path.join(dir, program))
];
const php = paths.find(p => p && fs.existsSync(p) && fs.statSync(p).isFile());
if (!php) {
  console.error('Cannot find XAMPP PHP. Set PHP_CGI_PATH to the full path of php-cgi.exe and start again.');
  process.exit(1);
}

const runtime = fs.mkdtempSync(path.join(os.tmpdir(), 'socipher-'));
// CGI can ignore -d options before reading a large JSON request body.
const iniDir = path.join(runtime, 'ini');
fs.mkdirSync(iniDir, {mode: 0o700});
fs.writeFileSync(path.join(iniDir, 'socipher.ini'), [
  'upload_tmp_dir="' + runtime.replaceAll('\\', '/') + '"',
  'post_max_size=32M', 'display_errors=0', 'log_errors=1', 'expose_php=0'
].join('\n'));
const iniPath = (process.env.PHP_INI_SCAN_DIR ?? '') + path.delimiter + iniDir;
const types = {
  '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg',
  '.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'
};
// Map only the shipped public files. Requests never become filesystem paths.
const files = new Map();
function addFiles(dir) {
  for (const part of fs.readdirSync(dir,{withFileTypes:true})) {
    const full = path.join(dir,part.name);
    if (part.isDirectory()) addFiles(full);
    else if (part.isFile()) {
      const type = types[path.extname(full).toLowerCase()];
      if (type) files.set('/'+path.relative(path.join(__dirname,'app'),full).split(path.sep).join('/'),{full,type});
    }
  }
}
addFiles(path.join(__dirname,'app','Views'));

function fail(res,status,error) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify({error}));
}
function handlePhp(req,res,uri,query,body) {
  const env = {...process.env,PHP_INI_SCAN_DIR:iniPath,SOCIPHER_SESSION_DIR:runtime,REDIRECT_STATUS:'200',GATEWAY_INTERFACE:'CGI/1.1',
    SERVER_PROTOCOL:'HTTP/1.1',REQUEST_METHOD:req.method,
    SERVER_NAME:'localhost',SERVER_PORT:String(port),REMOTE_ADDR:host,
    DOCUMENT_ROOT:path.join(__dirname,'app','Views'),SCRIPT_FILENAME:path.join(__dirname,'app','Views','index.php'),
    SCRIPT_NAME:'/index.php',QUERY_STRING:query,REQUEST_URI:uri,
    CONTENT_TYPE:req.headers['content-type'] || '',CONTENT_LENGTH:String(body.length),
    HTTP_COOKIE:req.headers.cookie || ''};
  const child = execFile(php,[],{env,cwd:__dirname,windowsHide:true,encoding:'buffer',
    timeout:60000,maxBuffer:64*1024*1024},(error,output,stderr)=>{
    if (stderr.length) console.error(stderr.toString('utf8').slice(0,1000));
    const end = output.indexOf('\r\n\r\n');
    if (error || end<0) {
      if (error) console.error('PHP runtime error:',error.code || error.signal);
      return fail(res,502,'PHP failed. Check XAMPP PHP, MySQL and app/Config/Database.php.');
    }
    const headers = output.subarray(0,end).toString('latin1').split('\r\n');
    let status = 200;
    const cookies = [];
    for (const line of headers) {
      const pos = line.indexOf(':');
      if (pos<1) continue;
      const key=line.slice(0,pos).toLowerCase(), value=line.slice(pos+1).trim();
      if (key==='status') status=parseInt(value,10);
      if (key==='set-cookie') cookies.push(value);
      if (['content-type','location','content-security-policy','x-content-type-options',
        'x-frame-options','referrer-policy','permissions-policy','cache-control'].includes(key))
        res.setHeader(key,value);
    }
    if (cookies.length) res.setHeader('Set-Cookie',cookies);
    res.writeHead(status);
    res.end(output.subarray(end+4));
    if(status>=200 && status<300 && ['POST','PUT'].includes(req.method))publishDashboardChange();
  });
  child.stdin.on('error',()=>{}); // execFile reports PHP startup failures.
  child.stdin.end(body);
}

const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('Cache-Control','no-store');
  const allowed = [host+':'+port,'localhost:'+port];
  if (!allowed.includes(req.headers.host)) return fail(res,403,'Use the local SOCipher URL.');
  if (req.headers.origin && !allowed.some(h=>'http://'+h===req.headers.origin))
    return fail(res,403,'Only the local application can send requests.');
  try {
    const url = new URL(req.url,base);
    const route = decodeURIComponent(url.pathname);
    if (route==='/api/dashboard-events')return await dashboardEvents(req,res);
    if (route==='/api.php' || route.startsWith('/api/')) {
      if (!['GET','POST','PUT'].includes(req.method)) return fail(res,405,'Unsupported method.');

      const parts=[];
      let size=0;
      for await (const chunk of req) {
        size+=chunk.length;
        if (size>32*1024*1024) return fail(res,413,'Request too large.');
        parts.push(chunk);
      }
      return handlePhp(req,res,url.pathname+url.search,url.searchParams.toString(),Buffer.concat(parts));
    }
    if (!['GET','HEAD'].includes(req.method)) return fail(res,405,'Unsupported method.');
    if (['/','/index.php','/SOCipher-PHP/','/SOCipher-Node/'].includes(route)) {
      res.writeHead(302,{Location:'/Views/Auth/login.php'});
      return res.end();
    }
    if (/^\/Views\/(Auth|SOC1|SOC2|Manager)\/[a-z-]+\.php$/.test(url.pathname)) {
      if (req.method!=='GET') return fail(res,405,'Use GET for a page.');
      return handlePhp(req,res,url.pathname+url.search,url.searchParams.toString(),Buffer.alloc(0));
    }
    if (route==='/favicon.ico') {res.writeHead(204);return res.end();}
    const file=files.get(route);
    if (!file) return fail(res,404,'Page not found.');
    const content=await fs.promises.readFile(file.full);
    res.writeHead(200,{'Content-Type':file.type,'Content-Length':content.length});
    res.end(content);
  } catch (error) {
    if (!res.headersSent) fail(res,400,'Unable to process request.');
  }
});
server.on('error',error=>{
  if (error.code==='EADDRINUSE' && !process.env.PORT && port<3110) {
    console.log('Port '+port+' is busy. Trying '+(port+1)+'.');
    server.listen(++port,host);
    return;
  }
  console.error(error.code==='EADDRINUSE' ? 'Port '+port+' is in use. Close the other server or change PORT.' : error.message);
  process.exitCode=1;
});
server.listen(port,host,async()=>{
  base='http://'+host+':'+port;
  console.log('\nSOCipher is running at '+base+'/');
  console.log('Keep this window open. Press Ctrl+C to stop.\n');
  try {
    const result = await fetch(base+'/api/health',{signal:AbortSignal.timeout(10000)});
    const data = await result.json();
    if (!result.ok || !data.ok) throw new Error('Database unavailable');
    clockRunner=new ClockRunner({...process.env,PHP_CGI_PATH:php,DB_NAME:data.database});
    await clockRunner.start(process.env.SOCIPHER_AGENT==='1'?process.env.SOCIPHER_CLOCK_RESUME==='1':true,publishDashboardChange);
    console.log('Connected to '+data.database);
    if (windows && process.argv.includes('--open')) {
      const open=spawn('rundll32.exe',['url.dll,FileProtocolHandler',base+'/'],{windowsHide:true,stdio:'ignore'});
      open.on('error',()=>console.log('Open '+base+'/ in your browser.'));
      open.unref();
    }
  } catch {
    console.error('Start MySQL in XAMPP and check app/Config/Database.php. Then open '+base+'/ or refresh the page.');
  }
});
