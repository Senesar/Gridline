import catalog from '../src/catalog.json' with {type:'json'};
import {randomUUID} from 'node:crypto';
const [[w],[m]]=catalog;
export const pass='session-test-only';
export const state={map:m[0],guns:[[randomUUID(),[1,[1,2,null],'Unit','',w.key,0,w.ammo[0].name,0,w.ammo[0].rings[0][0],0,0]]],points:[[randomUUID(),[1,[10,10,null],'First','','target']]],wind:[0,0]};
