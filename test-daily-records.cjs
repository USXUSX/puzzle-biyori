'use strict';
const assert=require('node:assert/strict'),fs=require('fs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const tabs=await(await fetch('http://127.0.0.1:18785/json/list')).json(),ws=new WebSocket(tabs[0].webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let id=0,pending=new Map(),errors=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const t=pending.get(m.id);if(t){pending.delete(m.id);m.error?t[1](Error(JSON.stringify(m.error))):t[0](m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const send=(method,params={})=>new Promise((r,j)=>{const k=++id;pending.set(k,[r,j]);ws.send(JSON.stringify({id:k,method,params}));});
 const ev=async expression=>{const v=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;};
 const click=async q=>ev('document.querySelector('+JSON.stringify(q)+').click()');
 const installMock=()=>ev('window.testPosts=[];window.testFailure=false;window.testAuth=false;window.realFetch=window.fetch;window.fetch=async (url,opts)=>{if(url===RECORD_RECEIVER){testPosts.push(JSON.parse(opts.body));if(testFailure)throw Error("offline");return {status:testAuth?401:200,ok:!testAuth,json:async()=>({ok:true})};}return realFetch(url,opts);};true');
 await send('Runtime.enable');await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:820,height:1180,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:18784/'});await wait(400);await ev('localStorage.clear()');await send('Page.reload');await wait(350);await installMock();
 assert.equal(await ev('document.querySelectorAll(".game-card").length'),7);assert.equal(await ev('document.querySelectorAll(".card-wait").length'),0);
 // No registered device: home doesn't solicit recording, settings allow registration without sending.
 await click('[data-a="home-settings"]');await click('[data-a="record-code-open"]');await ev('document.querySelector("#record-code").value="test-only"');await click('[data-a="record-code-submit"]');assert.equal(await ev('testPosts.length'),0);assert.equal(await ev('state.dailyRecordConsent'),true);await click('[data-a="record-close"]');
 // Existing registered monthly device: a one-time choice, not a silent frequency change.
 await ev('delete state.dailyRecordConsent;state.monthlyRecordConsent=true;render()');assert.equal(await ev('modal.step'),'record-daily');await click('[data-a="record-daily-yes"]');assert.equal(await ev('testPosts.length'),0);assert.equal(await ev('modal'),null);
 // First clear sends the updated record; further clears on that date do not.
 await ev('begin("sudoku",0);game.s.data=game.p.solution.slice();finishCheck()');await ev('dailySend?.then(()=>true)');assert.equal(await ev('testPosts.length'),1);assert.equal(await ev('testPosts[0].records.at(-1).result'),'cleared');assert.equal(await ev('state.dailyRecordLast'),await ev('S.day(Date.now())'));
 await ev('next();game.s.data=game.p.solution.slice();finishCheck()');await ev('dailySend?.then(()=>true)');assert.equal(await ev('testPosts.length'),1);await click('[data-a="home"]');assert.equal(await ev('testPosts.length'),1);
 // A failed request is retried on a subsequent clear, but successful sends are recorded by day.
 await ev('testFailure=true;sendDailyRecords(Date.now()+86400000)');assert.equal(await ev('testPosts.length'),2);assert.equal(await ev('state.dailyRecordLast'),await ev('S.day(Date.now())'));
 await ev('testFailure=false;sendDailyRecords(Date.now()+86400000)');assert.equal(await ev('testPosts.length'),3);await ev('sendDailyRecords(Date.now()+86400000)');assert.equal(await ev('testPosts.length'),3);
 await ev('sendDailyRecords(Date.now()+2*86400000)');assert.equal(await ev('testPosts.length'),4);
 await click('[data-a="home-settings"]');await click('[data-a="record-daily-no"]');await click('[data-a="record-close"]');await ev('sendDailyRecords(Date.now()+3*86400000)');assert.equal(await ev('testPosts.length'),4);
 // Badges: all open levels must be empty; locked levels don't suppress badge.
 await ev('state.gameStats.nankuro={clears:24};state.slots["nankuro:0"]={serial:catalog.nankuro.count(0),moves:[]};state.slots["nankuro:1"]={serial:catalog.nankuro.count(1),moves:[]};render()');assert.equal(await ev('unlocked("nankuro")'),2);assert.equal(await ev('!!document.querySelector(".game-card.cyan .card-wait")'),true);
 await ev('state.slots["nankuro:1"].serial--;render()');assert.equal(await ev('homeHasQuestions("nankuro")'),true);
 await ev('state.slots["skeleton:0"]={serial:catalog.skeleton.count(0)};render()');assert.equal(await ev('homeHasQuestions("skeleton")'),true);
 await ev('state.slots["wordsearch:0"]={serial:catalog.wordsearch.count(0)};render()');assert.equal(await ev('homeHasQuestions("skeleton")'),false);assert.equal(await ev('document.querySelectorAll(".game-card.wordplay .card-wait.with-new").length'),1);
 await ev('state.unlockSchedule.nono={level:10,at:0};largeState().challengeDone=10;state.nonoDone=Object.fromEntries(range(10).map(l=>[l,range(catalog.nono.count(l))]));for(let l=0;l<10;l++)state.slots["nono:"+l]={serial:catalog.nono.count(l)};render()');assert.equal(await ev('homeHasQuestions("nono")'),true);
 await ev('LargeWorks.forEach((w,j)=>w.puzzles.forEach((p,i)=>largeState().tiles[largeKey(j,i)]={finished:"solved"}));render()');assert.equal(await ev('homeHasQuestions("nono")'),false);
 await ev('state.unlockSchedule.cross={level:10,at:0};crossState().challengeDone=10;for(let l=0;l<10;l++)state.slots["cross:"+l]={serial:catalog.cross.count(l)};render()');assert.equal(await ev('homeHasQuestions("cross")'),true);
 await ev('crossThemes.forEach((_,t)=>crossQuestions(t).forEach((q,i)=>crossState().slots[crossSlotKey(t,i)]={finished:"solved"}));render()');assert.equal(await ev('homeHasQuestions("cross")'),false);
 // Visual check and no loss of existing New badge when both modes run out.
 const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/biyori-home-wait.png',Buffer.from(shot.data,'base64'));
 assert.equal(await ev('document.querySelectorAll(".card-new").length'),1);assert.equal(await ev('document.querySelectorAll(".card-wait").length'),3);
 // Settings can still enter the existing data reset confirmation.
 await click('[data-a="home-settings"]');await click('[data-a="data-reset"]');assert.equal(await ev('modal.step'),'data-reset-intro');await click('[data-a="data-reset-cancel"]');
 // Refresh is now strictly a refresh, and does not send from home or show a prompt.
 await ev('persist()');await click('#reload');await wait(450);assert.equal(await ev('view'),'home');assert.equal(await ev('modal'),null);assert.equal(await ev('state.dailyRecordConsent'),false);assert.equal(await ev('state.gameStats.nankuro.clears'),24);
 assert.deepEqual(errors,[]);console.log('PASS daily migration, no send on registration/reload, first clear, once per day, failure/retry, opt out, mode-aware and locked-level-aware badges and persistence');ws.close();
})().catch(e=>{console.error(e);process.exit(1);});
