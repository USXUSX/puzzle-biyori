const icons={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 undo:'<path d="M9 6 3 12l6 6"/><path d="M3 12h11a6 6 0 0 1 6 6"/>',
 redo:'<path d="m15 6 6 6-6 6"/><path d="M21 12H10a6 6 0 0 0-6 6"/>',
 reset:'<path d="M4 11a8 8 0 1 1 2 6"/><path d="M4 4v7h7"/>',
 hint:'<path d="M9 18h6m-5 3h4"/><path d="M9 15a7 7 0 1 1 6 0l-1 3h-4z"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 erase:'<path d="m8 4 13 13-4 4H7L2 16z"/><path d="M12 21h10"/>',
 close:'<path d="M5 5 19 19M19 5 5 19"/>',
 down:'<path d="m6 9 6 6 6-6"/>'
};
const svg=(name,size=27)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const $=s=>document.querySelector(s),main=$('main'),footer=$('nav'),popup=$('dialog')
const modes=['通常','数字なし','周囲の長さ'],labels=['メニューへ','戻す','進む','ヒント','最初から'],palette=[['#c1e7db','#267467'],['#fce2b1','#b37322'],['#cfdef8','#446aa1'],['#e6d6ef','#885f9e'],['#ffd4cb','#b75d47'],['#dfeac3','#678940']]
let mode=0,lv=1,p,n,boxes=[],redo=[],hand=null,anchor=null,hint=null,uses=0,history=[],cache=(PlayUI.progress.square??={}).slots??={}
function ask(title,text,options=[]){
 popup.replaceChildren()
 for(const [tag,v] of [['h2',title],['p',text]]){const e=document.createElement(tag);e.textContent=v;popup.append(e)}
 for(const [name,fn] of [...options,['閉じる',null]]){const b=document.createElement('button');b.textContent=name;if(fn)b.className='primary';b.onclick=()=>{popup.close();fn?.()};popup.append(b)}
 popup.showModal()
}
function goHome(){location.replace('../')}
$('#home').onclick=goHome
const group=PlayUI.progress.square
function save(){
 if(!p)return
 if(won())delete cache[mode+':'+lv]
 else cache[mode+':'+lv]={boxes,uses,history,redo}
 PlayUI.save()
}
window.addEventListener('pagehide',()=>{Expansion.record('paused',uses);save()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){Expansion.record('paused',uses);save()}})
function openGame(m,l,skip=false){
 if(!Expansion.allowed('square',m)||l>PlayUI.levelFor('square',m))return
 if(!skip)Expansion.record('paused',uses)
 if(!skip)save()
 mode=m;lv=l;p=Expansion.trial?boards[m][l-1]:Expansion.problem("square",m,l);n=p?.n;anchor=hand=hint=null
 ;({boxes,uses,history,redo}=cache[m+':'+l]||{boxes:[],uses:0,history:[],redo:[]})
 document.body.dataset.theme='square';document.body.className='is-playing'
 if(p)Expansion.begin('square',m,l)
 group.mode=m
 ;(group.levels??={})[m]=l
 PlayUI.save()
 const tabs=PlayUI.modes(modes,m,modes.map((_,i)=>!Expansion.allowed('square',i)?'disabled title="通常の難易度'+(i+3)+'で開放"':'data-mode="'+i+'"'))
 main.innerHTML=PlayUI.mast('四角わけ','囲む',PlayUI.score('square'),tabs,m?5:7,l,4,'square',m)+
  '<div id="rule"></div><div class="stage"></div><div id="guide" role="status"></div>'
 $('.level-choices').onclick=e=>{const k=+e.target.closest('button')?.dataset.level;if(k&&k!==lv)openGame(m,k)}
 $('.mode-segment').onclick=e=>{const i=+e.target.closest('button')?.dataset.mode;if(Number.isInteger(i)&&i!==m)openGame(i,group.levels[i]||1)}
 if(!p)return Expansion.waiting($('.stage'),footer,goHome)
 if(PlayUI.explain('square',m,l))$('#rule').innerHTML=['数字と同じマス数で囲みます',symbol('↕')+' 縦長長方形　'+symbol('↔')+' 横長長方形　□ 正方形','周囲の長さを数字に合わせます'][m]
 $('.stage').innerHTML='<div id="board" aria-label="'+n+'かける'+n+'の盤面"></div>'
 const board=$('#board');board.style.setProperty('--n',n);board.style.setProperty('--unit',100/n+'%')
 board.onpointerdown=down;board.onpointermove=move;board.onpointerup=up;board.onpointercancel=()=>{hand=anchor=null;paint()};board.oncontextmenu=e=>e.preventDefault()
 paint()
}
const cells=b=>Array.from({length:b.w*b.h},(_,i)=>b.a+i%b.w+n*Math.floor(i/b.w))
const same=(a,b)=>a.a===b.a&&a.w===b.w&&a.h===b.h
const pos=i=>'left:'+100*(i%n)/n+'%;top:'+100*Math.floor(i/n)/n+'%;'
const won=()=>p&&boxes.length===p.clues.length&&boxes.every(b=>p.clues.some(q=>same(q,b)))
function controls(){
 footer.innerHTML='<div class="bottom-actions">'+['home','undo','redo','hint','reset'].map((k,i)=>'<button class="icon-btn" aria-label="'+labels[i]+'" '+([false,!history.length,!redo.length,!p||won()||uses>=limit(),!p][i]?'disabled':'')+'>'+svg(k,32)+(i===3&&p?'<span class="count-badge">'+(limit()-uses)+'</span>':'')+'</button>').join('')+'</div>'
 footer.querySelectorAll('button').forEach((b,i)=>b.onclick=[goHome,()=>back(history,redo),()=>back(redo,history),help,()=>ask('最初からやり直しますか？','この問題の囲みとヒントをリセットします。',[['最初から',()=>{Expansion.record('restarted',uses);delete cache[mode+':'+lv];openGame(mode,lv,true)}]])][i])
}
function msg(text,cls=''){const e=$('#guide');e.className=cls;e.textContent=text}
function outline(b,fill,edge){return '<div class="box" style="'+pos(b.a)+'width:'+b.w*100/n+'%;height:'+b.h*100/n+'%;--edge:'+edge+';--fill:'+fill+'"></div>'}
function symbol(s){
 if(s==='□')return s
 const vertical=s==='↕'
 return '<svg class="direction" role="img" aria-label="'+(vertical?'縦長':'横長')+'" viewBox="0 0 24 24"><path transform="rotate('+(vertical?90:0)+' 12 12)" d="M2 12H22M8 6L2 12L8 18M16 6L22 12L16 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>'
}
function paint(){
 $('#board').innerHTML=Array.from({length:n*n},(_,i)=>'<div class="cell '+(p.blocks.includes(i)?'wall':'')+'" style="'+pos(i)+'"></div>').join('')+boxes.map(b=>outline(b,...palette[b.c])).join('')+'<div id="drag"></div>'+p.clues.map(q=>'<div class="clue '+(q===hint?.q?'hlit':'')+'" style="'+pos(q.i)+'"><span>'+(q.v||symbol(q.s))+(q.v&&q.s?'<i>'+symbol(q.s)+'</i>':'')+'</span></div>').join('')
 controls()
 msg('')
 if(won()){
 Expansion.record('cleared',uses)
 PlayUI.complete('square',mode+':'+lv)
 save();$('.stock').textContent=Expansion.trial?0:PlayUI.remaining('square',mode,lv);$('.achievement b').textContent=PlayUI.score('square');msg('')
 const note=Expansion.refreshLocks('square',mode)
 const last=Expansion.trial&&lv===4
 footer.innerHTML='<div class="clear-bar"><button class="bar-home" aria-label="ホーム">'+svg('home',32)+'</button><div role="status"><strong>クリア！</strong><small>'+note+'</small></div><button class="bar-next">'+(last?'もう一度':'次の問題へ')+'</button></div>'
 $('.bar-home').onclick=goHome
 $('.bar-next').onclick=()=>openGame(mode,Expansion.trial?(last?lv:lv+1):Expansion.next('square',mode,lv))

 }
 else if(boxes.length===p.clues.length)msg('まだ空きマスがあります。囲みを見直しましょう。','alert')
}
function commit(next){Expansion.record('playing',uses);history.push(boxes);redo=[];boxes=next;hint=anchor=null;paint();save()}
function back(a,b){if(!a.length)return;b.push(boxes);boxes=a.pop();hint=anchor=null;paint();save()}
function point(e){const r=$('#board').getBoundingClientRect(),coord=f=>Math.min(n-1,Math.max(0,Math.floor(n*f)));return coord((e.clientX-r.x)/r.width)+n*coord((e.clientY-r.y)/r.height)}
function rect(i,j){return {a:Math.min(i%n,j%n)+n*Math.floor(Math.min(i,j)/n),w:1+Math.abs(i%n-j%n),h:1+Math.abs(Math.floor(i/n)-Math.floor(j/n))}}
function down(e){
 if(!e.isPrimary||e.button!==0||won())return
 e.preventDefault();$('#board').setPointerCapture(e.pointerId)
 hand={id:e.pointerId,start:anchor??point(e),last:point(e)};move(e)
}
function move(e){
 if(hand?.id!==e.pointerId)return
 hand.last=point(e);const b=rect(hand.start,hand.last)
 $('#drag').innerHTML=outline(b,'#5eabcf40','#217398')
 msg(b.h+' × '+b.w+' マス　'+(mode===2?'周囲 '+2*(b.h+b.w):mode===1?(b.h===b.w?'正方形':b.h>b.w?'縦長':'横長'):'面積 '+b.w*b.h))
}
function up(e){
 if(hand?.id!==e.pointerId)return
 const start=hand.start,end=point(e),b=rect(start,end),list=cells(b),was=anchor!==null;hand=anchor=null
 $('#drag').innerHTML=''
 if(start===end&&!was){
 const old=boxes.find(o=>cells(o).includes(end));if(old)return commit(boxes.filter(o=>o!==old))
 if(!p.blocks.includes(start)){
 anchor=start;$('#drag').innerHTML=outline(b,'#5eabcf40','#217398');return msg('反対側の角をタップしてください。')}
 }
 const fail=t=>{
  const drag=$('#drag')
  drag.innerHTML=outline(b,'#eb886331','#bd5637')
  const rejected=drag.firstElementChild
  rejected.classList.add('rejected')
  setTimeout(()=>rejected.remove(),750)
  msg(t,'alert')
 }
 if(p.blocks.some(x=>list.includes(x)))return fail('しま模様を避けて囲んでください。')
 if(boxes.some(o=>cells(o).some(x=>list.includes(x))))return fail('囲んだ所と重なっています。')
 const qs=p.clues.filter(q=>list.includes(q.i));if(qs.length!==1)return fail((mode===1?'記号':'数字')+'を１つだけ入れてください。')
 const q=qs[0]
 if(q.v&&q.v!==(mode===2?2*(b.w+b.h):b.w*b.h))return fail((mode===2?'周囲を '+q.v:'面積を '+q.v+' マス')+' にしてください。')
 if(q.s&&q.s!==(b.w===b.h?'□':b.w>b.h?'↔':'↕'))return fail('記号に合う形にしてください。')
 commit([...boxes,{...b,c:p.clues.indexOf(q)%6}])
}
function limit(){return lv<=2?3:4}
function help(){
 if(uses>=limit()||won())return
 anchor=null
 if(!hint){
 const wrong=boxes.find(b=>!p.clues.some(q=>same(b,q)))
 const q=wrong?p.clues.find(q=>cells(wrong).includes(q.i)):p.clues.find(q=>!boxes.some(b=>same(q,b)))
 hint={q,wrong,step:1};paint();return msg(wrong?'黄色の印がある四角を見直しましょう。':'黄色の印から考えてみましょう。','tip')
 }
 const {q,wrong}=hint
 if(hint.step===1){
 hint.step=2
 if(wrong){history.push(boxes);redo=[];boxes=boxes.filter(b=>b!==wrong)}
 paint();return msg((wrong?'囲みを外しました。':'')+'横は '+q.w+' マスです。次のヒントで囲みます（残りから1回使用）。','tip')
 }
 uses++;commit([...boxes.filter(b=>!cells(b).some(x=>cells(q).includes(x))),{...q,c:p.clues.indexOf(q)%6}])
}
const firstMode=group.mode||0,firstLevel=group.levels?.[firstMode]||1
openGame(firstMode,Expansion.trial?firstLevel:Expansion.next('square',firstMode,firstLevel))
