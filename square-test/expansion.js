'use strict';
let storage
try{storage=localStorage}catch{}
const Expansion=(()=>{
 const trial=PlayUI.enabled,repo=PuzzleStore.localRepo(storage)
 const main=()=>repo.read()
 function normalLevel(k){
  if(trial)return 10
  const s=main(),n=s.gameStats?.[k]?.clears||0
  let {level,at}=s.unlockSchedule?.[k]||{level:k==='link'?1:s.unlockBase||1,at:0}
  while(level<10&&n>=at+level*10){at+=level*10;level++}
  return level
 }
 const large=()=>trial||normalLevel('nono')===10&&main().largeNono?.challengeDone>=10
 const allowed=(k,m=0)=>trial||(k==='kanji'?m===0||PlayUI.levelFor(k,0)>=m+2:k==='square'?m===0||PlayUI.levelFor(k,0)>=m+3:
  ['link','nono'].includes(k)&&normalLevel(k)>=5)
 const next=(k,m,l)=>[l,...PlayUI.stock(k,m).map((_,i)=>i+1)].find(n=>n<=PlayUI.levelFor(k,m)&&PlayUI.remaining(k,m,n))||l
 const problem=(k,m,l)=>(k==='kanji'?kanjiBank:releaseBank[k])[m][l-1]?.[PlayUI.serial(k,m,l)]
 function refreshLocks(k,m){
  if(trial)return ''
  const cap=PlayUI.levelFor(k,m)
  let message=''
  document.querySelectorAll('.level-choices button').forEach((b,i)=>{
   if(!b.disabled||i>=cap)return
   b.disabled=false;b.classList.remove('locked')
   b.dataset.do='lv'+(i+1);b.dataset.level=i+1
   b.setAttribute('aria-label','難易度'+(i+1))
   if(PlayUI.stock(k,m)[i])message='難易度 '+(i+1)+' 開放！'
   else b.classList.add('exhausted')
  })
  if(k==='square'||k==='kanji')document.querySelectorAll('.mode-segment button').forEach((b,i)=>{
   if(!b.disabled||!allowed(k,i))return
   b.disabled=false;b.dataset.mode=i;b.removeAttribute('title')
   message=b.textContent+' 開放！'
  })
  return message
 }
 function waiting(stage,footer,home){
  stage.innerHTML='<h2>この難易度の問題は作成中です</h2>'
  footer.innerHTML='<button class="bar-home" aria-label="ホーム">'+svg('home',32)+'</button>'
  footer.firstElementChild.onclick=home
 }
 // Use a separate record kind so these clears never contribute to normal levels.
 let current,last
 function begin(k,m,l){
  if(trial)return
  const id=m+':'+l,group=PlayUI.progress[k],plays=group.plays??={}
  const kind=k==='kanji'?'kanji':k==='square'?k:k==='link'?'link_trick':'nono_color'
  current={kind,mode:k==='kanji'?['fill','build','chain'][m]:k==='square'?['normal','shape','perimeter'][m]:k==='link'?'trick':'color',l,serial:m*10000+PlayUI.serial(k,m,l),plays,id}
  last=0
 }
 function record(result,hintsUsed){
  if(trial||!current)return
  const {kind,mode,l,serial,plays,id}=current,now=Date.now()
  if(!plays[id]&&['paused','restarted'].includes(result))return
  const s=main(),list=s.playRecords??=[]
  let row=list.find(x=>x.id===plays[id])
  if(!row){
   plays[id]=kind+':'+(l-1)+':'+serial+':'+now
   row={id:plays[id],kind,mode,difficulty:l,puzzleSerial:serial,startedAt:now,elapsedMs:0}
   list.push(row)
  }
  if(now-last<=60000)row.elapsedMs+=Math.max(0,now-last)
  last=result==='paused'?0:now
  Object.assign(row,{updatedAt:now,result,hintsUsed})
  if(result==='cleared'||result==='restarted'){
   row.finishedAt=now;delete plays[id];current=null
  }
  if(list.length>1200)s.playRecords=list.slice(-1200)
  repo.write(s)
  if(result==='cleared')void sendDailyRecords(now,s,()=>{
   const latest=main()
   if(s.dailyRecordLast)latest.dailyRecordLast=s.dailyRecordLast
   if(s.dailyRecordAuthFailed)latest.dailyRecordAuthFailed=true
   repo.write(latest)
  })
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 return {trial,allowed,large,next,problem,waiting,begin,record,refreshLocks}
})()
