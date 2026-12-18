import {loadLocalEnv} from '../../AI agent/config/config.js';
import {ClockRunner} from '../Models/Clock/ClockRunner.cjs';
loadLocalEnv();
try {
  const [op='status',value,...extra]=process.argv.slice(2);
  if(extra.length||!['status','pause','resume','interval'].includes(op))throw new Error('Use status, pause, resume or interval 30|60');
  console.log(await new ClockRunner().command(op,value));
} catch(e){console.error(e.stderr||e.message);process.exitCode=1;}
