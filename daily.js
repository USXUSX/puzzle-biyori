'use strict';
const RECORD_RECEIVER='https://puzzle-biyori-records.usxusx.chatgpt.site/api/records';
const RECORD_DEVICE_KEY='puzzle-biyori/record-device',RECORD_CODE_KEY='puzzle-biyori/record-code';
let dailySend=null;
function recordCode(){try{return storage?.getItem(RECORD_CODE_KEY)||'';}catch{return '';}}
async function postPlayRecords(code,records){
 let deviceId=storage.getItem(RECORD_DEVICE_KEY);
 if(!deviceId){deviceId=crypto.randomUUID();storage.setItem(RECORD_DEVICE_KEY,deviceId);}
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 let response;
 try{
  response=await fetch(RECORD_RECEIVER,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':'Bearer '+code},body:JSON.stringify({deviceId,records:records.playRecords.map(({difficultyRating,...record})=>record)}),signal:controller.signal});
  if(response.status===401){if(recordCode()===code)storage.removeItem(RECORD_CODE_KEY);throw Error('code');}
  if(!response.ok||!(await response.json()).ok)throw Error('send');
 }finally{clearTimeout(timeout);}
}
async function sendDailyRecords(t=Date.now(),records=state,write=persist){
 if(PlayUI.enabled)return;
 const day=PuzzleStore.day(t),code=recordCode();
 if(records.dailyRecordConsent!==true||records.dailyRecordLast===day||!code||!records.playRecords.length||dailySend)return;
 dailySend=(async()=>{
  try{
   await postPlayRecords(code,records);
   if(records.dailyRecordConsent===true&&recordCode()===code){records.dailyRecordLast=day;write();}
  }catch(e){
   if(e.message==='code'){records.dailyRecordAuthFailed=true;write();}
   // No interruption. A failed network request can be retried on a subsequent clear.
  }
 })();
 try{await dailySend;}finally{dailySend=null;}
}
