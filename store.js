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
  const api={KEY,fresh,day,localRepo,activity,revoke,prune,MAX_GAP};
  if(typeof module!=='undefined')module.exports=api;else window.PuzzleStore=api;
})();
