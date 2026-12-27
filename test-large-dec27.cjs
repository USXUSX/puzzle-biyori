'use strict';
const assert=require('node:assert/strict'),fs=require('fs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const tabs=await(await fetch('http://127.0.0.1:18775/json/list')).json(),ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0,pending=new Map(),errors=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const t=pending.get(m.id);if(t){pending.delete(m.id);m.error?t[1](Error(JSON.stringify(m.error))):t[0](m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const send=(method,params={})=>new Promise((r,j)=>{const k=++id;pending.set(k,[r,j]);ws.send(JSON.stringify({id:k,method,params}));});
 const ev=async expression=>{const v=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;};
 const click=async q=>ev('document.querySelector('+JSON.stringify(q)+').click()');
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:820,height:1180,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:18774/'});await wait(450);
 await ev('localStorage.clear()');await send('Page.reload');await wait(400);
 assert.equal(await ev('document.querySelectorAll(".game-card").length'),6);
 // Existing nankuro slots with exhausted former serials open additional questions without reset.
 await ev('state.gameStats.nankuro={clears:24};state.slots["nankuro:0"]={serial:14,data:null,moves:[],ms:0};state.slots["nankuro:1"]={serial:10,data:null,moves:[],ms:0};begin("nankuro",0)');
 assert.equal(await ev('remainingCount("nankuro",0)'),4);assert.equal(await ev('game.p.n'),5);assert.equal(await ev('unlocked("nankuro")'),2);
 await click('[data-a="level:1"]');assert.equal(await ev('remainingCount("nankuro",1)'),4);assert.equal(await ev('game.p.n'),6);
 await ev('state.gameStats.nankuro.clears=29;game.s.data=game.p.solution.map((c,i)=>game.p.number[i]?c:0);finishCheck()');
 assert.equal(await ev('unlocked("nankuro")'),3);
 // Use local fixtures only; no actual user records are accessed or submitted.
 await ev('state.unlockSchedule.nono={level:10,at:0};largeState().challengeDone=10;beginLarge(5,5)');
 assert.equal(await ev('game.s.artRevision'),2);assert.equal(await ev('game.p.revision'),2);
 const f=await ev('game.largeFixed.findIndex(Boolean)'),nf=await ev('game.p.solution.findIndex((v,i)=>v&&!game.largeFixed[i])');
 assert(f>=0&&nf>=0);assert.equal(await ev('values()['+f+']'),1);assert.equal(await ev('document.querySelectorAll(".nono-prefilled").length'),await ev('game.largeFixed.filter(Boolean).length'));
 // Fixed cells cannot be toggled with click or drag. They are present from first display but not a move or hint.
 assert.equal(await ev('game.s.data'),null);await click('[data-a="cell:'+f+'"]');assert.equal(await ev('values()['+f+']'),1);assert.equal(await ev('game.s.moves.length'),0);
 await ev('updateCell('+nf+',1)');assert.equal(await ev('values()['+nf+']'),1);await click('[data-a="undo"]');assert.equal(await ev('values()['+nf+']'),0);assert.equal(await ev('values()['+f+']'),1);await click('[data-a="redo"]');assert.equal(await ev('values()['+nf+']'),1);await ev('restart()');assert.equal(await ev('values()['+nf+']'),0);assert.equal(await ev('values()['+f+']'),1);
 // Real pointer input on a fixed cell and another movable cell.
 const coords=await ev('(['+f+','+nf+'].map(i=>{const r=document.querySelectorAll(".nono-cell")[i].getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};}))');
 for(const pos of coords){await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...pos});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...pos});}
 assert.equal(await ev('values()['+f+']'),1);assert.equal(await ev('values()['+nf+']'),1);
 // Existing, already touched tiles use the unmodified legacy puzzle and survive refresh.
 await ev('largeState().tiles["6:4"]={serial:10604,data:Array(400).fill(0),moves:[],redos:[],notes:[],ms:123,hintsUsed:1,playKey:"legacy:fixture",finished:null};beginLarge(6,4)');
 assert.equal(await ev('game.s.artRevision'),1);assert.equal(await ev('game.p.solution.join("")===LargeWorks[6].puzzles[4].legacy.solution.join("")'),true);assert.equal(await ev('game.s.hintsUsed'),1);
 await ev('persist()');await send('Page.reload');await wait(400);await ev('beginLarge(6,4)');assert.equal(await ev('game.s.artRevision'),1);
 // New tiles render the revised image and complete normally.
 await ev('beginLarge(7,6)');assert.equal(await ev('game.s.artRevision'),2);await ev('game.s.data=game.p.solution.slice();finishCheck()');assert.equal(await ev('game.s.finished'),'solved');assert.equal(await ev('game.showResult'),true);await click('[data-a="next"]');assert.equal(await ev('game.tile'),null);
 // Regular nonograms unchanged.
 await ev('begin("nono",0)');assert.equal(await ev('document.querySelectorAll(".nono-prefilled").length'),0);
 assert.deepEqual(errors,[]);console.log('PASS nankuro appended levels, unlock, large prefill, click, actual pointer, undo/redo/reset, legacy, completion, normal nonogram and persistence');ws.close();
})().catch(e=>{console.error(e);process.exit(1);});
