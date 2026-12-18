const command=process.argv[2]||'state';
if(!['state','events','health'].includes(command)){console.error('Usage: node labctl.js state|events|health');process.exit(1);}
const response=await fetch('http://127.0.0.1:4100/'+command,{headers:{authorization:'Bearer '+process.env.SIMULATION_API_TOKEN},signal:AbortSignal.timeout(6000)});
console.log(JSON.stringify(await response.json(),null,2));
if(!response.ok)process.exitCode=1;
