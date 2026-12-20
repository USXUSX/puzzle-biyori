'use strict';
(function(){
  const KEY='puzzle-biyori/v1';
  const fresh=()=>({v:1, consent:false, levels:{}, slots:{}, days:{}, log:[]});
  const day=t=>{ const d=new Date(t); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  function localRepo(storage,onFail=()=>{}){
    return {
      read(){try{const raw=JSON.parse(storage.getItem(KEY)||'null');return raw?.v===1?raw:fresh();}catch{onFail();return fresh();}},
      write(value){try{storage.setItem(KEY,JSON.stringify(value));return true;}catch{onFail();return false;}}
    };
  }
  const MAX_GAP=60000;
  function activity(state,type,kind,t,extra){
    if(!state.consent)return;
    const d=day(t),counts=((state.days[d]??={})[kind]??={actions:0,start:0,clear:0,resume:0,pause:0,ms:0,last:0});
    if(type==='touch'){
      counts.actions++;counts.last=t;counts.ms+=(extra>=0&&extra<=MAX_GAP?extra:0);
    }else{
      if(type in counts)counts[type]++;
      state.log.unshift({type,kind,t,...(type==='impression'?{rating:extra}:type==='clear'?{ms:extra}: {})});
      state.log=state.log.slice(0,400);
    }
    prune(state,t);
  }
  function prune(state,t){
    const cutoff=new Date(t);cutoff.setDate(cutoff.getDate()-29);const first=day(+cutoff);
    if(!Object.keys(state.days).some(k=>k<first)&&!state.log.some(e=>day(e.t)<first))return false;
    for(const k of Object.keys(state.days))if(k<first)delete state.days[k];
    state.log=state.log.filter(e=>day(e.t)>=first);return true;
  }
  function revoke(state){state.consent=false;state.days={};state.log=[];for(const slot of Object.values(state.slots))slot.ms=0;}
  // Reclassify old nonogram slots by the same immutable artwork title.
  // Preserve other games, old clear counts, records, and a reversible archive.
  function migrateNono(state,mapping){
    if(state.nonoBankVersion===2)return false;
    state.nonoBankVersion=2;
    const oldSlots=Object.fromEntries(Object.entries(state.slots).filter(([k])=>k.startsWith('nono:'))),
      oldFeedback=Object.fromEntries(Object.entries(state.feedback||{}).filter(([k])=>k.startsWith('nono:')));
    if(Object.keys(oldSlots).length||Object.keys(oldFeedback).length){
      state.nonoLegacy=JSON.parse(JSON.stringify({slots:oldSlots,feedback:oldFeedback,level:state.levels.nono}));
      const selected=state.levels.nono,done=state.nonoDone={},pending=state.nonoPending={};
      for(const [k,slot] of Object.entries(oldSlots)){
        const l=Number(k.split(':')[1]),map=mapping[l]||[];
        delete state.slots[k];
        for(let i=0;i<Math.min(slot.serial,map.length);i++){const q=map[i];(done[q.level]??=[]).push(q.serial);}
        const q=map[slot.serial];if(!q)continue;
        const item={...slot,serial:q.serial};
        // Selected game comes first if multiple old levels now share a new level.
        (pending[q.level]??=[])[l===selected?'unshift':'push'](item);
        if(l===selected)state.levels.nono=Math.min(q.level,1+Math.floor((state.gameStats?.nono?.clears||0)/10));
      }
      for(const k of Object.keys(oldFeedback))delete state.feedback[k];
      for(const [k,value] of Object.entries(oldFeedback)){
        const [,l,i]=k.split(':'),q=mapping[l]?.[i];
        if(q)state.feedback['nono:'+q.level+':'+q.serial]=value;
      }
      for(const rec of state.playRecords||[])if(rec.kind==='nono'){
        const q=mapping[rec.difficulty-1]?.[rec.puzzleSerial];
        if(q){rec.originalDifficulty=rec.difficulty;rec.originalPuzzleSerial=rec.puzzleSerial;rec.difficulty=q.level+1;rec.puzzleSerial=q.serial;}
      }
    }
    return true;
  }
  const api={KEY,fresh,day,localRepo,activity,revoke,prune,MAX_GAP,migrateNono};
  if(typeof module!=='undefined')module.exports=api;else window.PuzzleStore=api;
})();
