'use strict';
const assert=require('node:assert/strict'),fs=require('fs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const info=await(await fetch('http://127.0.0.1:18765/json/list')).json(),ws=new WebSocket(info[0].webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let id=0,pending=new Map(),errors=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const cb=pending.get(m.id);if(cb){pending.delete(m.id);m.error?cb[1](Error(JSON.stringify(m.error))):cb[0](m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);};
 const send=(method,params={})=>new Promise((r,j)=>{const k=++id;pending.set(k,[r,j]);ws.send(JSON.stringify({id:k,method,params}));});
 const ev=async expression=>{const v=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;};
 const click=async expr=>ev('document.querySelector('+JSON.stringify(expr)+').click()');
 const shot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(require('node:path').join(require('node:os').tmpdir(),'biyori-wordplay-'+name+'.png'),Buffer.from(r.data,'base64'));};
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:820,height:1180,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:18764/'});await delay(500);await ev('localStorage.clear()');await send('Page.reload');await delay(350);
 assert.equal(await ev('document.querySelectorAll(".game-card").length'),6);assert.equal(await ev('document.querySelectorAll(".card-new").length'),1);assert.equal(await ev('document.querySelector(".card-new").closest(".game-card").dataset.a'),'open:skeleton');
 await shot('test-home');
 await click('[data-a="open:skeleton"]');assert.equal(await ev('game.k'),'skeleton');assert.equal(await ev('unlocked(game.k)'),1);assert.equal(await ev('document.querySelectorAll(".level-choice").length'),5);await shot('test-skeleton');
 // input by tapping board and word list, undo/redo, erase, pause and resume
 const first=await ev('game.p.words[0].answer');await click('[data-a="wp-set:'+first+'"]');assert.equal(await ev('values()[0]'),first);await click('[data-a="undo"]');assert.equal(await ev('values()[0]'),0);await click('[data-a="redo"]');assert.equal(await ev('values()[0]'),first);
 await click('[data-a="wp-erase"]');assert.equal(await ev('values()[0]'),0);
 await click('[data-a="hint"]');assert.equal(await ev('values()[0]'),first);assert.equal(await ev('game.s.hintsUsed'),1);
 await click('[data-a="wp-mode:wordsearch"]');assert.equal(await ev('game.k'),'wordsearch');assert.equal(await ev('game.l'),0);assert.equal(await ev('document.querySelectorAll(".discovered").length'),0);await shot('test-search');
 // Actual pointer drag, including skipped intermediate events.
 const coords=await ev('(()=>{const b=document.querySelector(".wordplay-grid.search").getBoundingClientRect(),n=game.p.n,w=game.p.words[0].cells;return [w[0],w.at(-1)].map(i=>({x:b.left+(i%n+.5)*b.width/n,y:b.top+(Math.floor(i/n)+.5)*b.height/n}));})()');
 await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...coords[0]});
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,...coords[1]});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...coords[1]});assert.equal(await ev('values()[0]'),1);
 await click('[data-a="hint"]');assert.equal(await ev('game.s.hintsUsed'),0);assert.equal(await ev('!!document.querySelector(".wp-hint-card")'),true);await shot('test-search-hint');await click('button[data-a="wp-hint-close"]');await click('[data-a="hint"]');assert.equal(await ev('game.s.hintsUsed'),1);assert.equal(await ev('values().filter(Boolean).length'),2);
 await click('[data-a="undo"]');assert.equal(await ev('values().filter(Boolean).length'),1);await click('[data-a="redo"]');assert.equal(await ev('values().filter(Boolean).length'),2);
 // A finger drag in the touch emulation path on a different target.
 const touch=await ev('(()=>{const b=document.querySelector(".wordplay-grid.search").getBoundingClientRect(),n=game.p.n,j=values().findIndex(x=>!x),w=game.p.words[j].cells;return [w[0],w.at(-1)].map(i=>({x:b.left+(i%n+.5)*b.width/n,y:b.top+(Math.floor(i/n)+.5)*b.height/n}));})()');
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch[0]]});
 await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[touch[1]]});
 await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await ev('values().filter(Boolean).length'),3);
 await send('Emulation.setTouchEmulationEnabled',{enabled:false});await click('[data-a="undo"]');assert.equal(await ev('values().filter(Boolean).length'),2);
 await click('[data-a="wp-mode:skeleton"]');assert.equal(await ev('values()[0]'),first);assert.equal(await ev('game.s.hintsUsed'),1);
 // Solve using real slot-selection and word input, preserving shared progress.
 for(let i=1;i<await ev('game.p.words.length');i++){await ev('game.word='+i+';game.selected=game.p.words['+i+'].cells[0];render()');const w=await ev('game.p.words['+i+'].answer');await click('[data-a="wp-set:'+w+'"]');}
 assert.equal(await ev('game.s.finished'),'solved');assert.equal(await ev('clears("skeleton")'),1);assert.equal(await ev('clears("wordsearch")'),1);assert.equal(await ev('state.playRecords.find(x=>x.kind==="skeleton").result'),'cleared');
 await click('[data-a="next"]');assert.equal(await ev('game.s.serial'),1);assert.equal(await ev('game.s.hintsUsed'),0);
 await click('[data-a="wp-mode:wordsearch"]');assert.equal(await ev('values().filter(Boolean).length'),2);assert.equal(await ev('game.s.hintsUsed'),1);
 // Both modes share unlock and selected difficulty; simulate historical counts to exercise threshold.
 await ev('state.gameStats.skeleton.clears=9;state.gameStats.wordsearch={clears:1};persist();render()');assert.equal(await ev('unlocked("wordsearch")'),2);await click('[data-a="level:1"]');assert.equal(await ev('game.l'),1);await click('[data-a="wp-mode:skeleton"]');assert.equal(await ev('game.l'),1);
 // Max board and narrow display (Duo) dimensions. The six-card layout remains unchanged.
 await ev('state.gameStats.skeleton.clears=100;persist();begin("skeleton",4)');await shot('test-skeleton-level5');
 await send('Emulation.setDeviceMetricsOverride',{width:590,height:820,deviceScaleFactor:1,mobile:false});await delay(100);await shot('test-skeleton-duo');
 await click('[data-a="wp-mode:wordsearch"]');await shot('test-search-duo');
 const bounds=await ev('(()=>{let q=document.querySelector(".wordplay-grid").getBoundingClientRect(),f=document.querySelector("#game-footer").getBoundingClientRect(),m=document.querySelector(".wordplay-mast").getBoundingClientRect();return {width:q.width,left:q.left,right:q.right,bottom:q.bottom,footer:f.top,mastRight:m.right,viewport:innerWidth}})()');assert(bounds.width>250&&bounds.left>=0&&bounds.right<=bounds.viewport&&bounds.bottom<=bounds.footer);
 // Verify data survives refresh and other games still open.
 await click('[data-a="home"]');await send('Page.reload');await delay(350);assert.equal(await ev('state.gameStats.skeleton.clears'),100);assert.equal(await ev('state.slots["wordsearch:0"].data.filter(Boolean).length'),2);
 for(const k of ['sudoku','nono','cross','link','nankuro']){await click('[data-a="open:'+k+'"]');assert.equal(await ev('game.k'),k);await click('[data-a="home"]');}
 assert.deepEqual(errors,[]);console.log('All browser checks passed',bounds);ws.close();
})().catch(e=>{console.error(e);process.exit(1);});
