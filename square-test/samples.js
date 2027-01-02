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
if(!isK)document.body.style.setProperty('--game-accent',isL?'#816493':'#a95457')
const title=isK?'漢字パズル':isL?'ナンバーリンク':'イラストロジック'
const types=isK?['漢字穴埋め','漢字組み立て','熟語しりとり']:[isL?'しかけ':'カラー']
const colors=['#fafaf6','#bc3142','#167558','#2359af','#ecad23','#763db2']
const range=n=>Array.from({length:n},(_,i)=>i),count=isL?7:5
const button=(s,act,cls='')=>'<button class="'+cls+'" data-do="'+act+'">'+s+'</button>'
const mixed=(str,seed)=>[...new Set(str)].sort((a,b)=>Math.sin(a.charCodeAt(0)*seed)-Math.sin(b.charCodeAt(0)*seed))
let mode=0,level=1,q,state,undos,redos,hints,won,ink,active,drag,answer,bank
const group=PlayUI.progress[kind]??={}
const slots=group.slots??={}
let initialHints=0,base=0
try{base=JSON.parse(localStorage.getItem((Expansion.trial?'trial/':'')+'puzzle-biyori/v1'))?.gameStats?.[kind]?.clears||0}catch{}
const slotKey=(m,l)=>(isK&&m===1&&l>=3?'v4:':isK&&m!==2?'v3:':'')+m+':'+l
function save(){
 if(!state)return
 const id=slotKey(mode,level)
 if(won)delete slots[id]
 else slots[id]={state,undos,redos,hints,ink,active}
 PlayUI.save()
}
function pauseGame(){Expansion.record('paused',initialHints-hints);save()}
window.addEventListener('pagehide',pauseGame)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()})
const goHome=()=>location.replace('../')
$('#home').onclick=goHome
function message(t,c=''){$('#guide').className=c;$('#guide').textContent=t}
function start(m,l,reset=false){
 if(!Expansion.allowed(kind,m)||l>PlayUI.levelFor(kind,m))return
 Expansion.record(reset?'restarted':'paused',initialHints-hints)
 save()
 group.mode=m
 ;(group.levels??={})[m]=l
 const id=slotKey(m,l)
 if(reset)delete slots[id]
 PlayUI.save()
 mode=m;level=l;won=false;undos=[];redos=[];ink=1;active=drag=null
 q=!Expansion.trial?Expansion.problem(kind,m,l):isK?null:isL?links[l-1]:pictures[l-1]
 if(q)Expansion.begin(kind,m,l)
 initialHints=hints=isL?(q?.paths.length||1)-1:isK?3+Math.floor((l-1)/2):2+l
 if(isK&&(q||Expansion.trial)){
  kanjiData()
  if(!slots[id]?.state?.letters)delete slots[id]
 }
 state=!q?null:isK?{letters:Array(answer.length).fill(''),focus:0,steps:{}}:isL?q.paths.map(()=>[]):Array(q[1].join('').length).fill(0)
 if(q&&isK&&m===1){
  for(const i of given)state.letters[i]=answer[i]
  state.focus=state.letters.indexOf('')
 }
 if(q&&slots[id])({state,undos,redos,hints,ink,active}=slots[id])
 const tabs=isK?PlayUI.modes(types,m,types.map((_,i)=>'data-do="mode'+i+'"'+(Expansion.allowed(kind,i)?'':' disabled title="穴埋めを'+(i===1?7:12)+'問クリアで開放"'))):
  isL?PlayUI.modes(['通常','しかけ'],1,['data-do="normal"','data-do="current"']):
  PlayUI.modes(['通常','大作','カラー'],2,['data-do="normal"',Expansion.large()?'data-do="large"':'disabled','data-do="current"'])
 main.innerHTML=PlayUI.mast(title,isK?'ことば':isL?'線をつなぐ':'絵をつくる',base+PlayUI.score(kind),tabs,count,l,count,kind,m)+
  '<div id="rule"></div><div class="stage"></div><div id="tools"></div><div id="guide" role="status"></div>'
 if(!q)return Expansion.waiting($('.stage'),footer,goHome)
 if(isK){
  if(PlayUI.explain(kind,m,l))$('#rule').textContent=['縦と横に熟語を作ります','同じ部品を何度でも使えます','矢印に沿って熟語をつなぎます'][m]
  kanji()
 }
 else if(isL)link()
 else paint()
 actions()
}
function actions(){
 if(won){
  const note=Expansion.refreshLocks(kind,mode)
  const last=Expansion.trial&&level===count
  const out=isK&&!Expansion.trial&&![0,1,2].some(i=>Expansion.allowed(kind,i)&&PlayUI.hasStock(kind,i))
  const name=!isK&&!isL?'<span class="art-title">'+q[0]+'</span>':''
  footer.innerHTML='<div class="clear-bar">'+'<button class="bar-home" data-do="home" aria-label="ホーム">'+svg('home',32)+'</button>'+'<div role="status"><strong>クリア！</strong>'+name+(note?'<small>'+note+'</small>':'')+'</div>'+button(out?'ホームへ':last?'もう一度':'次の問題へ',out?'home':last?'again':'next','bar-next')+'</div>'
  return
 }
 footer.innerHTML='<div class="bottom-actions">'+['home','undo','redo','hint','reset'].map((k,i)=>'<button class="icon-btn" data-do="'+k+'" aria-label="'+['ホーム','戻す','進む','ヒント','やり直す'][i]+'" '+([false,won||!undos.length,won||!redos.length,won||!hints,false][i]?'disabled':'')+'>'+svg(k)+(i===3?'<span class="count-badge">'+hints+'</span>':'')+'</button>').join('')+'</div>'
}
function remember(){undos.push(structuredClone(state));redos=[]}
function rewind(from,to){
 if(!from.length)return
 to.push(state);state=from.pop();active=drag=null;message('')
 if(isK)kanji();else if(isL)drawLines();else updatePaint()
 actions()
}
function finish(){
 if(won)return
 won=true
 Expansion.record('cleared',initialHints-hints)
 PlayUI.complete(kind,mode+':'+level);save()
 $('.stock').textContent=Expansion.trial?0:PlayUI.remaining(kind,mode,level)
 $('.achievement b').textContent=base+PlayUI.score(kind)
 message('');actions()
}
document.addEventListener('click',e=>{
 const key=e.target.closest('[data-do]')?.dataset.do
 if(!key||drag)return
 if(key==='home')return goHome()
 if(key==='normal'||key==='large')return location.replace('../#'+(key==='large'?'large':kind))
 if(key==='again')return start(mode,level,true)
 if(key==='next'){
  const m=isK&&!Expansion.trial&&!PlayUI.hasStock(kind,mode)?
   [0,1,2].find(i=>Expansion.allowed(kind,i)&&PlayUI.hasStock(kind,i))??mode:mode
  return start(m,Expansion.trial?level+1:Expansion.next(kind,m,m===mode?level:group.levels?.[m]||1))
 }
 if(key.startsWith('lv')){if(level!==+key.slice(2))start(mode,+key.slice(2));return}
 if(key.startsWith('mode')){
  const m=+key.slice(4)
  if(m!==mode)start(m,Expansion.trial?group.levels[m]||1:Expansion.next(kind,m,group.levels[m]||1))
  return
 }
 if(key==='reset')return ask('やり直しますか？','この問題を最初から始めます。',[['最初から',()=>start(mode,level,true)]])
 if(won||!q)return
 if(key==='undo')return rewind(undos,redos)
 if(key==='redo')return rewind(redos,undos)
 if(key==='hint'&&hints){if(isK)kanjiHint();else if(isL)lineHint();else paintHint();actions();return}
 if(key.startsWith('pick'))choose(key.slice(4))
 if(isK&&key.startsWith('slot'))selectField(+key.slice(4))
 if(key.startsWith('ink')){const pick=+key.slice(3);ink=pick>0&&pick===ink?0:pick;palette()}
})
// The shared bank is reusable for components. Whole letters can be moved or swapped.
function kanjiData(){
 const i=level-1
 if(Expansion.trial)q=kanjiBank[mode][i][0]
 answer=mode===0?q.keys:mode===1?q.map(t=>t[1]).join(''):q.open.map(j=>q.nodes[j]).join('')
 const extras=['日石山土','口木月水','花石青田','土言木月','言中日山'][i]
 bank=mode===0&&level===4&&q===holes[3]?[...q.bank]:mixed(mode===0?q.bank:answer+extras,level*17+mode)
 let offset=0
 given=new Set()
 partsList=mode===1?q.map(([char,parts,shape,meaning,reading,preset=[]])=>{
  const indices=[...parts].map(()=>offset++)
  for(const j of preset)given.add(indices[j])
  return {char,shape,meaning,reading,indices}
 }):[]
}
// The arrow touches the answer in fill-ins and the final letter in a chain.
function segment([x,y],[u,v],arrow,start,end){
 const dx=Math.sign(u-x),dy=Math.sign(v-y)
 const a=x+dx*start,b=y+dy*start,c=u-dx*end,d=v-dy*end
 if(!arrow)return `<path stroke="#52776b" stroke-width="8" d="M${a} ${b} L${c} ${d}"/>`
 const color='#125947'
 const length=Math.min(24,Math.hypot(c-a,d-b)*.78)
 const baseX=c-dx*length,baseY=d-dy*length
 return `<path stroke="${color}" stroke-width="8" d="M${a} ${b} L${baseX+dx} ${baseY+dy}"/>`+
  `<path fill="${color}" d="M${c} ${d} L${baseX+dy*17} ${baseY-dx*17} l${-dy*34} ${dx*34}Z"/>`
}
function holeBoard(field){
 const cells=new Map(),paths=[]
 const related=new Set(),beats=new Map()
 const complete=state.letters.join('')===answer
 let beat=0
 let w=0,h=0
 const point=(x,y)=>[x*140+70,y*140+70]
 for(const [x,y,s,v] of q.bands){
  let prev
  const activeBand=!complete&&s.includes(String(state.focus))
  ;[...s].forEach((c,i)=>{
   const col=x+(v?0:i),row=y+(v?i:0),id=col+','+row
   w=Math.max(w,col+1);h=Math.max(h,row+1)
   const pos=point(col,row),input=/\d/.test(c)
   if(prev)paths.push(segment(prev.pos,pos,input||prev.input,prev.input?62:47,input?64:49))
   if(activeBand)related.add(id)
   if(complete){
    if(!beats.has(id))beats.set(id,[])
    beats.get(id).push(beat)
   }
   cells.set(id,{col,row,c})
   prev={pos,input}
  })
  beat++
 }
 const tiles=[...cells.values()].map(({col,row,c})=>
  '<div class="band-cell'+(related.has(col+','+row)?' related':'')+'" style="grid-area:'+(row+1)+' / '+(col+1)+'">'+
  (beats.get(col+','+row)||[]).map(n=>'<i aria-hidden="true" style="--beat:'+n+'"></i>').join('')+
  (/\d/.test(c)?field(+c):'<span>'+c+'</span>')+'</div>').join('')
 return '<div class="k-cross" style="--w:'+w+';--h:'+h+'"><svg aria-hidden="true" viewBox="0 0 '+w*140+' '+h*140+'">'+paths.join('')+'</svg>'+tiles+'</div>'
}
function routeBoard(field,correct){
 // Leave a gutter between perpendicular word cards at a shared letter.
 const pitch=correct?172:150,pad=correct?37:56
 const width=Math.max(...q.xy.map(v=>v[0]))*pitch+pad*2,height=Math.max(...q.xy.map(v=>v[1]))*pitch+pad*2
 const pos=j=>q.xy[j].map(v=>v*pitch+pad)
 const joints=new Set(q.words.flat().filter(j=>q.words.filter(w=>w.includes(j)).length>1))
 const middle=new Set(q.words.flatMap(w=>w.slice(1,-1)))
 const edge=j=>middle.has(j)?39:52
 const edges=q.words.map(word=>word.slice(1).map((b,i)=>{
  const a=word[i]
  return segment(pos(a),pos(b),i===word.length-2,edge(a),edge(b)+3)
 }).join('')).join('')
 const nodes=[...q.nodes].map((c,j)=>{
  const [x,y]=pos(j),i=q.open.indexOf(j)
  return '<div class="k-node'+(joints.has(j)?' joint':middle.has(j)?' middle':'')+'" style="left:'+100*x/width+'%;top:'+100*y/height+'%">'+(i<0?'<span>'+c+'</span>':field(i))+'</div>'
 }).join('')
 const layoutWidth=width-2*pad,layoutHeight=height-2*pad
 const originalW=layoutWidth/pitch*150+112,originalH=layoutHeight/pitch*150+112
 return '<div class="k-route" style="--w:'+originalW+';--h:'+originalH+'"><svg class="'+(correct?'words-finished':'')+'" viewBox="0 0 '+width+' '+height+'">'+
  (correct?completedWords(pos,joints):edges)+'</svg>'+(correct?'':nodes)+'</div>'
}
function completedWords(pos,joints){
 const colors=['#9a382e','#24689d','#007658','#8051a0','#a3550e','#245395','#b0305c','#287477']
 // Keep each word on its original path. At a bend use the longer leg.
 const links=[]
 const cards=q.words.map(word=>{
  const points=word.map(pos)
  const [x,y]=points[0],[u,v]=points.at(-1)
  const vertical=Math.abs(y-v)>Math.abs(x-u)
  const axis=vertical?1:0
  const longest=points.slice(1).reduce((best,p,i)=>Math.abs(p[axis]-points[i][axis])>best.len?{len:Math.abs(p[axis]-points[i][axis]),p}:best,{len:0})
  const cross=longest.p[1-axis]
  const center=(points[0][axis]+points.at(-1)[axis])/2
  const step=52
  const length=step*(word.length-1)+56
  const [cx,cy]=vertical?[cross,center]:[center,cross]
  const w=vertical?56:length,h=vertical?length:56
  for(const j of [word[0],word.at(-1)]){
   if(!joints.has(j))continue
   const [a,b]=pos(j)
   links.push('<path d="M'+a+' '+b+(vertical?' H'+cx+' V'+cy:' V'+cy+' H'+cx)+'"/>')
  }
  const letters=word.map((j,k)=>{
   const offset=step*(k-(word.length-1)/2)
   const color=joints.has(j)?colors[[...joints].indexOf(j)%colors.length]:'#203c35'
   return '<text dominant-baseline="central" x="'+(cx+(vertical?0:offset))+'" y="'+(cy+(vertical?offset:0))+'" fill="'+color+'" data-source="'+j+'">'+q.nodes[j]+'</text>'
  }).join('')
  return '<g class="word-card"><rect x="'+(cx-w/2)+'" y="'+(cy-h/2)+'" width="'+w+'" height="'+h+'" rx="12" fill="#fffef9" stroke="#8fb5a7" stroke-width="2"/>'+letters+'</g>'
 }).join('')
 return '<g class="word-links" stroke="#799f90" stroke-width="4" stroke-linecap="round" fill="none">'+links.join('')+'</g>'+cards
}
function assemble(field,newly){
 return '<div class="k-build '+(q.length===2?'pair':'')+'">'+partsList.map(({char,meaning,shape,indices},n)=>{
  const done=settled(indices),flash=done&&newly===n
  const pieces=indices.map(i=>field(i)).join('')
  return '<div class="k-item"><div class="k-meaning">'+meaning+'</div><div class="k-form '+shape+(done?' fixed':'')+(flash?' merge':'')+'">'+pieces+(done?'<strong>'+char+'</strong>':'')+'</div></div>'
 }).join('')+'</div>'
}
let partsList=[],given=new Set()
const settled=ids=>ids.every(i=>state.letters[i]===answer[i])
function buildStep(j){
 const n=partsList.findIndex(item=>item.indices.includes(j))
 const ids=partsList[n].indices,done=settled(ids)
 if(done){undos=[];redos=[]}
 const next=partsList.slice(n+1).concat(partsList.slice(0,n)).find(item=>!settled(item.indices))
 const group=done?next?.indices:ids
 state.focus=group?.find(i=>!state.letters[i])??group?.find(i=>state.letters[i]!==answer[i])??j
 message('');kanji(done?n:-1,j);actions()
}
function kanji(newly=-1,placed=-1){
 const {letters,focus}=state,full=letters.every(Boolean)
 const correct=full&&letters.join('')===answer
 const field=i=>{
  const set=mode===1&&partsList.find(item=>item.indices.includes(i))
  const fixed=set&&(given.has(i)||settled(set.indices))
  const bad=(set?set.indices.every(j=>letters[j]):full)&&letters[i]!==answer[i]
  const glyph=set&&letters[i]?'<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet"><text x="50" y="51" dominant-baseline="central" text-anchor="middle" font-size="91" fill="currentColor">'+letters[i]+'</text></svg>':letters[i]
  return '<button class="k-field'+(given.has(i)?' given':'')+(bad?' bad':'')+(!fixed&&!correct&&focus===i?' current':'')+(placed===i?' placed':'')+'" style="--i:'+i+'" data-do="slot'+i+'" aria-pressed="'+(focus===i)+'" aria-label="入力欄'+(i+1)+' '+(letters[i]||'空欄')+(bad?' 誤り':'')+'" '+(fixed?'disabled':'')+'>'+glyph+'</button>'
 }
 let content=''
 const oldNodes=mode===2&&correct?[...document.querySelectorAll('.k-node')].map(e=>e.getBoundingClientRect()):[]
 if(!mode)content=holeBoard(field)
 else if(mode===1)content=assemble(field,newly)
 else content=routeBoard(field,correct)
 $('.stage').innerHTML='<div class="k-board'+(correct?' complete':'')+'">'+content+'</div>'
 const cols=Math.ceil(bank.length/Math.ceil(bank.length/8))
 $('#tools').innerHTML='<div class="k-bank" style="--cols:'+cols+'">'+bank.map(c=>button(c,'pick'+c,mode!==1&&letters.includes(c)?'taken':'')).join('')+'</div>'
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(const field of document.querySelectorAll('.merge .k-field')){
   const box=field.getBoundingClientRect(),form=field.parentElement.getBoundingClientRect()
   field.style.setProperty('--dx',(form.x+form.width/2-box.x-box.width/2)+'px')
   field.style.setProperty('--dy',(form.y+form.height/2-box.y-box.height/2)+'px')
  }
  for(const el of document.querySelectorAll('.words-finished text')){
   const from=oldNodes[el.dataset.source],to=el.getBoundingClientRect()
   if(!from)continue
   const dx=from.x+from.width/2-to.x-to.width/2,dy=from.y+from.height/2-to.y-to.height/2
   const scale=el.getScreenCTM().a
   el.animate([{transform:'translate('+dx/scale+'px,'+dy/scale+'px)'},{transform:'translate(0,0)'}],{duration:780,easing:'ease-in-out',fill:'both'})
  }
 }
 if(correct)finish()
 else {
  if(!Expansion.trial)save()
  if(full&&mode!==1)message('赤い文字を見直しましょう','alert')
 }
}
function selectField(i){
 if(given.has(i))return
 if(mode===1&&partsList.some(t=>t.indices.includes(i)&&settled(t.indices)))return
 if(i===state.focus&&state.letters[i]){
  remember();state.letters[i]=''
 }else if(mode!==1&&state.letters[i]&&state.letters[state.focus]&&state.swapping){
  remember()
  const j=state.focus
  ;[state.letters[j],state.letters[i]]=[state.letters[i],state.letters[j]]
  state.swapping=false;state.focus=i;message('');kanji();actions();return
 }
 state.focus=i;state.swapping=!!state.letters[i]
 message('');kanji();actions()
}
function choose(c){
 const {letters,focus}=state
 if(given.has(focus)||!bank.includes(c)||mode!==1&&letters.includes(c))return
 Expansion.record('playing',initialHints-hints)
 remember();letters[focus]=c;state.swapping=false
 if(mode===1)return buildStep(focus)
 const order=range(letters.length).map(i=>(focus+1+i)%letters.length)
 state.focus=order.find(i=>!letters[i])??order.find(i=>letters[i]!==answer[i])??focus
 message('');kanji();actions()
}
function kanjiHint(){
 const {letters}=state
 let j=state.focus
 if(letters[j]===answer[j])j=letters.findIndex((c,i)=>c!==answer[i])
 if(j<0)return
 state.focus=j;state.swapping=false
 const group=mode===1&&partsList.find(t=>t.indices.includes(j))
 const readShown=group&&group.indices.some(i=>state.steps[i])
 const step=state.steps[j]||(readShown?1:0)
 if(!step){
  state.steps[j]=1;kanji()
  const clue=mode===0?q.tips[j]:mode===2?q.clues[j]:'読みは「'+partsList.find(t=>t.indices.includes(j)).reading+'」です'
  message(clue,'tip');return
 }
 if(mode!==0&&step===1){
  state.steps[j]=2;kanji()
  if(mode===1){
   $('[data-do="pick'+answer[j]+'"]').classList.add('suggested')
   message('光っている部品を入れてみましょう','tip')
  }else message('読みは「'+q.read.split(' ')[j]+'」です','tip')
  return
 }
 if(mode===1){hints--;choose(answer[j]);return}
 remember()
 const old=letters.indexOf(answer[j])
 if(old>=0)letters[old]=letters[j]
 letters[j]=answer[j];hints--
 state.focus=letters.findIndex(c=>!c)
 if(state.focus<0)state.focus=Math.max(0,letters.findIndex((c,i)=>c!==answer[i]))
 message('');kanji();actions()
}
// Colour logic
function runs(s){
 return (s.match(/([1-4])\1*/g)||[]).map(t=>'<b style="background:'+colors[t[0]]+';color:'+(t[0]==='4'?'#382900':'white')+'">'+t.length+'</b>').join('')||'0'
}
function paint(){
 const grid=q[1],w=grid[0].length,h=grid.length
 answer=[...grid.join('')].map(Number)
 if(!answer.includes(ink)&&ink>0)ink=answer.find(Boolean)
 if(PlayUI.explain(kind,mode,level))$('#rule').textContent='違う色は続けて塗れます'
 $('.stage').innerHTML='<div class="picture '+(level===5?'dense':'')+'" style="--w:'+w+';--h:'+h+'"><span></span>'+range(w).map(x=>'<div class="top">'+runs(grid.map(r=>r[x]).join(''))+'</div>').join('')+grid.map((row,y)=>'<div class="side">'+runs(row)+'</div>'+range(w).map(x=>'<button data-cell="'+(y*w+x)+'" aria-label="'+(y+1)+'行'+(x+1)+'列"></button>').join('')).join('')+'</div>'
 const gridEl=$('.picture')
 const maxRuns=selector=>Math.max(...[...gridEl.querySelectorAll(selector)].map(e=>e.children.length))
 const top=maxRuns('.top'),side=maxRuns('.side')
 const size=Math.min(4.15,90/Math.max(w+side*1.6,h+top*1.6)/1.42)
 gridEl.style.cssText+=';--head:'+(top*size*1.43+1.8)+'%;--side:'+(side*size*1.43+1.8)+'%;font-size:min('+size+'cqmin,26px)'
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
function track(){
 if(!Expansion.trial&&!won){Expansion.record('playing',initialHints-hints);save()}
}
function checkPaint(){
 track()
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
 track()
 const connected=state.every((a,k)=>a.length>1&&end(a[0])===k&&end(a.at(-1))===k&&a[0]!==a.at(-1))
 if(connected&&state.flat().length===q.paths.flat().length&&new Set(state.flat()).size===25-(q.walls?.length||0))finish()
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
if(!Expansion.allowed(kind))location.replace('../')
else{
 let m=group.mode||0
 if(!Expansion.allowed(kind,m))m=0
 if(isK&&!Expansion.trial&&!PlayUI.hasStock(kind,m)){
  m=[0,1,2].find(i=>Expansion.allowed(kind,i)&&PlayUI.hasStock(kind,i))??m
 }
 const l=group.levels?.[m]||1
 start(m,Expansion.trial?l:Expansion.next(kind,m,l))
}
