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
function ask(title,text,options=[]){
 popup.replaceChildren()
 for(const [tag,v] of [['h2',title],['p',text]]){const e=document.createElement(tag);e.textContent=v;popup.append(e)}
 for(const [name,fn] of [...options,['閉じる',null]]){const b=document.createElement('button');b.textContent=name;if(fn)b.className='primary';b.onclick=()=>{popup.close();fn?.()};popup.append(b)}
 popup.showModal()
}
const kind=location.hash.slice(1),isK=kind==='kanji',isL=kind==='link'
const title=isK?'漢字パズル':isL?'ナンバーリンク':'イラストロジック'
const types=isK?['漢字穴埋め','漢字組み立て','熟語しりとり']:[isL?'しかけ':'カラー']
const colors=['#fafaf6','#bc3142','#167558','#2359af','#ecad23','#763db2']
const range=n=>Array.from({length:n},(_,i)=>i),count=isL?7:5
const button=(s,act,cls='')=>'<button class="'+cls+'" data-do="'+act+'">'+s+'</button>'
const mixed=(str,seed)=>[...new Set(str)].sort((a,b)=>Math.sin(a.charCodeAt(0)*seed)-Math.sin(b.charCodeAt(0)*seed))
let mode=0,level=1,q,state,undos,redos,hints,phase,won,ink,active,drag,answer,bank
const group=PlayUI.progress[kind]??={}
const slots=group.slots??={}
let base=0
try{base=JSON.parse(localStorage.getItem('trial/puzzle-biyori/v1'))?.gameStats?.[kind]?.clears||0}catch{}
function save(){
 if(!state||isK&&level===5)return
 const id=mode+':'+level
 if(won)delete slots[id]
 else slots[id]={state,undos,redos,hints,phase,ink,active}
 PlayUI.save()
}
window.addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
const goHome=()=>location.replace('../')
$('#home').onclick=goHome
function message(t,c=''){$('#guide').className=c;$('#guide').textContent=t}
function start(m,l,reset=false){
 save()
 group.mode=m
 ;(group.levels??={})[m]=l
 const id=m+':'+l
 if(reset)delete slots[id]
 PlayUI.save()
 mode=m;level=l;won=false;undos=[];redos=[];phase=0;ink=1;active=drag=null
 q=isK?null:isL?links[l-1]:pictures[l-1]
 hints=isL?q.paths.length-1:isK?3+Math.floor((l-1)/2):2+l
 state=isK?{step:0,parts:[],chain:''}:isL?q.paths.map(()=>[]):Array(q[1].join('').length).fill(0)
 if(slots[id])({state,undos,redos,hints,phase,ink,active}=slots[id])
 const tabs=isK?PlayUI.modes(types,m,types.map((_,i)=>'data-do="mode'+i+'"')):
  isL?PlayUI.modes(['通常','しかけ'],1,['data-do="normal"','data-do="current"']):
  PlayUI.modes(['通常','大作','カラー'],2,['data-do="normal"','data-do="large"','data-do="current"'])
 main.innerHTML=PlayUI.mast(title,isK?'ことば':isL?'線をつなぐ':'絵をつくる',base+PlayUI.score(kind),tabs,count,l,isK?4:count)+
  '<div id="rule"></div><div class="stage"></div><div id="tools"></div><div id="guide" role="status"></div>'
 if(isK&&l===5){$('.stage').innerHTML='<h2>この難易度の問題は作成中です</h2>';footer.innerHTML='<div class="bottom-actions"><button class="icon-btn" data-do="home" aria-label="ホーム">'+svg('home',32)+'</button></div>';return}
 if(isK)kanji()
 else if(isL)link()
 else paint()
 actions()
}
function actions(){
 if(won){
  const last=level===(isK?4:count)
  const name=!isK&&!isL?'<span class="art-title">'+q[0]+'</span>':''
  footer.innerHTML='<div class="clear-bar">'+'<button class="bar-home" data-do="home" aria-label="ホーム">'+svg('home',32)+'</button>'+'<div role="status"><strong>クリア！</strong>'+name+'</div>'+button(last?'もう一度':'次の問題へ',last?'again':'next','bar-next')+'</div>'
  return
 }
 footer.innerHTML='<div class="bottom-actions">'+['home','undo','redo','hint','reset'].map((k,i)=>'<button class="icon-btn" data-do="'+k+'" aria-label="'+['ホーム','戻す','進む','ヒント','やり直す'][i]+'" '+([false,won||!undos.length,won||!redos.length,won||!hints||(isK&&mode!==2&&state.parts.join('')===answer),false][i]?'disabled':'')+'>'+svg(k)+(i===3?'<span class="count-badge">'+hints+'</span>':'')+'</button>').join('')+'</div>'
}
function remember(){undos.push(structuredClone(state));redos=[]}
function rewind(from,to){
 if(!from.length)return
 to.push(state);state=from.pop();active=drag=null;phase=0;message('')
 if(isK)kanji();else if(isL)drawLines();else updatePaint()
 actions()
}
function finish(){
 if(won)return
 won=true
 PlayUI.complete(kind,mode+':'+level);save()
 $('.achievement b').textContent=base+PlayUI.score(kind)
 message('');actions()
}
const info=()=>ask(types[mode],isK?['中央に漢字を入れ、上から下、左から右に二字熟語を作ります。5問でクリアです。','意味に合う漢字を、左から右、上から下の順に組み立てます。同じ部品を何度も使えます。5問でクリアです。','一文字ずつつないで二字熟語を作ります。前の熟語の最後の字が次の熟語の最初の字です。'][mode]:isL?'同じ番号を指で結び、しま模様以外をすべて通ります。線の途中から引き直せます。\n◇ は同じ番号で通過。＋ は縦横に直進して交差。◎ に入ると、もう一つの ◎ へワープします。光った出口から続きを引きます。':'上と左の数字は、その色を続けて塗るマス数です。同色のかたまりの間は1マス以上空けます。違う色は隣り合っても構いません。色を選び、タップまたはなぞって塗ります。')
$('#preview').onclick=info
document.addEventListener('click',e=>{
 const key=e.target.closest('[data-do]')?.dataset.do
 if(!key||drag)return
 if(key==='home')return goHome()
 if(key==='normal'||key==='large')return location.replace('../#'+(key==='large'?'large':kind))
 if(key==='again')return start(mode,level,true)
 if(key==='next')return start(mode,level+1)
 if(key.startsWith('lv'))return start(mode,+key.slice(2))
 if(key.startsWith('mode')){
  const m=+key.slice(4)
  if(m!==mode)start(m,group.levels[m]||1)
  return
 }
 if(key==='reset')return ask('やり直しますか？','この問題を最初から始めます。',[['最初から',()=>start(mode,level,true)]])
 if(won)return
 if(key==='undo')return rewind(undos,redos)
 if(key==='redo')return rewind(redos,undos)
 if(key==='hint'&&hints){if(isK)kanjiHint();else if(isL)lineHint();else paintHint();actions();return}
 if(key.startsWith('pick'))choose(key.slice(4))
 if(key==='advance'){state.step++;state.parts=[];phase=0;undos=[];redos=[];message('');kanji();actions()}
 if(key.startsWith('ink')){const pick=+key.slice(3);ink=pick>0&&pick===ink?0:pick;palette()}
})
// Kanji questions
function kanji(){
 const i=(level-1)*5+state.step
 q=mode===2?chains[level-1]:(mode?build:fill)[i]
 const [a]=q
 const stage=$('.stage'),tools=$('#tools')
 $('#rule').textContent=mode===2?'二字熟語をつなぎましょう':(mode?'部品を順に選びましょう':'真ん中に入る漢字は？')+'　'+(state.step+1)+' / 5'
 if(mode===2){
  const word=a[0]+state.chain
  answer=a.slice(1)
  stage.innerHTML='<div class="chain">'+[...a].map((c,j)=>(j?'<em>→</em>':'')+'<span class="piece '+(j===word.length?'target':'')+'">'+(word[j]||'')+'</span>').join('')+'</div>'
  bank=mixed(answer+'木花海月星山'.slice(0,level),level)
 }else if(!mode){
  answer=a[0]
  stage.innerHTML='<div class="cross-kanji">'+['',a[1],'',a[2],state.parts[0]||'？',a[4],'',a[3],''].map((v,j)=>'<span class="'+(v?'piece':'')+(j===4?' target':'')+'">'+v+'</span>').join('')+'</div>'
  bank=mixed(answer+'山海花火水日木川大小天電中',i+1).filter(c=>c!==answer).slice(0,level+2)
  bank=mixed(answer+bank.join(''),i+3)
 }else{
  answer=a.slice(1)
  const meanings=['光があり、あかるい','木が並ぶ場所','ひとやすみする','すきになる','大きな石','小さな集落','時計が示すもの','春に咲くもの','男性を表す字','波が寄せる場所','雲がなくなる','言葉を話す','心に浮かべる','耳で音をとらえる','冬に空から降るもの','林より木が多い場所','お店に並ぶ商品','結晶の二文字目','力を合わせる','食べ物を盛るもの']
  stage.innerHTML='<div class="make"><b>'+(state.parts.join('')===answer?a[0]:meanings[i])+'</b><div>'+[...answer].map((c,j)=>'<span class="piece '+(j===state.parts.length?'target':'')+'">'+(state.parts[j]||'')+'</span>').join('')+'</div></div>'
  bank=mixed(answer+'日木亻口月火寸心水'.slice(0,level+1),i+2)
 }
 tools.innerHTML='<div class="choices">'+bank.map(c=>button(c,'pick'+c)).join('')+'</div>'
 if(mode!==2&&state.parts.join('')===answer){
  tools.innerHTML=state.step===4?'':button('次の小問','advance','advance')
  if(state.step===4)finish()
  else message('正解！','done')
 }
 if(mode===2&&state.chain===answer){tools.innerHTML='';finish()}
}
function choose(c){
 const j=mode===2?state.chain.length:state.parts.length
 if(answer[j]!==c){message('もう一度選んでみましょう','alert');return}
 remember()
 if(mode===2)state.chain+=c
 else state.parts.push(c)
 if(mode!==1)phase=0
 message('');kanji();actions()
}
function kanjiHint(){
 const j=mode===2?state.chain.length:state.parts.length
 if(mode!==2&&j===answer.length)return
 if(!phase){phase=1;message(mode===2?q[2][j]:mode===1?'読みは「'+q[1]+'」です':'上から読む熟語の意味　'+q[1],'tip');return}
 if(mode===2&&phase===1){phase=2;message('次の字の読みは「'+q[1][j]+'」です','tip');return}
 if(mode===1&&phase===1&&j+1<answer.length){phase=2;choose(answer[j]);return}
 hints--
 if(mode===1){remember();state.parts=[...answer];kanji()}else choose(answer[j])
}
// Colour logic
function runs(s){
 return (s.match(/([1-4])\1*/g)||[]).map(t=>'<b style="background:'+colors[t[0]]+';color:'+(t[0]==='4'?'#382900':'white')+'">'+t.length+'</b>').join('')||'0'
}
function paint(){
 const grid=q[1],w=grid[0].length,h=grid.length
 answer=[...grid.join('')].map(Number)
 $('#rule').textContent='違う色は続けて塗れます'
 $('.stage').innerHTML='<div class="picture '+(level===5?'dense':'')+'" style="--w:'+w+';--h:'+h+'"><span></span>'+range(w).map(x=>'<div class="top">'+runs(grid.map(r=>r[x]).join(''))+'</div>').join('')+grid.map((row,y)=>'<div class="side">'+runs(row)+'</div>'+range(w).map(x=>'<button data-cell="'+(y*w+x)+'" aria-label="'+(y+1)+'行'+(x+1)+'列"></button>').join('')).join('')+'</div>'
 palette();updatePaint()
 const el=$('.picture')
 function mark(e){
  const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]')
  if(!t)return
  const i=+t.dataset.cell
  if(drag.value==null){remember();drag.value=state[i]===ink?0:ink}
  state[i]=drag.value;updatePaint()
 }
 el.onpointerdown=e=>{if(won||!e.isPrimary)return;e.preventDefault();el.setPointerCapture(e.pointerId);drag={id:e.pointerId};message('');mark(e)}
 el.onpointermove=e=>{if(drag?.id===e.pointerId)mark(e)}
 el.onpointerup=el.onpointercancel=e=>{if(drag?.id!==e.pointerId)return;drag=null;checkPaint()}
}
function palette(){
 $('#tools').innerHTML='<div class="paints">'+[...new Set(answer.filter(Boolean))].sort().concat([-1,0]).map(j=>button((j>0?'<i style="background:'+colors[j]+'"></i>':'')+(j===-1?'×':['消す','赤','緑','青','黄'][j]),'ink'+j,j===ink?'chosen':'')).join('')+'</div>'
}
function updatePaint(){
 document.querySelectorAll('[data-cell]').forEach((el,i)=>{el.style.background=colors[Math.max(0,state[i])];el.textContent=state[i]===-1?'×':''})
}
function checkPaint(){
 actions()
 if(answer.every((v,i)=>v===Math.max(0,state[i]))){$('.paints').style.visibility='hidden';document.querySelectorAll('[data-cell]').forEach(e=>e.textContent='');finish()}
}
function paintHint(){
 const i=answer.findIndex((v,j)=>state[j]!==v&&state[j]!==0&&!(v===0&&state[j]===-1))
 const j=i<0?answer.findIndex((v,k)=>v&&state[k]!==v):i
 if(j<0)return
 remember();state[j]=answer[j]||-1;hints--;updatePaint()
 const el=document.querySelector('[data-cell="'+j+'"]')
 el.animate([{outline:'5px solid #1a2720',outlineOffset:'-5px'},{outline:'1px solid transparent',outlineOffset:'-5px'}],{duration:1350})
 checkPaint()
}
// Numberlink. A bridge keeps horizontal and vertical tracks independent.
const point=i=>[i%5*100+50,Math.floor(i/5)*100+50]
const near=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5))===1
const owner=i=>q.paths.findIndex(a=>a.includes(i))
const end=i=>q.paths.findIndex(a=>a[0]===i||a.at(-1)===i)
function link(){
 $('#rule').textContent=[q.walls?'障害物':'',q.via?'◇ 通過点':'',q.bridge!=null?'＋ 立体交差':'',q.portal?'◎ ワープ':''].filter(Boolean).join('　')
 $('.stage').innerHTML='<svg class="roads" viewBox="0 0 500 500" aria-label="ナンバーリンクの盤面"></svg>'
 message('同じ番号を結び、すべてのマスを通ります')
 const el=$('.roads')
 drawLines()
 const where=e=>{const r=el.getBoundingClientRect(),x=Math.floor((e.clientX-r.x)*5/r.width),y=Math.floor((e.clientY-r.y)*5/r.height);return x<0||x>4||y<0||y>4?-1:y*5+x}
 el.onpointerdown=e=>{
  if(won||!e.isPrimary)return
  const i=where(e);if(i<0)return
  e.preventDefault();el.setPointerCapture(e.pointerId);drag={id:e.pointerId,prev:i};message('')
  const k=end(i)
  if(active!=null&&near(state[active].at(-1),i)&&(k<0||k===active)){extend(i);return}
  if(k>=0){remember();active=k;state[k]=[i]}
  else{
   const t=state.findIndex(a=>a.includes(i))
   if(t>=0){remember();active=t;state[t]=state[t].slice(0,state[t].indexOf(i)+1);if(q.portal?.includes(i)&&!q.portal.includes(state[t].at(-2)))state[t].push(q.portal.find(x=>x!==i))}
  }
  drawLines();actions()
 }
 el.onpointermove=e=>{
  if(drag?.id!==e.pointerId||active==null)return
  const i=where(e);if(i<0||i===drag.prev)return
  drag.prev=i
  const last=state[active].at(-1)
  if(drag.exit!=null){
   if(i!==drag.exit&&!near(i,drag.exit))return
   drag.exit=null
   if(i===last)return
  }
  if(!near(last,i)&&(last%5===i%5||Math.floor(last/5)===Math.floor(i/5))){
   const d=Math.sign(i-last)*(last%5===i%5?5:1)
   for(let a=last+d;a!==i&&active!=null;a+=d)if(!extend(a)||drag.exit!=null)return
  }
  if(active!=null)extend(i)
 }
 el.onpointercancel=el.onpointerup=()=>{drag=null;checkLines()}
}
function extend(i){
 const a=state[active],last=a.at(-1),k=end(i)
 if(!near(last,i)||q.walls?.includes(i))return false
 if(a.at(-2)===i){remember();a.pop();drawLines();actions();return true}
 if(last===q.bridge&&i-last!==last-a.at(-2))return false
 if(a.includes(i)||k>=0&&k!==active||q.via?.includes(i)&&owner(i)!==active)return false
 if(state.some(b=>b.includes(i)&&(i!==q.bridge||Math.abs(i-b[b.indexOf(i)-1])===Math.abs(i-last))))return false
 remember();a.push(i)
 if(q.portal?.includes(i)){
  const exit=q.portal.find(x=>x!==i)
  a.push(exit);if(drag)drag.exit=exit;warp(i,exit)
 }
 if(k===active)active=null
 drawLines();actions();return true
}
function warp(from,to){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const el=$('.roads'),r=el.getBoundingClientRect(),dot=document.createElement('span')
 dot.className='warp-light';dot.setAttribute('aria-hidden','true')
 const coords=i=>{const [x,y]=point(i);return 'translate('+(r.x+x*r.width/500)+'px,'+(r.y+y*r.height/500)+'px)'}
 document.body.append(dot)
 const a=dot.animate([{transform:coords(from)+' scale(.5)',opacity:0},{transform:coords(from),opacity:1,offset:.18},{transform:coords(to),opacity:1,offset:.68},{transform:coords(to)+' scale(2.4)',opacity:0}],{duration:660,easing:'ease-in-out'})
 a.onfinish=a.oncancel=()=>dot.remove()
}
function drawLines(){
 let html='<defs><pattern id="wall" width="15" height="15" patternUnits="userSpaceOnUse"><rect width="15" height="15" fill="#576963"/><path d="M0 15L15 0" stroke="#789089" stroke-width="4"/></pattern></defs>'
 for(let i=0;i<25;i++){
  const [x,y]=point(i)
  html+='<rect x="'+(x-50)+'" y="'+(y-50)+'" width="100" height="100" stroke="#aabfb7" stroke-width="2" fill="'+(q.walls?.includes(i)?'url(#wall)':'#fffefa')+'"/>'
  if(i===q.bridge)html+='<path d="M'+(x-35)+' '+y+'h70M'+x+' '+(y-35)+'v70" stroke="#a7b6b3" stroke-width="19"/>'
 }
 state.forEach((a,k)=>{
  if(a.length<2)return
  const d=a.map((v,j)=>(j&&near(a[j-1],v)?'L':'M')+point(v).join(' ')).join(' ')
  html+='<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'" stroke="white" stroke-width="24"/><path d="'+d+'" stroke="'+colors[k+1]+'" stroke-width="16"/></g>'
 })
 for(let i=0;i<25;i++){
  const [x,y]=point(i),k=end(i),t=owner(i)
  if(q.portal?.includes(i))html+='<g class="portal"><circle cx="'+x+'" cy="'+y+'" r="33" stroke="#5d4193" stroke-width="8" fill="none"/><circle cx="'+x+'" cy="'+y+'" r="20" stroke="#5d4193" stroke-width="4" fill="none"/></g>'
  if(k>=0||q.via?.includes(i)){
   html+='<g transform="translate('+x+' '+y+')">'+(k>=0?'<circle r="32" fill="'+colors[k+1]+'"/>':'<rect x="-24" y="-24" width="48" height="48" transform="rotate(45)" fill="white" stroke="'+colors[t+1]+'" stroke-width="5"/>')+'<text text-anchor="middle" y="12" font-size="36" font-weight="800" fill="'+(k===3?'#332300':k>=0?'white':colors[t+1])+'">'+(t+1)+'</text></g>'
  }
 }
 $('.roads').innerHTML=html
}
function checkLines(){
 const connected=state.every((a,k)=>a.length>1&&end(a.at(-1))===k)
 if(connected&&state.flat().length===q.paths.flat().length)finish()
 else if(connected)message('まだ通っていないマスがあります','alert')
}
function lineHint(){
 const k=state.findIndex((a,i)=>![a,[...a].reverse()].some(b=>b.join()===q.paths[i].join()))
 if(k<0)return
 remember();active=null;hints--
 state=state.map((a,i)=>i===k?[...q.paths[k]]:a.some(x=>x!==q.bridge&&q.paths[k].includes(x))?[]:a)
 const pair=state[k].filter(i=>q.portal?.includes(i))
 if(pair.length===2)warp(...pair)
 drawLines();checkLines()
}
start(group.mode||0,group.levels?.[group.mode||0]||1)
