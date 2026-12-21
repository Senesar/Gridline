const fs=require('fs'),[w]=require('../src/catalog.json')[0];
const code=['engine','scene','coverage'].map(n=>fs.readFileSync('src/'+n+'.js','utf8')).join('\n');
const item={p:[0,0,0],a:0,r:0,burst:true};
const run=new Function('item','w',code+`
 let height=0;
 function elevation([x]){return x>=145&&x<=155?height:0}
 const limits=coverLimits(item,w);
 const cell=(d,charges)=>coverCell([d,0],item,w,{speed:0,from:0},charges);
 const assert=(expr)=>{if(!expr)throw Error('Coverage test failed at '+height)};
 const first=limits.slice(0,1);
 assert(cell(300,limits)===0);
 height=180;
 assert(cell(300,first)===2);
 assert(cell(300,[{...first[0],min:301}])===0);
 item.burst=false;assert(cell(300,first)===0);
 item.burst=true; height=200;
 assert(cell(300,first)===1&&cell(300,limits)===0);
 height=2000;
 assert(cell(300,limits)===1);
 assert(cell(10000,limits)===0);
 assert(item.r===0);
 console.log('Gridline 23 terrain checks passed');
`);
run(item,w)
const both=require('../src/catalog.json')[0].find(v=>v.arc==='Both');
new Function('w','item','assert',code+`
 const limits=coverLimits(item,w),first=limits.slice(0,1);
 let ridge=0;
 function elevation([x]){return x>=480&&x<=520?ridge:0}
 const cell=(d,charges)=>coverCell([d,0],item,w,{speed:0,from:0},charges);
 const d=3800;
 assert.equal(cell(d,first),0);
 const hits=solve(w,w.ammo[0],first[0].ring,d,0,0);
 assert.equal(hits.length,2);
 const checks=()=>hits.map(h=>({...h,check:inspectTrack(solve(w,w.ammo[0],first[0].ring,d,0,0,{...h,path:[]}),h.time,d,x=>elevation([x]))}));
 assert.equal(arcChoice(checks(),d,false,true).arc,'Low');
 ridge=450;
 assert.equal(cell(d,first),3);
 assert.equal(cell(d,limits),3);
 assert.equal(arcChoice(checks(),d,false,true).arc,'High');
 assert.equal(arcChoice(checks().slice(1),d,false,true).shade,4);
 const ab=checks().map(h=>({...h,raised:true,check:{...h.check,block:null,burst:h.arc==='Low'?100:null}}));
 assert.equal(arcChoice(ab,d,true,true).shade,5);
 ridge=1500;assert.equal(cell(d,first),1);
 assert.equal(cell(4300,first),0);
 console.log('Long-range dual-arc checks passed')
`)(both,{...item,burst:false},require('assert'));
