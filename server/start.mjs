import {randomBytes} from 'node:crypto';
import {start} from './local.mjs';
const secret=randomBytes(18).toString('base64url');
const srv=await start({secret});
console.log('Open http://127.0.0.1:'+srv.address().port);
console.log('Local room creation passphrase (this run only):',secret);
console.log('This preview listens only on this computer. Press Ctrl+C to stop.');
