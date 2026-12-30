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
  return '<section class="game-mast nono-extended play-mast"><div class="mast-identity"><div class="game-heading"><div class="game-name"><span class="game-category">'+category+'</span><h1>'+name+'</h1></div><div class="achievement"><strong>クリア <b>'+total+'</b> 回</strong><span>全難易度 開放済み</span></div></div></div>'+tabs+
   '<div class="levels-panel'+(count>5?' two-level-rows':'')+'"><div class="difficulty-caption">難易度</div><div class="level-choices">'+levels+'</div></div></section>'
 }
 // Recheck after foregrounding, when the first viewport size can still be transient.
 if(enabled){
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
 return {enabled,flag,progress,save,score,complete,modes,mast}
})();
