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
let mode=0,lv=1,initial=false,p,n,boxes=[],redo=[],hand=null,anchor=null,hint=null,uses=0,history=[],cache={}
function ask(title,text,options=[]){
 popup.replaceChildren()
 for(const [tag,v] of [['h2',title],['p',text]]){const e=document.createElement(tag);e.textContent=v;popup.append(e)}
 for(const [name,fn] of [...options,['閉じる',null]]){const b=document.createElement('button');b.textContent=name;if(fn)b.className='primary';b.onclick=()=>{popup.close();fn?.()};popup.append(b)}
 popup.showModal()
}
function preview(){ask('四角わけの画面確認','各モードの難易度1〜4に見本が1問ずつあります。\n本番の記録には影響しません。',[['初期状態で見る',()=>{initial=true;cache={};openGame(0,1,true)}],['全モードを試す',()=>{initial=false;openGame(mode,lv)}],['ホームを見る',goHome]])}
$('#preview').onclick=preview
function goHome(){location.replace('../')}
$('#home').onclick=goHome
function cleared(){return Object.keys(cache).filter(k=>k.startsWith(mode+':')&&cache[k].boxes.length===boards[mode][+k.split(':')[1]-1]?.clues.length).length}
function save(){if(p)cache[mode+':'+lv]={boxes,uses,history,redo}}
function openGame(m,l,skip=false){
 if(!skip)save()
 mode=m;lv=l;p=boards[m][l-1];n=p?.n;anchor=hand=hint=null
 ;({boxes,uses,history,redo}=cache[m+':'+l]||{boxes:[],uses:0,history:[],redo:[]})
 document.body.dataset.theme='square';document.body.className='is-playing'
 const lock=svg('lock',15)
 main.innerHTML='<section id="mast"><div><h1>四角わけ</h1><small>クリア <b>'+cleared()+'</b> 回　テスト</small></div><div class="lv"><span>難易度</span>'+
 Array.from({length:m?5:7},(_,i)=>'<button data-level="'+(i+1)+'" class="'+(i+1===l?'active':initial&&i?'locked':i>=4?'empty':'')+'" aria-pressed="'+(i+1===l)+'">'+(i+1)+(initial&&i?lock:'')+'</button>').join('')+'</div><div class="modes">'+modes.map((t,i)=>'<button class="'+(i===m?'active':initial&&i?'locked':'')+'" data-mode="'+i+'" aria-pressed="'+(i===m)+'">'+(initial&&i?lock:'')+t+'</button>').join('')+'</div></section><div id="rule"></div><div class="stage"></div><div id="guide" role="status"></div>'
 $('.lv').onclick=e=>{const k=+e.target.closest('button')?.dataset.level;if(k)initial&&k>1?ask('難易度 '+k,'通常を累計'+(k*(k-1)*5)+'回クリアすると解放されます。'):openGame(m,k)}
 $('.modes').onclick=e=>{const i=+e.target.closest('button')?.dataset.mode;if(Number.isInteger(i))initial&&i?ask(modes[i],'通常の難易度'+(i+3)+'に到達すると解放されます。',[['見本を試す',()=>{initial=false;openGame(i,1)}]]):openGame(i,i===m?lv:1)}
 if(!p){$('.stage').innerHTML='<h2>問題作成中</h2>';controls();return}
 $('#rule').innerHTML=['数字と同じマス数で囲みます',symbol('↕')+' 縦長の長方形　'+symbol('↔')+' 横長の長方形　□ 正方形','周りの長さを数字に合わせます'][m]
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
 footer.querySelectorAll('button').forEach((b,i)=>b.onclick=[goHome,()=>back(history,redo),()=>back(redo,history),help,()=>ask('最初からやり直しますか？','この問題の囲みとヒントをリセットします。',[['最初から',()=>{delete cache[mode+':'+lv];openGame(mode,lv,true)}]])][i])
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
 msg('なぞって囲む　タップで消す')
 if(won()){
 save();$('#mast small b').textContent=cleared();msg('')
 const last=initial||lv===4
 footer.innerHTML='<div class="clear-bar"><button class="bar-home">ホームへ</button><div role="status"><strong>クリア！</strong></div><button class="bar-next">'+(last?'もう一度':'次の見本')+'</button></div>'
 $('.bar-home').onclick=goHome
 $('.bar-next').onclick=()=>{if(last)delete cache[mode+':'+lv];openGame(mode,last?lv:lv+1,last)}
 }
 else if(boxes.length===p.clues.length)msg('まだ空きマスがあります。囲みを見直しましょう。','alert')
}
function commit(next){history.push(boxes);redo=[];boxes=next;hint=anchor=null;paint()}
function back(a,b){if(!a.length)return;b.push(boxes);boxes=a.pop();hint=anchor=null;paint()}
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
openGame(0,1)
