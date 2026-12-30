'use strict';
const {catalog,solved,range}=Puzzles,S=PuzzleStore;
catalog.nankuro.newBadge=false;
for(const k of ['skeleton','wordsearch'])catalog[k]={id:k,name:'ことば遊び',theme:'wordplay',newBadge:k==='skeleton',levels:range(WP_LEVELS).map(i=>String(i+1)),get:(i,l)=>WordplayBank[k][l]?.[i]||null,count:l=>WordplayBank[k][l]?.length||0};
if(PlayUI.enabled){
 const original=catalog.wordsearch.get;
 catalog.wordsearch.get=(i,l)=>{
  const p=original(i,l);
  if(!p||p.n<=12)return p;
  const [grid,paths]=compactSearch[i];
  return {...p,n:12,rows:12,solution:[...grid],words:p.words.map((w,j)=>({...w,cells:paths[j]}))};
 };
}
const mix=KanjiMix.install(catalog,{cross:KanjiCross,nankuro:KanjiNankuro,...KanjiWordplay});
const root=document.querySelector('#main'),status=document.querySelector('#status');
const headerHome=document.querySelector('#home'),footer=document.querySelector('#game-footer');
const APP_VERSION=document.querySelector('meta[name="app-version"]')?.content||'';
let versionRequest=null;
async function checkForUpdate(){
 if(!APP_VERSION||view!=='home'||modal)return false;
 if(versionRequest)return versionRequest;
 versionRequest=(async()=>{
  try{
   const controller=new AbortController(),limit=setTimeout(()=>controller.abort(),2200);
   let response;
   try{response=await fetch('version.json?check='+Date.now(),{cache:'no-store',signal:controller.signal});}
   finally{clearTimeout(limit);}
   if(!response.ok)return false;
   const info=await response.json();
   if(view==='home'&&!modal&&typeof info.version==='string'&&/^[a-z0-9]{8,20}$/i.test(info.version)&&info.version!==APP_VERSION){
    const url=new URL('./',location.href);url.searchParams.set('v',info.version);
    location.replace(url.href);
    return true;
   }
  }catch{/* Offline play should work unchanged. */}
  return false;
 })();
 try{return await versionRequest;}finally{versionRequest=null;}
}
let storage;try{storage=localStorage}catch{}
const squareTestEnabled=()=>PlayUI.enabled;
const testRepo={
 getItem:key=>storage.getItem('trial/'+key),
 setItem:(key,value)=>storage.setItem('trial/'+key,value)
};
const repo=S.localRepo(PlayUI.enabled?testRepo:storage,()=>status.textContent='保存できません。終了すると進行状況が消えます。');
// Transfer saved game progress once from the previous temporary URL.
// URL fragments never travel to the hosting server; remove immediately after import.
if(window.location.hash.startsWith('#transfer=')){
 try{
  const raw=decodeURIComponent(window.location.hash.slice('#transfer='.length));
  if(raw.length>350000)throw new Error('large transfer');
  const data=JSON.parse(raw);
  if(data?.v!==1||!data.slots||typeof data.slots!=='object'||!data.levels||typeof data.levels!=='object')throw new Error('invalid data');
  const old=storage?.getItem(S.KEY);
  if(!old||window.confirm('以前のURLからプレイデータを引き継ぎますか？ 現在の記録は上書きされます。')){
   storage?.setItem(S.KEY,JSON.stringify(data));
  }
 }catch(e){window.alert('データを引き継げませんでした。必要なら旧URLからもう一度お試しください。');}
 window.history.replaceState(null,'',window.location.pathname+window.location.search);
}
const state=repo.read();
// The initial comparison for returning players is against the preceding
// kana-only release. A brand-new installation starts with no notifications.
const returningPlayer=!!(state.unlockSchedule||Object.keys(state.slots).length||state.playRecords?.length);
function cardStock(k,previous=false){
 const kinds=WP_KIND(k)?['skeleton','wordsearch']:[k];
 let total=0;
 for(const kind of kinds)catalog[kind].levels.forEach((_,l)=>{
  total+=catalog[kind].count(l)-(previous?mix.length(kind,l):0);
 });
 if(k==='cross')total+=Puzzles.largeCrossBank.length;
 if(k==='nono')for(const work of LargeWorks)total+=work.puzzles.length;
 return total;
}
const stockSnapshot=previous=>Object.fromEntries(Object.keys(catalog).filter(k=>k!=='wordsearch').map(k=>[k,cardStock(k,previous)]));
if(!state.stockSeen){state.stockSeen=stockSnapshot(returningPlayer);repo.write(state);}
function markOpened(kind){
 const k=WP_KIND(kind)?'skeleton':kind;
 state.stockSeen[k]=cardStock(k);
}
// Existing installations retain unlocked levels; new ones start at 1.
state.unlockBase??=(Object.keys(state.slots||{}).length||Object.keys(state.gameStats||{}).length||state.playRecords?.length)?2:1;
state.gameStats??={};state.feedback??={};state.playRecords??=[];
const nonoMigrated=S.migrateNono(state,Puzzles.nonoMigration);
if(S.prune(state,Date.now())||nonoMigrated)repo.write(state);
let view='home',game=null,session=null,modal=null,restoreFocus=null,stroke=null;
const persist=()=>repo.write(state);
const safe=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const b=(label,action,cls='',attr='')=>`<button type="button" class="${cls}" data-a="${action}" ${attr}>${label}</button>`;
const keyOf=(k,l)=>k+':'+l;
const clears=k=>WP_KIND(k)?(state.gameStats.skeleton?.clears||0)+(state.gameStats.wordsearch?.clears||0):state.gameStats[k]?.clears||0;
const levelCap=k=>catalog[k].levels.length;
const unlockBase=k=>k==='link'||k==='nankuro'||WP_KIND(k)?1:state.unlockBase;
// Adopt the graduated schedule without relocking existing players.
if(!state.unlockSchedule){
 state.unlockSchedule=Object.fromEntries(Object.keys(catalog).map(k=>{
  const n=clears(k),level=Math.min(levelCap(k),unlockBase(k)+Math.floor(n/10));
  return [k,{level,at:n-n%10}];
 }));
 persist();
}
function unlockProgress(k){
 const cap=levelCap(k),n=clears(k),anchor=state.unlockSchedule?.[WP_KIND(k)?'skeleton':k]??{level:unlockBase(k),at:0};
 let level=Math.min(cap,Math.max(1,anchor.level)),at=anchor.at;
 while(level<cap&&n>=at+level*10){at+=level*10;level++;}
 return {level,progress:Math.max(0,n-at),need:level*10};
}
const unlocked=k=>PlayUI.enabled?levelCap(k):unlockProgress(k).level;
function largeState(){
 const q=state.largeNono??={work:0,mode:'normal',tiles:{}};
 q.tiles??={};q.work=Math.max(0,Math.min(LargeWorks.length-1,q.work||0));
 if(q.challengeDone===undefined)q.challengeDone=Math.min(10,new Set(state.playRecords.filter(r=>r.kind==='nono'&&r.difficulty===10&&r.result==='cleared'&&r.mode!=='large'&&r.puzzleSerial<10000).map(r=>r.puzzleSerial)).size);
 return q;
}
const largeReady=()=>PlayUI.enabled||unlocked('nono')===10&&largeState().challengeDone>=10;
const largeKey=(w,i)=>w+':'+i;
const largeSolved=(w,i)=>largeState().tiles[largeKey(w,i)]?.finished==='solved';
const workDone=w=>LargeWorks[w].puzzles.every((_,i)=>largeSolved(w,i));
function largeTileSlot(w,i){
 return largeState().tiles[largeKey(w,i)]??={serial:10000+w*100+i,data:null,moves:[],redos:[],notes:[],ms:0,hintsUsed:0,finished:null};
}
// A replaced tile keeps its old art if a device began it before this release.
function largeRevision(w,i){
 const p=LargeWorks[w].puzzles[i],s=largeState().tiles[largeKey(w,i)];
 if(!p.legacy)return 1;
 if(s?.artRevision===1||(!s?.artRevision&&(s?.finished||s?.data||s?.playKey||s?.moves?.length)))return 1;
 return 2;
}
function largePuzzle(w,i){
 const p=LargeWorks[w].puzzles[i];return p.legacy&&largeRevision(w,i)===1?p.legacy:p;
}
function largeFullCells(p){
 const w=p.width||p.n,h=p.height||p.n,rows=p.rows.map(r=>r.length===1&&r[0]===w),cols=p.cols.map(c=>c.length===1&&c[0]===h);
 return p.solution.map((_,i)=>rows[Math.floor(i/w)]||cols[i%w]?1:0);
}
function normalizeLargeData(data){
 if(!data)return null;
 return data.map((v,i)=>game.largeFixed[i]?1:v);
}
function largeFixedCell(i){return !!(game?.large&&game.largeFixed?.[i]);}
function beginLarge(w=largeState().work,i=null){
 if(!largeReady())return;
 if(view==='play')pause();
 markOpened('nono');
 const q=largeState();q.work=w;q.mode='large';
 const s=i===null?{moves:[],redos:[],notes:[],hintsUsed:0}:largeTileSlot(w,i),p=i===null?null:largePuzzle(w,i);
 if(p)s.artRevision=largeRevision(w,i);
 game={k:'nono',l:9,large:true,work:w,tile:i,s,p,largeFixed:p?largeFullCells(p):[],ink:1,selected:0,hintMark:-1,hintText:'',unlockNew:0,showResult:false};
 if(p&&s.data&&!s.finished)s.data=normalizeLargeData(s.data);
 view='play';modal=null;session={touched:false,last:null};
 // A tile containing only forced filled lines is already logically solved.
 if(p&&!s.finished&&p.solution.every((v,j)=>!v||game.largeFixed[j])){
  s.data=[...game.largeFixed];if(finishCheck())return;
 }
 persist();render();
}
const crossThemes=[...new Set(Puzzles.largeCrossBank.map(p=>p.theme))];
const crossQuestions=t=>Puzzles.largeCrossBank.filter(p=>p.theme===crossThemes[t]);
function crossState(){
 const q=state.largeCross??={theme:0,mode:'normal',slots:{}};
 q.slots??={};q.theme=Math.max(0,Math.min(crossThemes.length-1,q.theme||0));
 if(q.challengeDone===undefined)q.challengeDone=Math.min(10,new Set(state.playRecords.filter(r=>r.kind==='cross'&&r.difficulty===10&&r.result==='cleared'&&r.mode!=='large'&&r.puzzleSerial<10000).map(r=>r.puzzleSerial)).size);
 return q;
}
const crossReady=()=>PlayUI.enabled||unlocked('cross')===10&&crossState().challengeDone>=10;
const crossSlotKey=(t,i)=>t+':'+i;
const crossDone=(t,i)=>!!crossState().slots[crossSlotKey(t,i)]?.finished;
const crossRemaining=t=>crossQuestions(t).filter((_,i)=>!crossDone(t,i)).length;
function beginCrossLarge(t=crossState().theme){
 if(!crossReady()||!crossThemes[t])return;
 if(view==='play')pause();
 markOpened('cross');
 const q=crossState();q.theme=t;q.mode='large';
 const i=crossQuestions(t).findIndex((_,i)=>!crossDone(t,i));
 const p=crossQuestions(t)[i]||null;
 const s=p?(q.slots[crossSlotKey(t,i)]??={serial:20000+t*1000+i,data:null,notes:[],moves:[],redos:[],ms:0,hintsUsed:0,hintStage:{},crossHintSeen:{},finished:null}):{moves:[],redos:[],notes:[],hintsUsed:0};
 game={k:'cross',l:9,p,s,crossLarge:true,crossTheme:t,crossIndex:i,themePicking:!p,selected:p?p.words[0].cells[0]:-1,word:0,ink:1,hintMark:-1,hintText:'',showCompleted:false,clueDirection:p?p.words[0].dir:'both'};
 view='play';modal=null;session={touched:false,last:null};persist();render();
}
function enterCrossLarge(){const t=crossState().theme,next=crossThemes.findIndex((_,i)=>crossRemaining(i));beginCrossLarge(crossRemaining(t)||next<0?t:next);}
function openCross(){if(crossReady()&&crossState().mode==='large')enterCrossLarge();else begin('cross',levelOf('cross'));}
function nextCrossLarge(){
 const t=game.crossTheme;
 if(crossRemaining(t)){beginCrossLarge(t);return;}
 for(let j=1;j<crossThemes.length;j++){const n=(t+j)%crossThemes.length;if(crossRemaining(n)){beginCrossLarge(n);return;}}
 beginCrossLarge(t);
}
function crossThemeChoices(){
 return '<div class="cross-theme-slot"><div class="cross-theme-current"><div class="difficulty-caption">テーマ</div><strong>'+safe(crossThemes[game.crossTheme])+'</strong><span>残り '+crossRemaining(game.crossTheme)+' 問</span></div>'+b('テーマ選択','theme-open','cross-theme-button')+'</div>';
}
function crossThemeScreen(){
 return '<section class="cross-theme-screen"><div class="cross-theme-screen-head"><h2>テーマ選択</h2>'+b('戻る','theme-close','cross-theme-button',game.p?'':'disabled')+'</div><div class="cross-theme-grid">'+crossThemes.map((t,i)=>{
 const ready=crossRemaining(i)>0,selected=i===game.crossTheme;
 return b('<span class="theme-title">'+safe(t)+(selected?' <span class="theme-check">✓</span>':'')+'</span><span class="theme-remaining">残り '+crossRemaining(i)+' 問</span>','theme:'+i,'cross-theme-card'+(selected?' theme-active':'')+(!ready?' theme-empty':''),(ready?'':'disabled')+' aria-pressed="'+selected+'"');
 }).join('')+'</div></section>';
}
function openNono(){if(largeReady()&&largeState().mode==='large')beginLarge();else begin('nono',levelOf('nono'));}
const tilePicCache=new Map();
function largeTilePic(w,i){
 const key=largeKey(w,i)+':'+largeRevision(w,i);if(tilePicCache.has(key))return tilePicCache.get(key);
 const t=largePuzzle(w,i),canvas=document.createElement('canvas');
 canvas.width=t.width;canvas.height=t.height;const ctx=canvas.getContext('2d');
 for(let j=0;j<t.solution.length;j++){ctx.fillStyle=t.colors[j];ctx.fillRect(j%t.width,Math.floor(j/t.width),1,1);}
 const url=canvas.toDataURL();tilePicCache.set(key,url);return url;
}
const levelOf=k=>Math.min(Math.max(0,state.levels[WP_KIND(k)?'skeleton':k]??0),unlocked(k)-1);
const available=(k,l,serial)=>Number.isInteger(l)&&serial>=0&&serial<catalog[k].count(l);
const firstNono=l=>{const skip=new Set(state.nonoDone?.[l]||[]);return range(catalog.nono.count(l)).find(i=>!skip.has(i))??catalog.nono.count(l);};
const peekSerial=(k,l)=>state.slots[keyOf(k,l)]?.serial??(k==='nono'?(state.nonoPending?.[l]?.[0]?.serial??firstNono(l)):0);
function remainingCount(k,l){
 const s=state.slots[keyOf(k,l)],count=catalog[k].count(l);
 if(k!=='nono')return Math.max(0,count-peekSerial(k,l)-(s?.finished?1:0));
 if(!s?.finished&&!available(k,l,peekSerial(k,l)))return 0;
 const done=new Set(state.nonoDone?.[l]||[]);
 if(s?.finished)done.add(s.serial);
 return range(count).filter(i=>!done.has(i)).length;
}
const hasUnanswered=(k,l)=>remainingCount(k,l)>0;
const playableLevels=k=>range(unlocked(k)).filter(l=>hasUnanswered(k,l));
// A home card represents all of its modes, not just the selected difficulty.
function homeHasQuestions(k){
 if(WP_KIND(k))return ['skeleton','wordsearch'].some(m=>playableLevels(m).length>0);
 if(playableLevels(k).length)return true;
 if(k==='nono'&&largeReady())return LargeWorks.some((_,w)=>!workDone(w));
 if(k==='cross'&&crossReady())return crossThemes.some((_,t)=>crossRemaining(t)>0);
 return false;
}
const hintLimit=(l,k=game?.k)=>PlayUI.enabled&&k==='link'&&game?.p?.ends?game.p.ends.length-1:WP_KIND(k)?3:game?.large?3:k==='cross'?5+2*l:k==='nankuro'?(l<2?1:l<5?2:3):3+l;
function slot(k,l){
 const s=state.slots[keyOf(k,l)]??=(k==='nono'&&state.nonoPending?.[l]?.length?state.nonoPending[l].shift():{serial:k==='nono'?firstNono(l):0,data:null,moves:[],ms:0});
 s.moves??=[];s.redos??=[];s.notes??=[];s.hintsUsed??=0;s.hintStage??={};s.finished??=null;
 return s;
}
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
const iconBtn=(name,action,title,{disabled=false,count=null}={})=>
 b(svg(name)+(count===null?'':`<span class="count-badge">${count}</span>`),action,'icon-btn',`aria-label="${title}" title="${title}" ${disabled?'disabled':''}`);
const bigIcon=k=>{
 if(k==='skeleton'){
  const chars='あいろはにみかんこすたねももきすいかとらさくまるめ';
  return '<span class="card-preview wordplay-icon" aria-hidden="true">'+[...chars].map((c,i)=>'<span class="preview-cell '+([5,6,7,15,16,17].includes(i)?'hl':'')+'">'+c+'</span>').join('')+'</span>';
 }
 if(k==='nankuro'){
  const content=['#','3な','3な','6','9さ','6','1つ','#','4','#','#','7ま','1つ','#','10あ','#','1つ','2','6','9さ','6','5り','#','8も','5り'];
  return '<span class="card-preview preview-nankuro" aria-hidden="true">'+content.map(v=>v==='#'?'<span class="preview-cell blocked"></span>':'<span class="preview-cell"><small>'+v.match(/^\d+/)[0]+'</small><span>'+v.replace(/^\d+/,'')+'</span></span>').join('')+'</span>';
 }
 if(k==='link')return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="7" y="7" width="86" height="86" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/>${range(4).map(i=>`<path d="M${7+(i+1)*86/5} 7V93M7 ${7+(i+1)*86/5}H93" stroke="currentColor" opacity=".25"/>`).join('')}<path d="M16 16H50V33H84" fill="none" stroke="#9270a6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 50H33V84H84" fill="none" stroke="#488278" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${[[16,16,1,'#9270a6'],[84,33,1,'#9270a6'],[16,50,2,'#488278'],[84,84,2,'#488278']].map(([x,y,n,c])=>`<circle cx="${x}" cy="${y}" r="8" fill="${c}"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="bold" fill="white">${n}</text>`).join('')}</svg>`;
 if(k==='sudoku'){
  const entries=new Map([[1,7],[22,2],[42,9],[65,5],[80,4]]);
  return `<span class="card-preview preview-sudoku" aria-hidden="true">${range(81).map(i=>
   `<span class="preview-cell ${i%9===2||i%9===5?'block-right':''} ${Math.floor(i/9)%9===2||Math.floor(i/9)%9===5?'block-bottom':''}">${entries.get(i)||''}</span>`
  ).join('')}</span>`;
 }
 if(k==='cross'){
  const entries=new Map([[1,'さ'],[2,'く'],[3,'ら'],[7,'つ'],[12,'み'],[17,'れ']]);
  const open=new Set([1,2,3,7,10,11,12,13,14,17,21,22,23]);
  return `<span class="card-preview preview-cross" aria-hidden="true">${range(25).map(i=>
   `<span class="preview-cell ${open.has(i)?'':'blocked'}">${entries.get(i)||''}</span>`
  ).join('')}</span>`;
 }
 return `<svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
 <rect x="7" y="7" width="86" height="86"/>
 ${range(4).map(i=>`<path d="M${7+(i+1)*86/5} 7V93M7 ${7+(i+1)*86/5}H93" opacity=".4"/>`).join('')}
 <path d="M41 24h17v17H41zM24 41h52v17H24zM24 59h17v17H24zM58 59h18v17H58z" fill="currentColor" stroke="none"/></svg>`;
};
function begin(k,l){
 if(view==='play')pause();
 const lv=Math.min(Math.max(0,l),unlocked(k)-1);
 state.levels[k]=lv;if(WP_KIND(k)){state.levels.skeleton=lv;state.levels.wordsearch=lv;state.wordplayMode=k;}if(k==='nono')largeState().mode='normal';if(k==='cross')crossState().mode='normal';
 markOpened(k);
 const s=slot(k,lv),p=catalog[k].get(s.serial,lv,s);
 game={k,l:lv,s,p,selected:p?(k==='sudoku'?p.givens.findIndex(v=>!v):(k==='cross'||k==='skeleton')?p.words[0].cells[0]:k==='nankuro'?p.number.findIndex((id,i)=>id&&!p.givens[i]&&!s.nkLocked?.[id]):0):-1,word:0,ink:1,highlightDigit:0,hintMark:-1,hintText:'',unlockNew:0,showCompleted:false,clueDirection:k==='cross'&&p?.words.length>6?p.words[0].dir:'both'};
 view='play';modal=null;session={touched:false,last:null};
 persist();render();
}
function pause(){
 if(game&&session?.touched&&!game.s.finished){S.activity(state,'pause',game.k,Date.now());recordPlay('paused');persist();}
 session=null;
}
function navigate(to){
 if(view==='play')pause();
 view=to;game=null;modal=null;render();if(to==='home')void checkForUpdate();
}
function values(){
 if(!game)return [];
 if(WP_KIND(game.k))return wpValues();
 if(game.large&&game.p)return game.s.data??game.largeFixed;
 return game.s.data??(game.k==='sudoku'?game.p.givens:game.k==='nankuro'?nkInitial():game.k==='link'?game.p.ends.map(()=>[]):Array(game.p.solution.length).fill(0));
}
// 盤面操作を始めた時点から、同じ問題の進行状況を1件に集約して記録する。
function recordPlay(result='playing'){
 if(!game)return null;
 const {k,l,s}=game,now=Date.now();
 const serial=mix.recordId(s);
 s.playKey??=k+':'+l+':'+serial+':'+now;
 let rec=state.playRecords.find(x=>x.id===s.playKey);
 if(!rec){
  rec={id:s.playKey,kind:k,difficulty:l+1,puzzleSerial:serial,startedAt:now,updatedAt:now,elapsedMs:0,hintsUsed:0,result:'playing'};
  if(WP_KIND(k))rec.mode=k;
  if(game.large)Object.assign(rec,{mode:'large',work:game.work+1,tile:game.tile+1});
  if(game.crossLarge)Object.assign(rec,{mode:'large',theme:crossThemes[game.crossTheme]});
  state.playRecords.push(rec);
 }
 rec.updatedAt=now;rec.elapsedMs=s.ms||0;rec.hintsUsed=s.hintsUsed||0;rec.result=result;
 if(result==='cleared'||result==='abandoned')rec.finishedAt=now;
 if(state.playRecords.length>1200)state.playRecords=state.playRecords.slice(-1200);
 return rec;
}
function activity(initial){
 if(!session)session={touched:false,last:null};
 const t=Date.now(),gap=session.last===null?0:t-session.last;
 if(!session.touched)S.activity(state,initial?'start':'resume',game.k,t);
 if(gap>=0&&gap<=S.MAX_GAP)game.s.ms+=gap;
 S.activity(state,'touch',game.k,t,gap);
 session.touched=true;session.last=t;
 recordPlay();
}
function snapshot(){
 return {data:game.s.data?[...game.s.data]:null,notes:[...game.s.notes]};
}
function savedMove(before,after){
 const s=game.s;s.moves.push({before,after});if(s.moves.length>(game.large?30:game.crossLarge?60:200))s.moves.shift();s.redos=[];
}
function finishCheck(){
 const {p,k,s,l}=game;
 if(s.finished||!s.data||!(WP_KIND(k)?wpSolved(p,s.data,k):solved(p,s.data,k)))return false;
 s.finished='solved';
 state.gameStats[k]??={clears:0};
 const levelBefore=unlocked(k);
 state.gameStats[k].clears++;
 if(k==='nono'&&!game.large&&l===9&&levelBefore===10){const q=largeState(),before=q.challengeDone;q.challengeDone=Math.min(10,before+1);if(before<10&&q.challengeDone===10)game.largeJustUnlocked=true;}
 if(k==='cross'&&!game.crossLarge&&l===9&&levelBefore===10){const q=crossState(),before=q.challengeDone;q.challengeDone=Math.min(10,before+1);if(before<10&&q.challengeDone===10)game.largeJustUnlocked=true;}
 if(game.crossLarge){s.moves=[];s.redos=[];s.notes=[];}
 if(game.large){game.showResult=true;s.moves=[];s.redos=[];s.notes=[];s.data=null;}
 if(unlocked(k)>levelBefore)game.unlockNew=unlocked(k);
 S.activity(state,'clear',k,Date.now(),s.ms);
 recordPlay('cleared');persist();render();void sendDailyRecords();return true;
}
function nkInitial(){const {p,s}=game;return p.number.map((id,i)=>p.givens[i]||s.nkLocked?.[id]||0);}
const nkFixed=id=>!!(game.p.given[id]||game.s.nkLocked?.[id]);
const nkCode=()=>game.p.number[game.selected];
function nkNormalize(data){
 const {p,s}=game;const a=data?[...data]:nkInitial(),locks={...p.given,...s.nkLocked};
 for(let i=0;i<a.length;i++){const id=p.number[i];if(!id){a[i]=0;continue;}if(locks[id])a[i]=locks[id];else if(Object.values(locks).includes(a[i]))a[i]=0;}
 return a;
}
function nkCheckFull(){if(game.p.number.every((id,i)=>!id||values()[i]))game.s.nkChecked=true;}
function nkSet(v){
 const {p,s}=game,id=nkCode();if(!id||nkFixed(id)||s.finished){render();return;}
 game.nkHintCell=null;
 const locks={...p.given,...s.nkLocked};
 if(v&&Object.entries(locks).some(([k,c])=>+k!==id&&c===v)){
  // A fixed base kana can be composed into a different kana without changing the fixed value.
  if(Object.keys(kanaCycles).some(type=>kanaNext(type,v))){game.nkPending=v;render();}
  else {game.nkPending=null;render();}
  return;
 }
 game.nkPending=null;
 const a=values(),before=snapshot();let next=a.map((c,i)=>p.number[i]===id?v:v&&c===v&&!nkFixed(p.number[i])?0:c);
 if(next.every((c,i)=>c===a[i])){render();return;}
 s.data=next;nkCheckFull();activity(before.data===null);savedMove(before,snapshot());
 if(finishCheck())return;persist();render();
}
function nkHint(){
 const {p,s}=game,id=nkCode(),i=game.selected;if(!id)return;
 game.nkPending=null;s.nkHintSeen??={};
 if(p.kanji){
  const stage=s.nkHintSeen[i]||0;
  if(stage<2||nkFixed(id)||s.hintsUsed>=hintLimit(game.l)||game.nkHintCell!==i){
   s.nkHintSeen[i]=Math.min(2,stage+1);game.nkHintCell=i;
   activity(s.data===null);persist();render();return;
  }
 }else if(!s.nkHintSeen[i]||nkFixed(id)||s.hintsUsed>=hintLimit(game.l)){
  s.nkHintSeen[i]=true;game.nkHintCell=i;activity(s.data===null);persist();render();return;
 }
 const c=p.solution[i];game.nkHintCell=null;
 const before=snapshot(),a=values();
 s.nkLocked??={};s.nkLocked[id]=c;
 s.data=a.map((v,j)=>p.number[j]===id?c:v===c?0:v);
 s.hintsUsed++;nkCheckFull();activity(before.data===null);
 // Locks are irreversible; normalize all undo/redo snapshots when applying them.
 if(finishCheck())return;persist();render();
}
function updateCell(i,v,{note=false}={}){
 const {p,s,k}=game;
 if(s.finished||i<0||i>=p.solution.length||p.solution[i]===null||p.givens?.[i]||largeFixedCell(i))return;
 const a=values(),old=a[i],mask=s.notes[i]||0;
 const before=snapshot();
 if(note){
  if(k!=='sudoku'||old||v<1||v>9)return;
  s.notes[i]=mask^(1<<(v-1));
 }else{
  if(old===v&&!mask)return;
  if(!s.data)s.data=[...a];
  s.data[i]=v;
  if(k==='sudoku'){
   s.notes[i]=0;
   // Remove only this digit from peers; retain other candidates and the undo snapshot.
   if(v&&!sudokuConflict(s.data,i)){
    const bit=1<<(v-1);
    for(const j of range(81))if(j!==i&&!s.data[j]&&(s.notes[j]&bit)&&sudokuPeer(i,j))s.notes[j]&=~bit;
   }
  }
 }
 activity(before.data===null);
 savedMove(before,snapshot());
 game.highlightDigit=0;
 if(finishCheck())return;
 if(k==='cross'){
  const current=p.words[game.word],cells=current.cells,pos=cells.indexOf(i),aNow=values();
  if(wordCorrect(current,aNow,p)){
   let nextWord=p.words.findIndex(w=>w.dir===current.dir&&!wordCorrect(w,aNow,p));
   if(nextWord<0)nextWord=p.words.findIndex(w=>!wordCorrect(w,aNow,p));
   if(nextWord>=0){
    game.word=nextWord;
    if(p.words.length>6)game.clueDirection=p.words[nextWord].dir;
    game.selected=p.words[nextWord].cells.find(j=>!aNow[j])??p.words[nextWord].cells[0];
    restoreFocus='cell:'+game.selected;
   }
  }else if(v&&pos>=0&&(PlayUI.enabled||pos+1<cells.length)){game.selected=PlayUI.enabled?(cells.slice(pos+1).concat(cells.slice(0,pos)).find(j=>!aNow[j])??i):cells[pos+1];restoreFocus='cell:'+game.selected;}
 }
 persist();render();
}
function applySnapshot(snapshot){
 const s=game.s;s.data=game.k==='nankuro'?nkNormalize(snapshot.data):snapshot.data?[...snapshot.data]:null;s.notes=[...snapshot.notes];if(game.large)s.data=normalizeLargeData(s.data);if(game.k==='nankuro'){game.nkPending=null;nkCheckFull();}
}
function undo(){
 const s=game.s;if(s.finished||!s.moves.length)return;
 let m=s.moves.pop();
 if(Array.isArray(m)){
  const [i,old]=m,prev=snapshot();const next=snapshot();
  if(!next.data)next.data=[...values()];
  next.data[i]=old;m={before:next,after:prev};
 }
 s.redos.push(m);applySnapshot(m.before);game.kanaTarget=null;game.linkSelected=null;
 game.hintText='';game.wpHintOpen=false;activity(false);if(game.k==='nankuro'&&finishCheck())return;persist();render();
}
function redo(){
 const s=game.s;if(s.finished||!s.redos.length)return;
 const m=s.redos.pop();s.moves.push(m);applySnapshot(m.after);game.kanaTarget=null;game.linkSelected=null;
 game.wpHintOpen=false;activity(false);if(finishCheck())return;persist();render();
}
function changed(){
 const {s,p,k}=game;
 if(k==='link')return !!s.data?.some(path=>path.length>1);
 return !!s.notes.some(Boolean)||!!s.data?.some((v,i)=>v!==(k==='sudoku'?p.givens[i]:0));
}
function restart(){
 const {s,k,p}=game;if(s.playKey)recordPlay('restarted');s.data=null;s.notes=[];s.moves=[];s.redos=[];s.hintsUsed=0;s.hintStage={};s.crossHintSeen={};delete s.nkLocked;delete s.nkHintSeen;delete s.nkChecked;delete s.wpHintTarget;game.wpHintOpen=false;s.finished=null;s.ms=0;s.playKey=null;
 game.nkPending=null;game.nkHintCell=null;game.hintText='';game.hintMark=-1;game.highlightDigit=0;game.kanaTarget=null;game.linkSelected=null;game.nonoFocus=-1;
 game.word=0;if(k==='cross')game.clueDirection=p.words.length>6?p.words[0].dir:'both';
 game.selected=k==='sudoku'?p.givens.findIndex(v=>!v):(k==='cross'||k==='skeleton')?p.words[0].cells[0]:k==='nankuro'?p.number.findIndex((id,i)=>id&&!p.givens[i]):0;
 session={touched:false,last:null};persist();render();
}
function abandon(){
 if(game.large){const w=game.work;recordPlay('paused');beginLarge(w);return;}
 if(game.crossLarge){pause();game.themePicking=true;render();return;}
 const s=game.s;s.finished='abandoned';game.hintText='';recordPlay('abandoned');persist();render();
}
function next(){
 const {k,l,s}=game;
 if(game.large){beginLarge(game.work);return;}
 if(game.crossLarge){nextCrossLarge();return;}
 if(k==='nono'){const done=((state.nonoDone??={})[l]??=[]);if(!done.includes(s.serial))done.push(s.serial);delete state.slots[keyOf(k,l)];persist();begin(k,l);return;}
 mix.advance(s);s.data=null;s.notes=[];s.moves=[];s.redos=[];s.hintsUsed=0;s.hintStage={};s.crossHintSeen={};delete s.nkLocked;delete s.nkHintSeen;delete s.nkChecked;delete s.wpHintTarget;game.wpHintOpen=false;s.finished=null;s.ms=0;s.playKey=null;
 persist();begin(k,l);
}
function select(i){
 if(game.s.finished)return;
 if(game.k==='sudoku'){
  const n=game.p.givens[i];
  game.highlightDigit=n&&(game.highlightDigit!==n||game.selected!==i)?n:0;
 }else if(game.k==='cross'){
  game.kanaTarget=null;
  const options=game.p.words.flatMap((w,j)=>w.cells.includes(i)?[j]:[]);
  if(!options.length)return;
  if(!options.includes(game.word))game.word=options[0];
  else if(game.selected===i&&options.length>1)game.word=options.find(j=>j!==game.word);
  if(game.p.words.length>6)game.clueDirection=game.p.words[game.word].dir;
 }
 game.selected=i;render();
}
function sudokuPeer(i,j){
 const r=Math.floor(i/9),c=i%9,rr=Math.floor(j/9),cc=j%9;
 return r===rr||c===cc||(Math.floor(r/3)===Math.floor(rr/3)&&Math.floor(c/3)===Math.floor(cc/3));
}
function sudokuConflict(a,i){
 const v=a[i];if(!v)return false;
 return range(81).some(j=>j!==i&&a[j]===v&&sudokuPeer(i,j));
}

// 「確定しているマス」からヒントを選ぶための、行・列候補照合
function lineRuns(arr){const result=[];let n=0;for(const v of [...arr,0]){if(v)n++;else if(n){result.push(n);n=0;}}return result;}
function nextNonogramHint(){
 const p=game.p,a=values(),w=p.width||p.n,h=p.height||p.n;
 const forced=[];
 function scan(count,lines,idx){
  for(let r=0;r<count;r++){
   const ids=idx(r),req=lines[r];
   const possibles=[];
   const cells=Array(ids.length).fill(0);
   function placements(j,start){
    if(j===req.length){if(ids.every((id,k)=>a[id]===0||a[id]===1+Number(cells[k]===0)))possibles.push([...cells]);return;}
    const tail=req.slice(j+1).reduce((n,v)=>n+v+1,0);
    for(let pos=start;pos+req[j]+tail<=ids.length;pos++){
     cells.fill(1,pos,pos+req[j]);placements(j+1,pos+req[j]+1);cells.fill(0,pos,pos+req[j]);
    }
   }
   placements(0,0);
   if(!possibles.length)continue;
   for(let j=0;j<ids.length;j++){
    const id=ids[j];
    if(a[id]===0&&possibles.every(v=>v[j]===possibles[0][j]))forced.push([id,possibles[0][j]?1:2]);
   }
  }
 }
 scan(h,p.rows,r=>range(w).map(c=>r*w+c));
 scan(w,p.cols,c=>range(h).map(r=>r*w+c));
 const usable=forced.filter(([i,v])=>a[i]!==v);
 const best=usable.find(([,v])=>v===1)||usable[0];
 if(best)return best;
 // 誤入力で矛盾したときも先へ進めるよう、正解との違いを一つ修正
 const wrong=range(a.length).find(i=>(a[i]===1?1:0)!==p.solution[i]&&a[i]!==0);
 if(wrong!==undefined)return [wrong,p.solution[wrong]===1?1:2];
 const empty=range(a.length).find(i=>!a[i]);
 return empty===undefined?null:[empty,p.solution[empty]===1?1:2];
}
function hint(){
 if(!game||!game.p||game.k==='sudoku'||game.s.finished)return;
 const s=game.s;
 if(WP_KIND(game.k)){wpHint();return;}
 if(game.k==='nankuro'){nkHint();return;}
 if(game.k==='cross'){
  const w=game.p.words[game.word];s.crossHintSeen??={};
  if(!s.crossHintSeen[game.word]){
   s.crossHintSeen[game.word]=true;game.hintText='';activity(s.data===null);persist();render();return;
  }
  if(wordCorrect(w,values(),game.p)){render();return;}
  if(s.crossHintSeen[game.word]!==2){
   if(game.p.kanji){
    s.crossHintSeen[game.word]=2;game.hintText='';
    activity(s.data===null);persist();render();return;
   }
   // Reveal exactly one still-incorrect cell, even if it is not the first letter.
   const a=values(),i=w.cells.find(i=>a[i]!==game.p.solution[i]),before=snapshot();
   s.crossHintSeen[game.word]=2;
   if(!s.data)s.data=[...a];
   s.data[i]=game.p.solution[i];game.hintText='一文字を入れました。';
   savedMove(before,snapshot());activity(before.data===null);
   if(finishCheck())return;
   persist();render();return;
  }
  if(s.hintsUsed>=hintLimit(game.l)){game.hintText='答えの表示回数は残っていません。';render();return;}
  if(PlayUI.enabled){revealCrossAnswer(game.word);return;}
  modal={step:'cross-answer',word:game.word};render();return;
 }
 if(s.hintsUsed>=hintLimit(game.l))return;
 if(game.k==='link'){linkHint();return;}
 if(game.k==='nono'){
  const move=nextNonogramHint();if(!move)return;
  s.hintsUsed++;game.hintMark=move[0];game.nonoFocus=move[0];recordPlay();
  updateCell(move[0],move[1]);return;
 }
}
function revealCrossAnswer(word){
 if(!game||game.k!=='cross'||game.s.finished||!game.p||game.s.hintsUsed>=hintLimit(game.l)){render();return;}
 const w=game.p.words[word];if(!w||wordCorrect(w,values(),game.p)){render();return;}
 const s=game.s,before=snapshot();
 if(!s.data)s.data=[...values()];
 for(const i of w.cells)s.data[i]=game.p.solution[i];
 s.hintsUsed++;game.hintText='';savedMove(before,snapshot());activity(before.data===null);
 if(finishCheck())return;
 persist();render();
}
function handleModal(action){
 if(action==='cancel'){modal=null;render();return;}
 if(action==='reset'){modal={step:'select'};render();return;}
 if(action==='restart'||action==='abandon'){modal={step:'confirm',action};render();return;}
 if(action==='confirm'){
  const job=modal?.action;modal=null;
  if(job==='restart')restart();
  else if(job==='abandon')abandon();
 }
}
const colorPalettes={
 '小さな家':['#cf775e','#dfbd80','#729b79'],'角砂糖':['#d6c6af','#9aabaf','#e6d8ba'],
 'マグカップ':['#567f9b','#d4a569','#6d9a8a'],'菱模様':['#7e81ae','#ba86a6','#d9b379'],
 '小さな木':['#6d9d6a','#529282','#a87550'],'小さなヨット':['#568aad','#dbc184','#bd795f'],
 '山並み':['#6d96a3','#7c9d86','#aeb7c2'],'手さげかばん':['#b87e6a','#dfae7a','#7b9f8d'],
 '水差し':['#6e9eaa','#65889e','#c4a26d']
};
function cellPaint(p,i){
 if(p.colors?.[i])return p.colors[i];
 if(PlayUI.enabled&&p.title==='小さなヨット')return i>=35?'#bc6045':i%7===3?'#9b652f':'#357cae';
 const palette=colorPalettes[p.title]||['#648d9e','#b4a36a','#7da681'];
 const w=p.width||p.n,row=Math.floor(i/w);
 return palette[Math.min(palette.length-1,Math.floor(row/Math.max(1,(p.height||p.n)/palette.length)))];
}
const barProgress=k=>{const q=unlockProgress(k);return `<span class="progress-line"><span style="width:${Math.min(100,q.progress/q.need*100)}%"></span></span>`;};
function squareTestCard(){
 if(!squareTestEnabled())return '';
 return '<button type="button" class="game-card square-test" data-a="square-test" aria-label="四角わけ"><span class="card-art"><svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" fill="#fffdf5"/><path d="M28 6V94M50 6V94M72 6V94M6 28H94M6 50H94M6 72H94" stroke="#94b8ac"/><path d="M6 6H94V94H6ZM28 6V72M72 6V72M28 50H72M6 72H94" stroke="currentColor" stroke-width="3" fill="none"/><g font-size="17" text-anchor="middle" fill="currentColor" font-weight="bold"><text x="17" y="46">3</text><text x="39" y="24">4</text><text x="83" y="68">3</text><text x="61" y="68">2</text><text x="61" y="90">4</text></g></svg></span><span class="card-content"><span class="card-label">四角わけ</span><span class="card-foot"><span class="clear-score">クリア <strong>'+PlayUI.score('square')+'</strong> 回</span><span class="card-arrow" aria-hidden="true">→</span></span></span></button>';
}
function kanjiTestCard(){
 if(!squareTestEnabled())return '';
 return b('<span class="card-art"><span class="kmark">花</span></span><span class="card-content"><span class="card-label">漢字パズル</span><span class="card-foot"><span class="clear-score">クリア <strong>'+PlayUI.score('kanji')+'</strong> 回</span><span class="card-arrow">→</span></span></span>','sample:kanji','game-card kanji-test');
}
function overview(){
 return `<section class="cards" aria-label="パズルを選ぶ">${Object.values(catalog).filter(p=>p.id!=='wordsearch').map(p=>{
 const total=clears(p.id)+PlayUI.score(p.id);
 const waiting=!homeHasQuestions(p.id);
 const added=!waiting&&cardStock(p.id)>state.stockSeen[p.id];
 const notice=waiting?'問題待ち':added?'追加あり':'';
 return `<button type="button" class="game-card ${p.theme}" data-a="open:${p.id}" aria-label="${p.name} クリア${total}回${notice?' '+notice:''}">
 <span class="card-art">${bigIcon(p.id)}${p.newBadge?'<span class="card-new">New!</span>':''}${notice?'<span class="'+(added?'card-added':'card-wait')+(p.newBadge?' with-new':'')+'">'+notice+'</span>':''}</span>
 <span class="card-content"><span class="card-label">${p.name}</span>
 <span class="card-foot"><span class="clear-score">クリア <strong>${total}</strong> 回</span><span class="card-arrow" aria-hidden="true">→</span></span>
 </span></button>`;
 }).join('')}${squareTestCard()}${kanjiTestCard()}</section>`;
}
function headerInfo(){
 const k=game.k,l=game.l,levelNow=unlocked(k),cap=levelCap(k),large=!!game.large,crossLarge=!!game.crossLarge,ext=(k==='nono'||k==='cross')&&levelNow===10,modeReady=ext&&(k==='cross'?crossReady():largeReady()),modeDone=ext?(k==='cross'?crossState().challengeDone:largeState().challengeDone):0,states=range(cap).map(i=>({i,locked:i>=levelNow,empty:i<levelNow&&!hasUnanswered(k,i)}));
 const remaining=remainingCount(k,l);
 const levelButtons=states.map(({i,locked,empty})=>{
  const n=i+1,selected=l===i;
  return b(`<span>${n}</span>${locked?`<span class="lock-mini">${svg('lock',16)}</span>`:empty?'<span class="level-empty-mark" aria-hidden="true">−</span>':''}`,'level:'+i,
  'level-choice'+(locked?' locked':empty?' exhausted':'')+(selected?' active':''),
  `aria-label="難易度${n}${locked?' 未開放':empty?' 問題なし':''}" aria-pressed="${selected}" ${locked?'disabled':''}`);
 }).join('');
 const extra=PlayUI.enabled&&['link','nono'].includes(k);
 const mode=extra?(k==='link'?PlayUI.modes(['通常','しかけ'],0,['data-a="mode:normal"','data-a="sample:link"']):
  PlayUI.modes(['通常','大作','カラー'],large?1:0,['data-a="mode:normal"','data-a="mode:large"','data-a="sample:nono"'])):WP_KIND(k)?wpModeButtons(k):ext?(modeReady?'<div class="large-mode"><div class="difficulty-caption">モード</div><div class="mode-segment">'+b('通常','mode:normal',large||crossLarge?'':'active','aria-pressed="'+!(large||crossLarge)+'"')+b('大作','mode:large',large||crossLarge?'active':'','aria-pressed="'+(large||crossLarge)+'"')+'</div></div>':'<div class="large-mode mission-mode"><div class="large-mission"><span>難易度10をあと'+(10-modeDone)+'回</span><span>クリアで大作モード</span></div></div>'):'';
 const choices=crossLarge?crossThemeChoices():large?'<div class="levels-panel two-level-rows work-panel"><div class="difficulty-caption">作品選択</div><div class="level-choices work-choices">'+LargeWorks.map((_,i)=>b(String(i+1),'work:'+i,'level-choice work-choice'+(i===game.work?' active':'')+(workDone(i)?' work-done':''),'aria-pressed="'+(i===game.work)+'" aria-label="作品'+(i+1)+(workDone(i)?' 完成':'')+'"')).join('')+'</div></div>':'<div class="levels-panel'+(cap>5?' two-level-rows':'')+'"><div class="difficulty-caption">難易度<span class="'+(remaining?'level-remaining':'level-empty-guide')+'">'+(remaining?'残り '+remaining+' 問':'− 問題なし')+'</span></div><div class="level-choices" aria-label="難易度を選ぶ">'+levelButtons+'</div></div>';
 if(PlayUI.enabled){
  const left=crossLarge?crossRemaining(game.crossTheme):large?LargeWorks[game.work].puzzles.filter((_,i)=>!largeSolved(game.work,i)).length:remaining;
  return PlayUI.heading(crossLarge?'クロスワード':catalog[k].name,clears(k)+PlayUI.score(k),mode,choices,left);
 }
 return `<section class="game-mast${WP_KIND(k)?' wordplay-mast':''}${ext?' nono-extended'+(k==='cross'?' cross-extended':''):''}">
 <div class="mast-identity"><div class="game-heading">
 <div class="game-name"><span class="game-category">${k==='sudoku'?'数字':k==='nono'?'絵をつくる':k==='link'?'線をつなぐ':game.p?.kanji?'漢字':safe(crossLarge||WP_KIND(k)?'ことば':game.p?.theme||'ことば')}</span><h1>${crossLarge?'クロスワード':catalog[k].name}</h1></div>
 <div class="achievement"><strong>クリア ${clears(k)+PlayUI.score(k)} 回</strong>${levelNow===levelCap(k)?'<span>全難易度 開放済み</span>':'<span>次の開放 '+unlockProgress(k).progress+' / '+unlockProgress(k).need+'</span>'+barProgress(k)}</div>
 </div></div>
 ${mode}${choices}
 </section>`;
}
function actionFooter(){
 footer.hidden=false;
 if(view!=='play'||!game){
  const date=new Date().toLocaleDateString('ja-JP',{month:'numeric',day:'numeric',weekday:'short'});
  if(PlayUI.enabled){
   const gear='<svg aria-hidden="true" width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="3.4"/><path d="M'+range(8).flatMap(i=>[[-.5,8],[-.27,8],[-.19,10.5],[.19,10.5],[.27,8]].map(([d,r])=>{
    const a=(i+d)*Math.PI/4;return (12+r*Math.cos(a)).toFixed(2)+' '+(12+r*Math.sin(a)).toFixed(2);
   })).join('L')+'Z"/></svg>';
   footer.innerHTML='<div class="home-footer-inner"><span class="home-footer-date">'+date+'</span>'+b(gear,'home-settings','header-reload','aria-label="設定"')+'</div>';
   return;
  }
  footer.innerHTML=`<div class="home-footer-inner"><span class="home-footer-date">${date}</span>${b('<span aria-hidden="true">⚄</span> おまかせ','random','random-play')}${b('設定','home-settings','home-data-reset','aria-label="設定"')}</div>`;
  return;
 }
 if(useClearBar()){
  const title=game.k==='nono'&&!game.large?safe(game.p.displayTitle||game.p.title):'';
  const note=game.largeJustUnlocked?'大作モード開放！':game.unlockNew===10&&['cross','nono'].includes(game.k)?
   ((game.k==='nono'?largeReady():crossReady())?'難易度10・大作開放！':'難易度10開放！ 10回クリアで大作へ'):
   game.unlockNew?'難易度 '+game.unlockNew+' 開放！':'';
  footer.innerHTML=`<div class="clear-bar">${b(svg('home',32),'home','bar-home','aria-label="ホーム"')}
   <div role="status"><strong>クリア！</strong>${title?'<span class="art-title">'+title+'</span>':''}${note?'<small>'+note+'</small>':''}</div>
   ${b(game.large?'区画選択へ':'次の問題へ','next','bar-next')}</div>`;
  return;
 }
 const locked=!!game.s.finished||!!game.themePicking,preparing=!game.p;
 const hintControl=game.k==='sudoku'?iconBtn('hint','hint','ヒントはありません',{disabled:true}):
  iconBtn('hint','hint','ヒントを使う',{disabled:locked||preparing||(game.k!=='cross'&&game.k!=='nankuro'&&game.k!=='wordsearch'&&!game.p?.kanji&&game.s.hintsUsed>=hintLimit(game.l)),count:Math.max(0,hintLimit(game.l)-game.s.hintsUsed)});
 footer.innerHTML=`<div class="bottom-actions">
 ${iconBtn('home','home','メニューへ')}
 ${iconBtn('undo','undo','戻す',{disabled:locked||preparing||!game.s.moves.length})}
 ${iconBtn('redo','redo','進む',{disabled:locked||preparing||!game.s.redos.length})}
 ${hintControl}
 ${iconBtn('reset','reset','最初から・諦める',{disabled:locked||preparing})}
 </div>`;
}
function sudokuBoard(){
 const a=values(),p=game.p,s=game.s,review=!!s.finished;
 const board=`<div class="sudoku-board" role="grid" aria-label="ナンプレの盤面">${range(81).map(i=>{
  const orig=p.givens[i],v=a[i],wrong=review&&v!==p.solution[i],digit=wrong?p.solution[i]:v,notes=s.notes[i]||0;
  const classes=['sq',orig?'fixed':'player',!review&&game.selected===i?'picked':'',
   !review&&game.highlightDigit&&v===game.highlightDigit?'same':'',
   !review&&sudokuConflict(a,i)?'conflict':'',
   review&&wrong?'answer-red':'',
   i%9===2||i%9===5?'strong-right':'',
   Math.floor(i/9)%9===2||Math.floor(i/9)%9===5?'strong-bottom':''].join(' ');
  const contents=digit?`<span class="big-number">${digit}</span>`:notes?`<span class="mini9">${range(9).map(j=>`<span class="memo-number ${!review&&((notes&(1<<j))&&range(81).some(other=>other!==i&&a[other]===j+1&&(Math.floor(other/9)===Math.floor(i/9)||other%9===i%9||(Math.floor(Math.floor(other/9)/3)===Math.floor(Math.floor(i/9)/3)&&Math.floor((other%9)/3)===Math.floor((i%9)/3)))))?'conflict-note':''}">${notes&(1<<j)?j+1:''}</span>`).join('')}</span>`:'';
  return b(contents,'cell:'+i,classes,`aria-label="${Math.floor(i/9)+1}行${i%9+1}列 ${digit||'空欄'}${orig?'固定':notes?'メモあり':''}" ${review?'disabled':''}`);
 }).join('')}</div>`;
 if(review&&!useClearBar())return `<section class="board-wrap sudoku-alone">${board}</section>`;
 const placed=Array(10).fill(0);
 for(const v of a)if(v)placed[v]++;
 const usedClass=j=>placed[j+1]>=9?' digit-placed':'';
 const memoKeys=range(9).map(j=>b(`<span class="nine-key">${range(9).map(q=>`<span>${q===j?j+1:''}</span>`).join('')}</span>`,'note:'+(j+1),'number-key memo-key'+usedClass(j),`aria-label="メモ ${j+1}"`)).join('');
 const numberKeys=range(9).map(j=>b(j+1,'key:'+(j+1),'number-key normal-key'+usedClass(j),`aria-label="数字 ${j+1}"`)).join('');
 return `<div class="sudoku-area"><section class="board-wrap">${board}</section>
 <section class="input-dock" aria-label="数字とメモの入力">
 <div class="number-pad" aria-label="メモ入力">${memoKeys}</div>
 <div class="eraser-wrap">${b('<span class="erase-mark" aria-hidden="true">✕</span>','key:0','erase-button', 'aria-label="消す" title="消す"')}</div>
 <div class="number-pad" aria-label="数字入力">${numberKeys}</div></section></div>`;
}
function refreshNonoGuides(){
 if(game?.k!=='nono'||!game.p||game.s.finished)return;
 const p=game.p,w=p.width||p.n,h=p.height||p.n,a=values(),i=game.nonoFocus??-1;
 const row=i<0?-1:Math.floor(i/w),col=i<0?-1:i%w;
 const matches=(cells,clue)=>String(lineRuns(cells.map(v=>v===1)))===String(clue);
 root.querySelectorAll('.row-clue').forEach((el,r)=>{
  el.classList.toggle('clue-met',matches(a.slice(r*w,r*w+w),p.rows[r]));
  el.classList.toggle('line-focus',r===row);
 });
 root.querySelectorAll('.column-clue').forEach((el,c)=>{
  el.classList.toggle('clue-met',matches(range(h).map(r=>a[r*w+c]),p.cols[c]));
  el.classList.toggle('line-focus',c===col);
 });
 root.querySelectorAll('.nono-cell').forEach(el=>{
  const j=Number(el.dataset.i);
  el.classList.toggle('line-focus',Math.floor(j/w)===row||j%w===col);
 });
}
function nonoBoard(){
 const p=game.p,s=game.s,w=p.width||p.n,h=p.height||p.n,a=values(),review=!!s.finished;
 const clues=`<span class="nono-corner"></span>${p.cols.map((line,col)=>`<span class="column-clue" aria-label="${col+1}列 ${line.join('、')||0}">${(line.length?line:[0]).map(x=>`<span>${x}</span>`).join('')}</span>`).join('')}`;
 const rows=p.rows.map((line,row)=>{
  const label=`<span class="row-clue" aria-label="${row+1}行 ${line.join('、')||0}">${(line.length?line:[0]).map(n=>`<span>${n}</span>`).join('')}</span>`;
  const cells=range(w).map(col=>{
   const i=row*w+col,filled=review?!!p.solution[i]:a[i]===1,marked=!review&&a[i]===2;
   const fixed=!review&&largeFixedCell(i);
   const color=review&&filled?`style="--picture-color:${cellPaint(p,i)}"`:'';
   return b(marked?'×':'','cell:'+i,
    'nono-cell'+((col+1)%5===0&&col+1<w?' nono-block-right':'')+((row+1)%5===0&&row+1<h?' nono-block-bottom':'')+(filled?' painted':'')+(marked?' crossed':'')+(review&&filled?' picture-pixel':'')+(fixed?' nono-prefilled':'')+(game.hintMark===i?' hint-focus':''),
    `data-i="${i}" aria-label="${row+1}行${col+1}列 ${fixed?'確定済み':filled?'ぬり':marked?'バツ':'空欄'}" ${color} ${fixed?'aria-disabled="true"':''} ${review?'disabled':''}`);
  }).join('');
  return label+cells;
 }).join('');
 const rowDepth=Math.max(1,...p.rows.map(r=>r.reduce((n,x)=>n+String(x).length,0)*9+Math.max(0,r.length-1)*2+7)),colDepth=Math.max(1,...p.cols.map(r=>r.length));
 const dense=w>12||h>12||rowDepth>48||colDepth>2||p.rows.some(r=>r.length>2);
 const layoutVars=`--nono-left:${Math.max(48,rowDepth)}px;--nono-top:${Math.max(48,colDepth*17+6)}px;--nono-ratio:${w/h};--nono-max:${w>12||h>12?660:535}px`;
 const grid=`<div class="nono-grid" style="--nono-columns:${w+1};--nono-width:${w}" role="group" aria-label="イラストロジックの盤面">${clues}${rows}</div>`;

 const switcher=`<div class="ink-switch" role="group" aria-label="塗り方"><button type="button" class="ink-option ${game.ink===1?'is-active':''}" data-a="ink:1" aria-label="塗る" aria-pressed="${game.ink===1}"><span class="paint-icon"></span></button>
 <button type="button" class="ink-option ${game.ink===2?'is-active':''}" data-a="ink:2" aria-label="バツ" aria-pressed="${game.ink===2}"><span class="x-icon">×</span></button></div>`;
 const extra=game.large?'<div class="large-tile-heading"><strong>'+safe(workDone(game.work)?LargeWorks[game.work].title:'作品 '+(game.work+1))+'</strong><span>区画 '+(game.tile+1)+' / '+LargeWorks[game.work].puzzles.length+'</span></div>':'';
 const controls=game.large?'<div class="large-play-controls">'+b('‹ 区画選択へ','tiles','large-back')+switcher+'</div>':switcher;
 return `<div class="nonogram-area ${review?(useClearBar()?'test-cleared':'review-mode'):''} ${dense?'dense-nono':''} ${game.large?'large-puzzle':''}" style="${layoutVars}">${extra}<div class="nono-board-panel"><div class="nono-scroll">${grid}</div></div>${controls}</div>`;
}
// Fixed ten-column Japanese syllabary, read vertically, with optional extra characters.
const gojuon=[
 ['あ','か','さ','た','な','は','ま','や','ら','わ'],
 ['い','き','し','ち','に','ひ','み','ー','り','を'],
 ['う','く','す','つ','ぬ','ふ','む','ゆ','る','ん'],
 ['え','け','せ','て','ね','へ','め',null,'れ','@voice'],
 ['お','こ','そ','と','の','ほ','も','よ','ろ','@small']
];
const kanaCycles={
 voice:['かが','きぎ','くぐ','けげ','こご','さざ','しじ','すず','せぜ','そぞ','ただ','ちぢ','つづ','てで','とど','はばぱ','ひびぴ','ふぶぷ','へべぺ','ほぼぽ','うゔ'],
 small:['あぁ','いぃ','うぅ','えぇ','おぉ','つっ','やゃ','ゆゅ','よょ','わゎ','かゕ','けゖ']
};
function kanaBase(ch){for(const groups of Object.values(kanaCycles))for(const g of groups)if(g.includes(ch))return g[0];return ch;}
function kanaNext(type,ch){if(!ch||typeof ch!=='string')return null;const g=kanaCycles[type]?.find(v=>v.includes(ch));return g?g[(g.indexOf(ch)+1)%g.length]:null;}
const kanaTransformInfo={voice:['゛゜','濁点・半濁点'],small:['小','小文字']};
function wordCorrect(w,a,p){return w.cells.every(i=>a[i]===p.solution[i]);}
function kanjiKeyboard(p,review,locked=new Set(),used=new Set()){
 // Keep every key in place, including given and previously used letters.
 const letters=[...new Set(p.solution.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ja'));
 const rows=Math.ceil(letters.length/10),cols=Math.ceil(letters.length/rows);
 const keys=letters.map(ch=>{
  const fixed=locked.has(ch),entered=used.has(ch);
  const tag=fixed?' 固定':entered?' 使用中':'';
  return b(safe(ch),'key:'+ch,'kana-key kanji-key'+(fixed?' fixed-letter':entered?' used-letter':''),
   'aria-label="'+safe(ch)+tag+'" '+(review||fixed?'disabled':''));
 }).join('');
 return '<section class="cross-keyboard kanji-keyboard" aria-label="漢字の候補">'+
  '<div class="cross-keybar"><strong>漢字入力</strong>'+b('✕ 消去','key:0','cross-erase','aria-label="文字を消す" '+(review?'disabled':''))+'</div>'+
  '<div class="kanji-tray" style="--key-cols:'+cols+'">'+keys+'</div></section>';
}
function nankuroBoard(){
 const {p,s}=game,a=values(),review=!!s.finished,id=nkCode(),locks={...p.given,...s.nkLocked},lockedChars=new Set(Object.values(locks)),used=new Set(a.filter(Boolean));
 const hintWords=game.nkHintCell==null?[]:p.words.filter(w=>w.cells.includes(game.nkHintCell));
 const hintCells=new Set(hintWords.flatMap(w=>w.cells));
 const cells=p.number.map((num,i)=>{
  if(!num)return '<span class="nk-block" aria-hidden="true"></span>';
  const fixed=nkFixed(num),v=review?p.solution[i]:num===id&&game.nkPending?game.nkPending:a[i],wrong=(review&&s.finished==='abandoned'||s.nkChecked)&&a[i]&&a[i]!==p.solution[i]&&!fixed;
  return b('<span class="nk-number">'+num+'</span><span class="nk-letter">'+(v?safe(v):'')+'</span>','cell:'+i,'nk-cell'+(fixed?' given':'')+(!review&&num===id?' same':'')+(!review&&i===game.selected?' picked':'')+(!fixed&&v?' entered':'')+(wrong?' nk-wrong':'')+(hintCells.has(i)?' nk-hint-target':''),'aria-label="番号'+num+' '+(v?safe(v):'空欄')+(fixed?' 固定':'')+'" '+(review?'disabled':''));
 }).join('');
 const alphabet=p.kanji?'':gojuon.flat().map(ch=>{
  if(!ch)return '<span class="kana-placeholder" aria-hidden="true"></span>';
  if(ch.startsWith('@')){const type=ch.slice(1),[label,name]=kanaTransformInfo[type],enabled=!nkFixed(id)&&!!kanaNext(type,game.nkPending||a[game.selected]);return b(label,'kana-transform:'+type,'kana-key kana-special'+(!enabled?' unused':''),'aria-label="'+name+'" '+(review||!enabled?'disabled':''));}
  return b(safe(ch),'key:'+ch,'kana-key'+(ch==='ー'?' kana-special':'')+(lockedChars.has(ch)?' fixed-letter':used.has(ch)?' used-letter':''),'aria-label="'+ch+'" '+(review?'disabled':''));
 }).join('');
 const showReading=p.kanji&&s.nkHintSeen?.[game.nkHintCell]===2;
 const hints=game.nkHintCell==null?'':'<aside class="nk-hint-card'+(Math.floor(game.nkHintCell/p.n)>=p.n/2?' nk-hint-top':'')+'" role="status"><div class="nk-hint-head"><strong>番号 '+p.number[game.nkHintCell]+' のヒント</strong>'+b('×','nk-hint-close','nk-hint-close','aria-label="閉じる"')+'</div>'+hintWords.map(w=>'<div class="nk-hint-row"><strong>'+(w.dir==='よこ'?'ヨコ':'タテ')+'</strong><span>'+safe(w.clue)+(showReading?'<span class="kanji-reading">読み　'+safe(w.reading)+'</span>':'')+'</span></div>').join('')+'</aside>';
 const max=p.n<=5?470:p.n<=8?520:p.n<=10?560:620;
 return '<div class="nk-area"><div class="nk-board-space"><div class="nk-board" style="--n:'+p.n+';--max:'+max+'px" role="grid" aria-label="ナンクロ盤面">'+cells+'</div>'+hints+'</div>'+(p.kanji?kanjiKeyboard(p,review,lockedChars,used):'<section class="cross-keyboard" aria-label="50音の文字入力"><div class="cross-keybar"><strong>文字入力</strong>'+b('✕ 消去','key:0','cross-erase',review?'disabled':'')+'</div><div class="kana-tray">'+alphabet+'</div></section>')+'</div>';
}
function crosswordBoard(){
 const p=game.p,s=game.s,a=values(),review=!!s.finished,used=new Set(p.solution.filter(Boolean));
 const cells=range(p.n*p.rows).map(i=>{
  if(p.solution[i]===null)return '<span class="sq cross-block" aria-hidden="true"></span>';
  const start=p.words.find(w=>w.cells[0]===i),isWrong=review&&a[i]!==p.solution[i];
  const v=isWrong?p.solution[i]:a[i];
  return b(`${start?`<span class="word-no">${start.label.split(' ')[1]}</span>`:''}${v||''}`,'cell:'+i,
  'sq cross-cell'+(game.selected===i&&!review?' picked':'')+(p.words[game.word].cells.includes(i)&&!review?' in-word':'')+(isWrong?' answer-red':''),
  `aria-label="${Math.floor(i/p.n)+1}行${i%p.n+1}列 ${v||'空欄'}" ${review?'disabled':''}`);
 }).join('');
 const puzzle=`<div class="cross-board" style="--cross-columns:${p.n};--cross-rows:${p.rows}" role="group" aria-label="クロスワード盤面">${cells}</div>`;
 const all=p.words.map((w,i)=>({w,i,correct:wordCorrect(w,a,p)}));
 const done=all.filter(({correct})=>correct);
 const row=({w,i,correct})=>b(`<span class="clue-label">${safe(w.label)}</span><span class="clue-text">${safe(w.clue)}${!review&&!correct&&i===game.word&&s.crossHintSeen?.[i]?`<span class="alternate-clue" role="status">別のヒント：${safe(w.alternate)}${p.kanji&&s.crossHintSeen[i]===2?`<span class="kanji-reading">読み　${safe(w.reading)}</span>`:''}</span>`:''}</span>${correct?'<span class="solved-check" aria-label="正解">✓</span>':''}`,
  'word:'+i,'clue-row'+(i===game.word?' current':'')+(correct?' is-solved':''),
  `aria-pressed="${i===game.word}" ${review?'disabled':''}`);
 const group=(dir,label)=>`<section class="clue-group" aria-label="${label}"><h2>${label}</h2><div class="clue-list">${all.filter(({w})=>w.dir===dir).map(row).join('')||'<p class="clue-empty">問題なし</p>'}</div></section>`;
 const useTabs=p.words.length>6;
 const tabButtons=useTabs?`<div class="clue-tabs" role="group" aria-label="ヒントの方向">${[['よこ','ヨコ'],['たて','タテ']].map(([dir,label])=>b(label,'direction:'+dir,'clue-tab'+(game.clueDirection===dir?' active':''),`aria-pressed="${game.clueDirection===dir}"`)).join('')}</div>`:'';
 const clueGroups=(game.clueDirection==='both'||!useTabs?group('よこ','ヨコのヒント')+group('たて','タテのヒント'):group(game.clueDirection,game.clueDirection==='よこ'?'ヨコのヒント':'タテのヒント'));
 const completed=done.length?`<div class="clue-completed">${b(`正解済み ${done.length}問 ${game.showCompleted?'▲ 表示':'▼ たたむ'}`,'completed','completed-toggle',`aria-expanded="${game.showCompleted}"`)}</div>`:'';
 const target=game.kanaTarget??game.selected,current=a[target];
 const enabledBases=new Set([...used].map(kanaBase));
 const alphabet=p.kanji?'':gojuon.flat().map(ch=>{
  if(!ch)return '<span class="kana-placeholder" aria-hidden="true"></span>';
  if(ch.startsWith('@')){
   const type=ch.slice(1),[label,name]=kanaTransformInfo[type],enabled=!!kanaNext(type,current);
   return b(label,'kana-transform:'+type,'kana-key kana-special'+(!enabled?' unused':''),`aria-label="${name}" ${review||!enabled?'disabled':''}`);
  }
  const enabled=enabledBases.has(ch);
  return b(safe(ch),'key:'+ch,'kana-key'+(ch==='ー'?' kana-special':'')+(enabled?'':' unused'),`aria-label="${ch}" ${review||!enabled?'disabled':''}`);
 }).join('');
 const keyboard=p.kanji?kanjiKeyboard(p,review):`<section class="cross-keyboard" aria-label="50音の文字入力"><div class="cross-keybar"><strong>文字入力</strong>${b('✕ 消去','key:0','cross-erase',`aria-label="文字を消す" ${review?'disabled':''}`)}</div><div class="kana-tray">${alphabet}</div></section>`;
 return `<div class="crossword-area"><div class="cross-upper">
 <div class="cross-picture">${puzzle}</div><div class="cross-editor">${tabButtons}<div class="clue-groups">${clueGroups}</div>${completed}${game.hintText?`<p class="tip-message" role="status">${safe(game.hintText)}</p>`:''}</div>
 </div>${keyboard}</div>`;
}
const linkColors=['#a05263','#437baf','#477f61','#a36b26','#8157a0','#2a858c','#b85d30','#627180'];
const linkComplete=(p,paths,k)=>{const a=paths[k],e=p.ends[k];return a?.length>1&&e.includes(a[0])&&e.includes(a.at(-1))&&a[0]!==a.at(-1);};
const linkSame=(a,b)=>a.length===b.length&&(a.every((v,i)=>v===b[i])||a.every((v,i)=>v===b[b.length-1-i]));
function linkLines(p,paths){
 return paths.map((path,k)=>path.length<2?'':`<polyline points="${path.map(i=>[(i%p.n)+.5,(Math.floor(i/p.n))+.5].join(',')).join(' ')}" fill="none" stroke="${linkColors[k]}" stroke-width=".21" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
}
function linkBoard(){
 const {p,s}=game,n=p.n,review=!!s.finished,paths=review?p.solution:values();
 return `<section class="link-area"><svg class="link-board" viewBox="0 0 ${n} ${n}" role="img" aria-label="ナンバーリンクの盤面 ${n}×${n}">
 <rect width="${n}" height="${n}" fill="#fffefa"/>${range(n-1).map(i=>`<path d="M${i+1} 0V${n} M0 ${i+1}H${n}" stroke="#d9d3de" stroke-width=".022"/>`).join('')}
 <g class="link-lines">${linkLines(p,paths)}</g>
 ${p.ends.map((ends,k)=>ends.map(i=>`<g><circle cx="${i%n+.5}" cy="${Math.floor(i/n)+.5}" r=".34" fill="${linkColors[k]}"/><text x="${i%n+.5}" y="${Math.floor(i/n)+.66}" text-anchor="middle" dominant-baseline="alphabetic" font-family="Arial, sans-serif" font-size=".44" font-weight="700" fill="white">${k+1}</text></g>`).join('')).join('')}
 </svg><div class="link-progress" role="status">${paths.filter((_,k)=>linkComplete(p,paths,k)).length} / ${p.ends.length} 本　・　${new Set(paths.flat()).size} / ${n*n} マス</div></section>`;
}
function linkPaint(){
 const p=game.p,paths=values();const layer=root.querySelector('.link-lines');if(layer)layer.innerHTML=linkLines(p,paths);
 const counter=root.querySelector('.link-progress');if(counter)counter.textContent=paths.filter((_,k)=>linkComplete(p,paths,k)).length+' / '+p.ends.length+' 本　・　'+new Set(paths.flat()).size+' / '+p.n*p.n+' マス';
}
let linkStroke=null;
function linkCell(e,board){
 const r=board.getBoundingClientRect(),n=game.p.n,x=Math.floor((e.clientX-r.left)*n/r.width),y=Math.floor((e.clientY-r.top)*n/r.height);
 return x>=0&&x<n&&y>=0&&y<n?y*n+x:-1;
}
function linkSet(k,path){
 if(!game.s.data)game.s.data=values();
 game.s.data=[...game.s.data];game.s.data[k]=path;
}
function linkExtend(k,i){
 const p=game.p,paths=values(),path=paths[k];if(i<0||!path.length||i===path.at(-1))return false;
 if(!Puzzles.linkAdjacent(path.at(-1),i,p.n))return false;
 const existing=path.indexOf(i);if(existing>=0){linkSet(k,path.slice(0,existing+1));return true;}
 if(linkComplete(p,paths,k)||p.ends.some((end,j)=>j!==k&&end.includes(i))||paths.some((other,j)=>j!==k&&other.includes(i)))return false;
 linkSet(k,[...path,i]);return true;
}
function linkPointerDown(e){
 if(view!=='play'||game?.k!=='link'||game.s.finished||linkStroke||e.isPrimary===false)return;
 const board=e.target.closest('.link-board');if(!board)return;
 const i=linkCell(e,board);if(i<0)return;
 const p=game.p,paths=values(),endpoint=p.ends.findIndex(pair=>pair.includes(i)),existing=paths.findIndex(path=>path.includes(i));let k=endpoint>=0?endpoint:existing;
 const before=snapshot();
 if(k>=0){const path=paths[k];if(endpoint>=0){if(path.length&&path.at(-1)===i&&!linkComplete(p,paths,k)){}else linkSet(k,[i]);}else linkSet(k,path.slice(0,path.indexOf(i)+1));}
 else {k=game.linkSelected;if(!Number.isInteger(k)||!linkExtend(k,i))return;}
 e.preventDefault();game.linkSelected=k;linkStroke={id:e.pointerId,board,before,k};
 try{root.setPointerCapture(e.pointerId)}catch{}
 linkPaint();
}
function linkPointerMove(e){
 if(!linkStroke||linkStroke.id!==e.pointerId)return;e.preventDefault();
 const {k,board}=linkStroke,i=linkCell(e,board);if(i<0)return;
 const p=game.p,path=values()[k],last=path.at(-1);if(last===i)return;
 // Interpolate fast straight drags, never cross a diagonal or occupied square.
 const n=p.n,dr=Math.floor(i/n)-Math.floor(last/n),dc=i%n-last%n;
 if(dr&&dc)return;const step=dr?Math.sign(dr)*n:Math.sign(dc),count=Math.abs(dr||dc);
 for(let j=1;j<=count;j++)if(!linkExtend(k,last+j*step))break;
 linkPaint();
}
function linkPointerFinish(e){
 if(!linkStroke||linkStroke.id!==e.pointerId)return;
 e.preventDefault();const {before}=linkStroke;linkStroke=null;
 if(JSON.stringify(before.data)!==JSON.stringify(game.s.data)){
  savedMove(before,snapshot());activity(before.data===null);
  if(finishCheck())return;persist();
 }
 render();
}
function linkHint(){
 const p=game.p,paths=values(),k=p.solution.findIndex((path,i)=>!linkSame(paths[i],path));if(k<0)return;
 const before=snapshot(),path=p.solution[k],used=new Set(path);
 game.s.data=paths.map((a,j)=>j===k?[...path]:a.some(i=>used.has(i))?[]:a);
 game.s.hintsUsed++;game.linkSelected=null;savedMove(before,snapshot());activity(before.data===null);
 if(finishCheck())return;persist();render();
}
function useClearBar(){
 return game?.p&&!game.themePicking&&game.s.finished==='solved'&&(!game.large||game.showResult)&&squareTestEnabled();
}
function resultPanel(){
 if(useClearBar())return '';
 const s=game.s;if(!s.finished||(game.large&&!game.showResult))return '';
 const win=s.finished==='solved',k=game.k;
 const alert=win&&game.unlockNew?`<div class="unlock-line">✦ 難易度 ${game.unlockNew} が開放されました</div>`:'';
 const largeNotice=win&&(k==='nono'||k==='cross')&&!game.large&&!game.crossLarge?(game.largeJustUnlocked||(game.unlockNew===10&&(k==='cross'?crossReady():largeReady()))?'<div class="large-unlock-notice" role="status">大作モードが開放されました！</div>':game.unlockNew===10?'<div class="large-unlock-notice" role="status"><span>難易度10を10回クリアすると</span><span>大作モードが開放されます！</span></div>':''):'';
 const pictureName=k==='nono'&&!game.large?`<p class="completed-picture-name">${safe(game.p.displayTitle||game.p.title)}</p>`:'';
 return `<aside class="result-panel" id="result-panel" ${game.panelPos?`style="left:${game.panelPos.x}px;top:${game.panelPos.y}px;right:auto;bottom:auto;transform:none"`:''} aria-label="${win?'クリア結果':'正解の確認'}">
 <div class="result-handle" id="result-drag" aria-label="ドラッグして移動"><span class="result-grip" aria-hidden="true">⋮⋮</span><strong>${win?'クリア！':'正解はこちら'}</strong></div>
 <div class="result-body">
 ${alert}
 ${largeNotice}
 ${pictureName}
 <div class="result-actions">${PlayUI.enabled?b(svg('home',32),'home','result-home','aria-label="ホーム"'):b('ホームへ','home','result-home')}${b(game.large?'区画選択へ':'次の問題へ →','next','next-btn')}</div>
 </div></aside>`;
}
function resetModal(){
 if(!modal)return '';
 if(modal.step==='cross-answer')return `<div class="modal-backdrop" role="presentation"><section class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">答えを表示しますか？</h2><p>ヒントを1回使います。</p><div class="modal-options">${b('はい','cross-answer-yes','modal-option primary-option')}${b('いいえ','cross-answer-no','modal-option secondary-option')}</div></section></div>`;
 const first=modal.step==='select';
 return `<div class="modal-backdrop" role="presentation"><section class="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="modal-title">
 <h2 id="modal-title">${first?'この問題をどうしますか？':modal.action==='restart'?'最初からやり直しますか？':game.large?'区画選択に戻りますか？':game.crossLarge?'テーマ選択に戻りますか？':'正解を表示して終わりますか？'}</h2>
 <div class="modal-options">${first?
  b('↻ 最初から','restart','modal-option')+b(game.large?'区画選択へ戻る':game.crossLarge?'テーマ選択へ戻る':'◉ このゲームを諦める','abandon','modal-option secondary-option'):
  b(modal.action==='restart'?'最初から':game.large?'区画選択へ':game.crossLarge?'テーマ選択へ':'正解を見る','confirm','modal-option primary-option')}
 ${b('戻る','cancel','modal-cancel')}</div>
 </section></div>`;
}
const RECORD_RECEIVER='https://puzzle-biyori-records.usxusx.chatgpt.site/api/records';
const RECORD_DEVICE_KEY='puzzle-biyori/record-device',RECORD_CODE_KEY='puzzle-biyori/record-code';
let dailySend=null;
function recordCode(){try{return storage?.getItem(RECORD_CODE_KEY)||'';}catch{return '';}}
function dailyRecordOffer(){
 if(PlayUI.enabled)return;
 if(view==='home'&&!modal&&state.dailyRecordConsent==null&&recordCode())modal={step:'record-daily'};
 if(view==='home'&&!modal&&state.dailyRecordAuthFailed){state.dailyRecordAuthFailed=false;persist();modal={step:'record-reconnect'};}
}
function updateModal(){
 if(view!=='home'||!modal?.step?.startsWith('record-'))return '';
 const step=modal.step;
 let heading,content='',buttons;
 if(step==='record-daily'){
  heading='毎日、プレイ記録を送信しますか？';
  content='<p>その日の最初のクリア時に、登録済みの送信先へプレイ記録（日時、難易度、所要時間など）を1回自動送信します。設定からいつでも停止できます。</p>';
  buttons=b('はい','record-daily-yes','modal-option primary-option')+b('いいえ','record-daily-no','modal-option secondary-option');
 }else if(step==='record-code'){
  heading='登録コードを入力';
  content='<p>登録後は、その日の最初のクリア時にプレイ記録を自動送信します。登録時には送信しません。</p><input id="record-code" class="record-code-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="登録コード">';
  buttons=b('登録して自動送信を有効にする','record-code-submit','modal-option primary-option')+b('戻る','record-settings','modal-cancel');
 }else if(step==='record-reconnect'){
  heading='プレイ記録の登録コードを確認してください';
  content='<p>記録は端末に残っています。ゲームを続けられます。設定から登録コードを再登録できます。</p>';
  buttons=b('登録コードを入力','record-code-open','modal-option primary-option')+b('閉じる','record-close','modal-cancel');
 }else{
  heading='設定';
  if(PlayUI.enabled){
   buttons=b('テストモードをオフにする','record-square-toggle','modal-option')+b('閉じる','record-close','modal-cancel');
  }else{
  const code=recordCode(),on=state.dailyRecordConsent===true&&!!code;
  content='<p>プレイ記録の自動送信：<strong>'+(on?'有効':code?'停止中':'未登録')+'</strong></p>';
  buttons=(code?b(on?'自動送信を停止':'自動送信を有効にする',on?'record-daily-no':'record-daily-settings','modal-option secondary-option'):'')+b(code?'登録コードを変更':'登録コードを登録','record-code-open','modal-option')+b('テストモードを'+(squareTestEnabled()?'オフ':'オン')+'にする','record-square-toggle','modal-option')+b('データ初期化','data-reset','modal-option secondary-option')+b('閉じる','record-close','modal-cancel');
 }
 }
 return `<div class="modal-backdrop" role="presentation"><section class="modal-sheet data-reset-modal" role="dialog" aria-modal="true" aria-labelledby="record-title"><h2 id="record-title">${heading}</h2>${content}<div class="modal-options">${buttons}</div></section></div>`;
}
function reloadNow(){persist();window.location.reload();}
async function postPlayRecords(code){
 let deviceId=storage.getItem(RECORD_DEVICE_KEY);
 if(!deviceId){deviceId=crypto.randomUUID();storage.setItem(RECORD_DEVICE_KEY,deviceId);}
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 let response;
 try{
  response=await fetch(RECORD_RECEIVER,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','Authorization':'Bearer '+code},body:JSON.stringify({deviceId,records:state.playRecords.map(({difficultyRating,...record})=>record)}),signal:controller.signal});
  if(response.status===401){if(recordCode()===code)storage.removeItem(RECORD_CODE_KEY);throw Error('code');}
  if(!response.ok||!(await response.json()).ok)throw Error('send');
 }finally{clearTimeout(timeout);}
}
async function sendDailyRecords(t=Date.now()){
 if(PlayUI.enabled)return;
 const day=S.day(t),code=recordCode();
 if(state.dailyRecordConsent!==true||state.dailyRecordLast===day||!code||!state.playRecords.length||dailySend)return;
 dailySend=(async()=>{
  try{
   await postPlayRecords(code);
   if(state.dailyRecordConsent===true&&recordCode()===code){state.dailyRecordLast=day;persist();}
  }catch(e){
   if(e.message==='code'){state.dailyRecordAuthFailed=true;persist();}
   // No interruption. A failed network request can be retried on a subsequent clear.
  }
 })();
 try{await dailySend;}finally{dailySend=null;}
}
function dataClearModal(){
 if(view!=='home'||!modal||!['data-reset-intro','data-reset-final'].includes(modal.step))return '';
 const final=modal.step==='data-reset-final';
 return `<div class="modal-backdrop" role="presentation"><section class="modal-sheet data-reset-modal" role="dialog" aria-modal="true" aria-labelledby="data-reset-title">
 <h2 id="data-reset-title">${final?'本当に初期化しますか？':'データを初期化しますか？'}</h2>
 <p>この端末のクリア回数、途中の問題、難易度の開放、プレイ記録をすべて消します。</p>
 ${final?'<p class="data-reset-warning">この操作は取り消せません。</p>':''}
 <div class="modal-options">
 ${b(final?'すべて初期化する':'初期化を続ける',final?'data-reset-confirm':'data-reset-next','modal-option secondary-option')}
 ${b('キャンセル','data-reset-cancel','modal-cancel')}
 </div></section></div>`;
}
function largeMosaic(){
 const w=game.work,a=LargeWorks[w],complete=workDone(w),done=a.puzzles.filter((_,i)=>largeSolved(w,i)).length;
 return '<div class="large-collection"><div class="large-work-heading"><strong>'+safe(complete?a.title:'作品 '+(w+1))+'</strong><span>'+done+' / '+a.puzzles.length+' 区画</span></div><div class="large-mosaic-space"><div class="large-mosaic" style="--cols:'+a.columns+';--rows:'+a.rows+';--ratio:'+a.width+'/'+a.height+';--wh:'+a.width/a.height+'">'+a.puzzles.map((t,i)=>{
 const yes=largeSolved(w,i),slot=largeState().tiles[largeKey(w,i)],partial=!!slot?.data?.some(Boolean)&&!yes;
 return b(yes?'<img src="'+largeTilePic(w,i)+'" alt="">':String(i+1)+(partial?'<span>途中</span>':''),'tile:'+i,'large-tile'+(yes?' tile-done':partial?' tile-partial':''),'aria-label="区画 '+(i+1)+(yes?' 完成':partial?' 途中':'')+'"');
 }).join('')+'</div></div></div>';
}
function draw(){
 if(view==='home')return overview();
 if(!game)return '';
 if(game.crossLarge&&game.themePicking)return headerInfo()+'<div class="game-stage">'+crossThemeScreen()+'</div>';
 if(game.large&&game.tile===null)return headerInfo()+'<div class="game-stage large-stage">'+largeMosaic()+'</div>';
 if(!game.p)return `${headerInfo()}<section class="game-stage"><div class="puzzle-preparing" role="status">
 <div class="preparing-symbol" aria-hidden="true">✦</div>
 <h2>この難易度の問題は作成中です</h2>
 <p>ほかの難易度は、いつもどおり遊べます。</p>
 ${PlayUI.enabled?b(svg('home',32),'home','preparing-home','aria-label="ホーム"'):b('ホームへ','home','preparing-home')}
 </div></section>`;
 const board=game.k==='skeleton'?wpSkeletonBoard():game.k==='wordsearch'?wpSearchBoard():game.k==='sudoku'?sudokuBoard():game.k==='nono'?nonoBoard():game.k==='link'?linkBoard():game.k==='nankuro'?nankuroBoard():crosswordBoard();
 return `${headerInfo()}<div class="game-stage">${board}</div>${resultPanel()}${resetModal()}`;
}
function adjustClueOverflow(){
 const editor=root.querySelector('.cross-editor');
 if(!editor||!game||game.k!=='cross'||game.s.finished)return;
 editor.classList.remove('auto-collapse-completed','show-done');
 const hasSolved=!!editor.querySelector('.clue-row.is-solved');
 const group=editor.querySelector('.clue-groups');const overflow=hasSolved&&(game.crossLarge?(group.scrollHeight>group.clientHeight+1):editor.scrollHeight>editor.clientHeight+1);
 if(overflow)editor.classList.add('auto-collapse-completed');
 if(overflow&&game.showCompleted)editor.classList.add('show-done');
}
function render(){
 dailyRecordOffer();
 document.body.classList.toggle('is-playing',view==='play');
 document.body.dataset.theme=game?.k||'home';
 document.body.classList.toggle('is-kanji',!!game?.p?.kanji);
 document.body.classList.toggle('nankuro',game?.k==='nankuro');
 document.body.classList.toggle('is-large-cross',!!game?.crossLarge);
 root.innerHTML=view==='home'?overview()+dataClearModal()+updateModal():draw();
 actionFooter();
 if(PlayUI.enabled&&game?.k==='wordsearch'){
  const list=root.querySelector('.theme-search .wp-word-grid');
  if(list)list.scrollTop=list.scrollHeight;
 }
 refreshNonoGuides();
 adjustClueOverflow();
 if(game?.k==='cross'&&game.p?.kanji){
  const editor=root.querySelector('.cross-editor'),row=editor?.querySelector('.clue-row.current');
  if(row&&row.offsetHeight){
   const y=row.getBoundingClientRect().top-editor.getBoundingClientRect().top;
   const tabs=editor.querySelector('.clue-tabs'),pinned=tabs&&getComputedStyle(tabs).position==='sticky'?tabs.offsetHeight:0;
   if(y+row.offsetHeight>editor.clientHeight)editor.scrollTop+=Math.min(y-pinned-5,y+row.offsetHeight-editor.clientHeight+8);
  }
 }
 if(game?.crossLarge&&!game.themePicking){const g=root.querySelector('.clue-groups'),r=g?.querySelector('.clue-row.current');if(g&&r){const y=r.getBoundingClientRect().top-g.getBoundingClientRect().top;if(y<0||y+r.offsetHeight>g.clientHeight)g.scrollTop+=y-5;}}
 if(restoreFocus){
  const x=restoreFocus;restoreFocus=null;
  const el=[...root.querySelectorAll('[data-a]')].find(el=>el.dataset.a===x);
  if(el)el.focus({preventScroll:true});
 }
}
function randomPlay(){
 const options=Object.keys(catalog).flatMap(k=>playableLevels(k).map(l=>({k,l})));
 if(!options.length){const k=Object.keys(catalog)[0];if(k)begin(k,levelOf(k));return;}
 const pending=options.filter(({k,l})=>{
  const s=state.slots[keyOf(k,l)];
  return s&&!s.finished&&(s.data!==null&&s.data!==undefined||s.notes?.some(Boolean));
 });
 const pool=pending.length?pending:options,choice=pool[Math.floor(Math.random()*pool.length)];
 begin(choice.k,choice.l);
}
function action(action){
 const [name,arg]=action.split(':');
 if(game?.k==='nankuro'&&name!=='hint'){game.nkHintCell=null;if(name==='nk-hint-close'){render();return;}}
 if(modal?.step==='cross-answer'){
  if(name==='cross-answer-yes'){const word=modal.word;modal=null;revealCrossAnswer(word);}
  else if(name==='cross-answer-no'||name==='cancel'){modal=null;render();}
  return;
 }
 if(PlayUI.enabled&&!modal&&name==='sample'&&((view==='home'&&arg==='kanji')||(view==='play'&&arg===game.k&&['link','nono'].includes(arg)))){
  if(game)pause();
  window.location.replace('square-test/samples.html?v='+APP_VERSION+'#'+arg);return;
 }
 if(view==='home'&&!modal&&name==='square-test'&&squareTestEnabled()){
  window.location.assign('square-test/index.html?v='+APP_VERSION);return;
 }
 if(view==='home'&&name==='home-settings'){modal={step:'record-settings'};render();return;}
 if(view==='home'&&modal?.step?.startsWith('record-')){
  if(name==='record-square-toggle'&&modal.step==='record-settings'){
   try{
    if(squareTestEnabled())storage.removeItem(PlayUI.flag);
    else storage.setItem(PlayUI.flag,'1');
    location.reload();
   }catch{status.textContent='このブラウザでは設定を保存できません。';}
   return;
  }
  if(name==='record-daily-yes'||name==='record-daily-no'){
   state.dailyRecordConsent=name==='record-daily-yes';persist();modal=modal.back||modal.step==='record-settings'?{step:'record-settings'}:null;render();if(!modal)void checkForUpdate();return;
  }
  if(name==='record-daily-settings'){modal={step:'record-daily',back:true};render();return;}
  if(name==='record-code-open'){modal={step:'record-code'};render();root.querySelector('#record-code')?.focus();return;}
  if(name==='record-code-submit'){
   const code=root.querySelector('#record-code')?.value.trim();
   if(code){try{storage.setItem(RECORD_CODE_KEY,code);state.dailyRecordConsent=true;state.dailyRecordAuthFailed=false;persist();modal={step:'record-settings'};render();}catch{status.textContent='登録コードを保存できませんでした。';}}
   return;
  }
  if(name==='record-settings'){modal={step:'record-settings'};render();return;}
  if(name==='record-close'){modal=null;render();void checkForUpdate();return;}
  if(name==='data-reset'){modal={step:'data-reset-intro'};render();return;}
  return;
 }
 if(name==='home'){navigate('home');return;}
 if(view==='home'&&name==='data-reset'){modal={step:'data-reset-intro'};render();return;}
 if(view==='home'&&name==='data-reset-cancel'&&modal?.step?.startsWith('data-reset')){modal=null;render();return;}
 if(view==='home'&&name==='data-reset-next'&&modal?.step==='data-reset-intro'){
  modal={step:'data-reset-final'};render();return;
 }
 if(view==='home'&&name==='data-reset-confirm'&&modal?.step==='data-reset-final'){
  const blank={...S.fresh(),stockSeen:stockSnapshot(false),gameStats:{},feedback:{},playRecords:[],nonoBankVersion:2,unlockBase:1,unlockSchedule:{},dailyRecordConsent:state.dailyRecordConsent??false,dailyRecordLast:state.dailyRecordLast};
  if(!repo.write(blank)){modal=null;render();return;}
  for(const key of Object.keys(state))delete state[key];
  Object.assign(state,blank);
  modal=null;game=null;session=null;restoreFocus=null;render();return;
 }
 if(name==='random'&&view==='home'){randomPlay();return;}
 if(name==='open'&&catalog[arg]){if(arg==='nono')openNono();else if(arg==='cross')openCross();else if(WP_KIND(arg)){const k=WP_KIND(state.wordplayMode)?state.wordplayMode:'skeleton';begin(k,levelOf(k));}else begin(arg,levelOf(arg));return;}
 if(view==='play'&&game?.themePicking&&!['theme','theme-close','mode','theme-open'].includes(name))return;
 if(name==='cancel'||name==='reset'||name==='restart'||name==='abandon'||name==='confirm'){handleModal(name);return;}
 if(view!=='play'||!game)return;
 if(name==='wp-mode'&&WP_KIND(game.k)&&WP_KIND(arg)){if(game.k!==arg)begin(arg,game.l);return;}
 if(name==='mode'&&game.k==='cross'&&crossReady()){if(arg==='large'&&!game.crossLarge)enterCrossLarge();if(arg==='normal'&&game.crossLarge)begin('cross',levelOf('cross'));return;}
 if(game.crossLarge){
  if(name==='theme-open'){pause();game.themePicking=true;render();return;}
  if(name==='theme-close'){if(game.p){game.themePicking=false;session={touched:false,last:null};render();}return;}
  if(name==='theme'){const t=Number(arg);if(Number.isInteger(t)&&crossThemes[t]&&crossRemaining(t))beginCrossLarge(t);return;}
 }
 if(name==='mode'&&game.k==='nono'&&largeReady()){if(arg==='large'&&!game.large)beginLarge();if(arg==='normal'&&game.large)begin('nono',levelOf('nono'));return;}
 if(game.large){
  if(name==='work'){const w=Number(arg);if(Number.isInteger(w)&&LargeWorks[w]&&w!==game.work)beginLarge(w);return;}
  if(name==='tiles'){beginLarge(game.work);return;}
  if(name==='tile'){const i=Number(arg);if(game.tile===null&&Number.isInteger(i)&&LargeWorks[game.work].puzzles[i])beginLarge(game.work,i);return;}
 }
 if(name==='next'){if(game.s.finished)next();return;}
 if(name==='level'&&!game.large&&!game.crossLarge){
  const n=Number(arg);if(Number.isInteger(n)&&n>=0&&n<unlocked(game.k)&&n!==game.l)begin(game.k,n);return;
 }
 if(!game.p||game.s.finished)return;
 if(name==='wp-hint-close'&&WP_KIND(game.k)){game.wpHintOpen=false;render();return;}
 if(name==='wp-set'&&game.k==='skeleton'){wpSet(arg);return;}
 if(name==='wp-erase'&&game.k==='skeleton'){wpSet(0);return;}
 if(name==='undo'){undo();return;}
 if(name==='redo'){redo();return;}
 if(name==='hint'){game.kanaTarget=null;hint();return;}
 if(name==='ink'){game.ink=Number(arg);render();return;}
 if(name==='completed'&&game.k==='cross'){game.showCompleted=!game.showCompleted;render();return;}
 if(name==='direction'&&game.k==='cross'&&['よこ','たて'].includes(arg)){
  game.kanaTarget=null;game.clueDirection=arg;
  const j=game.p.words.findIndex(w=>w.dir===arg&&!wordCorrect(w,values(),game.p));
  if(j>=0){game.word=j;game.selected=game.p.words[j].cells.find(i=>!values()[i])??game.p.words[j].cells[0];}
  render();return;
 }
 if(name==='word'){
  game.kanaTarget=null;game.word=Number(arg);game.selected=game.p.words[game.word].cells.find(i=>!values()[i])??game.p.words[game.word].cells[0];
  if(game.k==='cross'&&game.p.words.length>6)game.clueDirection=game.p.words[game.word].dir;
  game.hintText='';render();return;
 }
 if(name==='cell'){
  const i=Number(arg);
  if(game.k==='skeleton'){wpSelect(i);return;}
  if(game.k==='nankuro'){if(game.p.number[i]){game.nkPending=null;game.selected=i;render();}return;}
  if(game.k==='nono'){game.nonoFocus=i;updateCell(i,values()[i]===game.ink?0:game.ink);return;}
  select(i);return;
 }
 if(name==='kana-transform'&&game.k==='nankuro'&&kanaCycles[arg]){const v=kanaNext(arg,game.nkPending||values()[game.selected]);if(v)nkSet(v);return;}
 if(name==='kana-transform'&&game.k==='cross'&&kanaCycles[arg]){
  const i=game.kanaTarget??game.selected,next=kanaNext(arg,values()[i]);
  if(next!=null){game.kanaTarget=i;updateCell(i,next);}
  return;
 }
 if(name==='key'){
  if(game.k==='nankuro'){nkSet(arg==='0'?0:arg);return;}
  if(game.k==='nono')return;
  const value=game.k==='sudoku'?Number(arg):arg==='0'?0:arg;
  if(game.k==='cross'){
   game.kanaTarget=value?game.selected:null;
   if(values()[game.selected]===value){render();return;}
  }
  updateCell(game.selected,value);return;
 }
 if(name==='note'){updateCell(game.selected,Number(arg),{note:true});}
}
// 複数マスを指でなぞる操作：盤面の中だけをスクロール禁止し、1ストロークを1回の取り消し単位にする。
let paintEndedAt=0;
function paintIndex(i){
 if(!stroke||stroke.visited.has(i))return;
 const {p,s}=game,now=values();
 if(i<0||i>=p.solution.length||p.solution[i]===null||largeFixedCell(i))return;
 stroke.visited.add(i);
 if(now[i]===stroke.value)return;
 if(!s.data)s.data=[...now];
 s.data[i]=stroke.value;
 stroke.changed=true;
 const cell=root.querySelector(`.nono-cell[data-i="${i}"]`);
 if(cell){
  cell.classList.toggle('painted',stroke.value===1);
  cell.classList.toggle('crossed',stroke.value===2);
  cell.textContent=stroke.value===2?'×':'';
 }
}
function paintBetween(i,j){
 const w=game.p.width||game.p.n;
 const r1=Math.floor(i/w),c1=i%w,r2=Math.floor(j/w),c2=j%w;
 const steps=Math.max(Math.abs(r2-r1),Math.abs(c2-c1));
 if(!steps){paintIndex(j);return;}
 for(let t=1;t<=steps;t++){
  const row=Math.round(r1+(r2-r1)*t/steps),col=Math.round(c1+(c2-c1)*t/steps);
  paintIndex(row*w+col);
 }
}
function paintBegin(e){
 if(view!=='play'||game?.k!=='nono'||game.s.finished||stroke||e.isPrimary===false)return;
 const cell=e.target.closest('.nono-cell');
 const board=cell?.closest('.nono-grid');if(!board)return;
 if(e.button!==0&&e.pointerType==='mouse')return;
 e.preventDefault();
 const i=Number(cell.dataset.i),a=values(),v=a[i];
 if(largeFixedCell(i))return;
 stroke={pointerId:e.pointerId,board,before:snapshot(),visited:new Set(),changed:false,value:v===game.ink?0:game.ink,last:i};
 try{board.setPointerCapture(e.pointerId)}catch{}
 paintIndex(i);game.nonoFocus=i;refreshNonoGuides();
}
function paintMove(e){
 if(!stroke||e.pointerId!==stroke.pointerId)return;
 e.preventDefault();
 const target=document.elementFromPoint(e.clientX,e.clientY);
 const cell=target?.closest('.nono-cell');
 if(!cell||!stroke.board.contains(cell))return;
 const i=Number(cell.dataset.i);
 if(i===stroke.last)return;
 paintBetween(stroke.last,i);stroke.last=i;game.nonoFocus=i;refreshNonoGuides();
}
function paintFinish(e){
 if(!stroke||e.pointerId!==stroke.pointerId)return;
 e.preventDefault();const ended=stroke;stroke=null;paintEndedAt=Date.now();
 if(ended.changed){
  savedMove(ended.before,snapshot());activity(ended.before.data===null);
  if(finishCheck())return;
  persist();
 }
 render();
}
let dragResult=null;
function resultPointerDown(e){
 if(view!=='play'||!game?.s.finished||e.target.closest('.collapse-result'))return;
 const handle=e.target.closest('#result-drag');
 if(!handle)return;
 e.preventDefault();
 const panel=root.querySelector('#result-panel'),r=panel.getBoundingClientRect();
 dragResult={id:e.pointerId,panel,dx:e.clientX-r.left,dy:e.clientY-r.top};
 try{handle.setPointerCapture(e.pointerId)}catch{}
}
function resultPointerMove(e){
 if(!dragResult||e.pointerId!==dragResult.id)return;
 e.preventDefault();
 const {panel,dx,dy}=dragResult;
 const x=Math.max(8,Math.min(window.innerWidth-panel.offsetWidth-8,e.clientX-dx));
 const y=Math.max(68,Math.min(window.innerHeight-panel.offsetHeight-100,e.clientY-dy));
 panel.style.left=x+'px';panel.style.top=y+'px';panel.style.right='auto';panel.style.bottom='auto';panel.style.transform='none';
 game.panelPos={x,y};
}
function resultPointerUp(e){if(dragResult?.id===e.pointerId)dragResult=null;}
root.addEventListener('pointerdown',e=>{wpPointerDown(e);linkPointerDown(e);paintBegin(e);resultPointerDown(e);});
root.addEventListener('pointermove',e=>{wpPointerMove(e);linkPointerMove(e);paintMove(e);});
root.addEventListener('pointerup',e=>{wpPointerFinish(e);linkPointerFinish(e);paintFinish(e);});
root.addEventListener('pointercancel',e=>{wpPointerFinish(e,true);linkPointerFinish(e);paintFinish(e);});
window.addEventListener('pointermove',resultPointerMove);
window.addEventListener('pointerup',resultPointerUp);
window.addEventListener('pointercancel',resultPointerUp);
root.addEventListener('click',e=>{
 if(WP_KIND(game?.k)&&game.wpHintOpen&&e.target.closest('.wp-hint-backdrop')&&!e.target.closest('.wp-hint-card')){game.wpHintOpen=false;render();return;}
 const button=e.target.closest('button[data-a]');if(!button)return;
 if(game?.k==='nono'&&button.dataset.a.startsWith('cell:')&&e.detail>0&&Date.now()-paintEndedAt<750)return;
 restoreFocus=button.dataset.a;
 action(button.dataset.a);
});
footer.addEventListener('click',e=>{const button=e.target.closest('button[data-a]');if(button)action(button.dataset.a);});
 document.addEventListener('click',e=>{if(game?.k==='nankuro'&&game.nkHintCell!=null&&!e.target.closest('.nk-hint-card')&&!e.target.closest('button[data-a]')){game.nkHintCell=null;render();}});
headerHome.addEventListener('click',()=>navigate('home'));
document.querySelector('#reload').addEventListener('click',()=>{
 if(modal)return;
 if(view==='play')pause();
 reloadNow();
});
document.addEventListener('keydown',e=>{
 if(view!=='play'||game?.k!=='sudoku'||game.s.finished||e.altKey||e.metaKey||e.ctrlKey||e.target.matches('input,textarea,select'))return;
 if(/^[1-9]$/.test(e.key)){e.preventDefault();action((e.shiftKey?'note:':'key:')+e.key);}
 else if(['Backspace','Delete','0'].includes(e.key)){e.preventDefault();action('key:0');}
});
function suspend(){if(view==='play'&&session?.touched){pause();session={touched:false,last:null};}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
window.addEventListener('pagehide',suspend);
window.addEventListener('resize',adjustClueOverflow);
const entry=PlayUI.enabled?location.hash.slice(1):'';
if(['link','nono','large'].includes(entry)){
 window.history.replaceState(null,'',location.pathname+location.search);
 if(entry==='large')beginLarge();else begin(entry,levelOf(entry));
}else{render();void checkForUpdate();}
