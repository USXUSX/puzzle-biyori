'use strict';
const PlayUI=(()=>{
 const flag='puzzle-biyori/square-test';
 // Home uses compact counts. The game pages read the loaded banks directly.
 const homeStock={"square":[[35,45,55,65,30],[25,35,35,45],[15,25,35,45]],"link":[[35,45,55,65,20]],"nono":[[22,33,42,52,17]]};
 function stock(kind,m=0){
  if(kind==='kanji')return [5,5,5,5,5]
  if(typeof releaseBank!=='undefined'&&releaseBank[kind]?.[m])return releaseBank[kind][m].map(a=>a.length)
  return homeStock[kind]?.[m]||[]
 }
 let key='puzzle-biyori/expansion-v1';
 let enabled=false,progress={};
 try{
  enabled=localStorage.getItem(flag)==='1';
  if(enabled)key='puzzle-biyori/trial-v2';
  progress=JSON.parse(localStorage.getItem(key)||'{}')||{};
 }catch{}
 function save(){
  try{localStorage.setItem(key,JSON.stringify(progress))}catch{}
 }
 function reset(){
  for(const k of Object.keys(progress))delete progress[k]
  save()
 }
 function modeScore(kind,m){return Object.entries(progress[kind]?.done||{}).reduce((n,[id,c])=>n+(id.startsWith(m+':')?c:0),0)}
 function levelFor(kind,m){
  if(enabled)return 10
  const n=modeScore(kind,m)
  if(kind==='kanji')return 1+[3,7,12,17].filter(t=>n>=t).length
  let lv=1
  while(lv<10&&n>=lv*(lv+1)*5)lv++
  return lv
 }
 function serial(kind,m,l){return enabled?0:progress[kind]?.done?.[m+':'+l]||0}
 function remaining(kind,m,l){return Math.max(0,(stock(kind,m)[l-1]||0)-serial(kind,m,l))}
 function hasStock(kind,m){return stock(kind,m).some((_,i)=>i<levelFor(kind,m)&&remaining(kind,m,i+1)>0)}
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
 function mast(name,category,total,tabs,count,level,available,kind,mode){
  const levels=Array.from({length:count},(_,i)=>{
   const n=i+1;
   if(!enabled&&n>levelFor(kind,mode))return '<button class="level-choice locked" disabled aria-label="難易度'+n+' 未開放">'+n+'</button>'
   const empty=enabled?n>available:!remaining(kind,mode,n)
   return '<button class="level-choice'+(level===n?' active':'')+(empty?' exhausted':'')+'" data-level="'+n+'" data-do="lv'+n+'" aria-label="難易度'+n+'" aria-pressed="'+(level===n)+'">'+n+(empty?'<span class="level-empty-mark">−</span>':'')+'</button>'
  }).join('')
  return heading(name,total,tabs,'<div class="level-choices" role="group" aria-label="難易度">'+levels+'</div>',enabled?(level<=available?1:0):remaining(kind,mode,level))
 }
 function heading(name,total,tabs,choices,remaining){
  return '<section class="trial-head"><div class="trial-summary"><h1>'+name+'</h1><div class="achievement">クリア <b>'+total+'</b> 回　残り <span class="stock">'+remaining+'</span> 問</div></div>'+
   '<div class="trial-controls">'+(tabs||'<div></div>')+choices+'</div><span class="medal" role="status">クリア！</span></section>'
 }
 function explain(kind,mode,l){
  return l===1&&Object.entries(progress[kind]?.done||{}).reduce((n,[id,c])=>n+(id.startsWith(mode+':')?c:0),0)<10
 }
 // Recheck after foregrounding, when the first viewport size can still be transient.
 if(typeof document!=='undefined'){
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
 return {enabled,flag,stock,levelFor,serial,remaining,hasStock,reset,progress,save,score,complete,modes,mast,heading,explain}
})();
