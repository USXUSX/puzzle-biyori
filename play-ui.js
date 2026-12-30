'use strict';
const PlayUI=(()=>{
 const flag='puzzle-biyori/square-test',key='puzzle-biyori/trial-v2';
 let enabled=false,progress={};
 try{
  enabled=localStorage.getItem(flag)==='1';
  if(enabled)progress=JSON.parse(localStorage.getItem(key)||'{}')||{};
 }catch{}
 function save(){
  try{localStorage.setItem(key,JSON.stringify(progress))}catch{}
 }
 function score(kind){return Object.values(progress[kind]?.done||{}).reduce((a,b)=>a+b,0)}
 function complete(kind,id){
  const group=progress[kind]??={};
  const done=group.done??={};
  done[id]=(done[id]||0)+1;
  save()
 }
 function modes(labels,index,actions){
  return '<div class="large-mode"><div class="difficulty-caption">モード</div><div class="mode-segment">'+labels.map((label,i)=>
   '<button type="button" '+actions[i]+' class="'+(i===index?'active':'')+'" aria-pressed="'+(i===index)+'">'+label+'</button>').join('')+'</div></div>'
 }
 function mast(name,category,total,tabs,count,level,available){
  const levels=Array.from({length:count},(_,i)=>{
   const n=i+1;
   return '<button class="level-choice'+(level===n?' active':'')+(n>available?' exhausted':'')+'" data-level="'+n+'" data-do="lv'+n+'" aria-label="難易度'+n+'" aria-pressed="'+(level===n)+'">'+n+(n>available?'<span class="level-empty-mark">−</span>':'')+'</button>'
  }).join('')
  return heading(name,total,tabs,'<div class="level-choices" role="group" aria-label="難易度">'+levels+'</div>',level<=available?1:0)
 }
 function heading(name,total,tabs,choices,remaining){
  return '<section class="trial-head"><div class="trial-summary"><h1>'+name+'</h1><div class="achievement">クリア <b>'+total+'</b> 回　残り <span class="stock">'+remaining+'</span> 問</div></div>'+
   '<div class="trial-controls">'+(tabs||'<div></div>')+choices+'</div><span class="medal" role="status">クリア！</span></section>'
 }
 function explain(kind,mode,l){
  return l===1&&Object.entries(progress[kind]?.done||{}).reduce((n,[id,c])=>n+(id.startsWith(mode+':')?c:0),0)<10
 }
 // Recheck after foregrounding, when the first viewport size can still be transient.
 if(enabled){
  document.documentElement.classList.add('trial')
  let raf,later,settled;
  function measure(){
   if(document.hidden)return;
   const vv=window.visualViewport;
   const h=vv&&Math.abs(vv.scale-1)<.01?vv.height:innerHeight;
   if(h>0)document.body.style.height=Math.round(h)+'px';
  }
  function refresh(){
   cancelAnimationFrame(raf);raf=requestAnimationFrame(measure);
   clearTimeout(later);clearTimeout(settled);
   later=setTimeout(measure,180);settled=setTimeout(measure,750)
  }
  for(const event of ['pageshow','focus','resize','orientationchange'])window.addEventListener(event,refresh);
  window.visualViewport?.addEventListener('resize',refresh);
  document.addEventListener('visibilitychange',refresh);
  refresh()
 }
 return {enabled,flag,progress,save,score,complete,modes,mast,heading,explain}
})();
