import {start} from './local.mjs';
const srv=await start();
console.log('Open http://127.0.0.1:'+srv.address().port);
console.log('This preview listens only on this computer. Press Ctrl+C to stop.');
