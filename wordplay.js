'use strict';
const WP_KIND=k=>k==='skeleton'||k==='wordsearch';
const WP_MAX_LEVEL=7,WP_LEVELS=5;
function wpModeButtons(k){
 return '<div class="large-mode"><div class="difficulty-caption">モード</div><div class="mode-segment">'+['skeleton','wordsearch'].map((m,i)=>b(i?'言葉さがし':'スケルトン','wp-mode:'+m,'wp-mode-'+m+(k===m?' active':''),'aria-pressed="'+(k===m)+'"')).join('')+'</div></div>';
}
function wpValues(){return game.s.data??Array(game.p.words.length).fill(0);}
function wpSolved(p,a,k){return p.words.every((w,i)=>k==='skeleton'?a[i]===w.answer:a[i]===1);}
function wpAssignments(){return game.s.finished?game.p.words.map(w=>w.answer):wpValues();}
function wpSelect(i){
 const opt=game.p.words.flatMap((w,j)=>w.cells.includes(i)?[j]:[]);
 if(!opt.length)return;
 if(!opt.includes(game.word))game.word=opt[0];
 else if(game.selected===i&&opt.length>1)game.word=opt.find(j=>j!==game.word);
 game.selected=i;render();
}
function wpCommit(data,{hint=false}={}){
 const before=snapshot();if(JSON.stringify(wpValues())===JSON.stringify(data))return false;
 game.s.data=data;if(hint)game.s.hintsUsed++;
 game.hintText='';game.wpHintOpen=false;
 savedMove(before,snapshot());activity(before.data===null);
 if(finishCheck())return true;persist();render();return true;
}
function wpSet(word,hint=false){
 if(game.k!=='skeleton'||game.s.finished)return;
 const w=game.p.words[game.word],a=[...wpValues()];
 if(word&&(!game.p.words.some(x=>x.answer===word)||word.length!==w.cells.length))return;
 const other=a.indexOf(word);
 if(word&&other>=0&&other!==game.word){if(!hint)return;a[other]=0;}
 if(a[game.word]===word)return;
 a[game.word]=word;wpCommit(a,{hint});
}
function wpSkeletonBoard(){
 const {p,s}=game,a=wpAssignments(),selected=p.words[game.word],groups={};
 for(const w of p.words)(groups[w.answer.length]??=[]).push(w.answer);
 const cells=p.solution.map((v,i)=>{
 if(!v)return '<span class="wp-cell block"></span>';
 const opts=p.words.flatMap((w,j)=>w.cells.includes(i)&&a[j]?[{j,ch:a[j][w.cells.indexOf(i)]}]:[]);
 const conflict=new Set(opts.map(x=>x.ch)).size>1;
 const ch=opts.find(x=>x.j===game.word)?.ch??opts[0]?.ch??'';
 return b(ch,'cell:'+i,'wp-cell'+(selected.cells.includes(i)&&!s.finished?' slot':'')+(i===game.selected&&!s.finished?' start':'')+(conflict?' conflict':'')+(ch?' placed':''),'aria-label="マス '+(i+1)+' '+safe(ch)+'" '+(s.finished?'disabled':''));
 }).join('');
 const grid='<div class="wordplay-grid" style="--cols:'+p.n+';--rows:'+p.rows+';--ratio:'+p.n+'/'+p.rows+'">'+cells+'</div>';
 // Preserve a fixed, alphabetically ordered bank, independent of placement order.
 const list=Object.entries(groups).map(([len,words])=>'<div class="wp-group"><span class="wp-count">'+len+'文字</span><div class="wp-word-grid">'+words.sort((x,y)=>x.localeCompare(y,'ja')).map(w=>{
 const used=a.includes(w),here=a[game.word]===w,match=+len===selected.cells.length;
 return b(safe(w),'wp-set:'+w,'wp-word'+(used?' done':'')+(match&&!used?' match':'')+(here?' current':'') ,(used||!match||s.finished?'disabled':'')+' aria-label="'+safe(w)+(used?' 入力済み':'')+'"');
 }).join('')+'</div></div>').join('');
 return '<div class="wordplay-area"><div class="wordplay-board-space">'+grid+'</div><section class="wp-words wp-skeleton-words"><div class="wp-words-head">単語一覧'+b('✕ 消去','wp-erase','wp-erase',!a[game.word]||s.finished?'disabled':'')+'</div>'+list+'</section>'+wpHintCard(p,s,a)+'</div>';
}
const wpColors=['#dac5ec','#bfb2e8','#c2deca','#f4d8a8','#b5dbe9','#f1c7d7','#d6d7a7','#c9c2d9','#e8c9b6','#bbd9d5','#e9d9f0','#d1d3ef','#d9dda8','#f2cfcc'];
function wpPoint(i,n){return (i%n+.5)+','+(Math.floor(i/n)+.5);}
function wpLines(p,a,preview=[]){
 return p.words.map((w,i)=>!a[i]?'':'<polyline points="'+w.cells.map(c=>wpPoint(c,p.n)).join(' ')+'" stroke="'+wpColors[i%wpColors.length]+'" stroke-width=".67" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".9"/>').join('')+(preview.length?'<polyline points="'+preview.map(c=>wpPoint(c,p.n)).join(' ')+'" stroke="#a38ac2" stroke-width=".72" stroke-linecap="round" fill="none" opacity=".72"/>':'');
}
function wpSearchBoard(){
 const {p,s}=game,a=s.finished?p.words.map(()=>1):wpValues(),found=a.filter(Boolean).length;
 const grid='<div class="wordplay-grid search" role="group" aria-label="言葉さがしの盤面" style="--cols:'+p.n+';--rows:'+p.rows+';--ratio:1">'+p.solution.map((c,i)=>'<span class="wp-cell" data-wp-cell="'+i+'"><span class="wp-letter">'+safe(c)+'</span></span>').join('')+'<svg class="wp-line-layer" viewBox="0 0 '+p.n+' '+p.n+'" aria-hidden="true">'+wpLines(p,a)+'</svg></div>';
 const words='<section class="wp-words theme-search" style="--wp-rows:'+Math.ceil(p.words.length/2)+';--wp-word-rows:'+Math.ceil(p.words.length/4)+'"><div class="wp-words-head"><span>テーマ：<strong>'+safe(p.theme)+'</strong></span><span class="found-count">発見 '+found+' / '+p.words.length+'</span></div><div class="wp-word-grid">'+p.words.flatMap((w,i)=>a[i]?['<span class="wp-word discovered" style="--found-color:'+wpColors[i%wpColors.length]+'">'+safe(w.answer)+'</span>']:[]).join('')+'</div></section>';
 const hint=wpHintCard(p,s,a);
 return '<div class="wordplay-area"><div class="wordplay-board-space">'+grid+'</div>'+words+hint+'</div>';
}
function wpHintCard(p,s,a){
 const j=s.wpHintTarget,w=p.words[j];
 if(!game.wpHintOpen||!w||s.finished||(game.k==='skeleton'?a[j]===w.answer:a[j]))return '';
 const reading=p.kanji&&s.hintStage[j]===2?'<span class="kanji-reading">読み　'+safe(w.reading)+'</span>':'';
 return '<div class="wp-hint-backdrop" data-a="wp-hint-close"><section class="wp-hint-card" role="dialog" aria-label="言葉のヒント"><strong>ヒント</strong>'+b(svg('close',20),'wp-hint-close','wp-hint-close','aria-label="閉じる"')+'<p>'+safe(w.clue)+reading+'</p></section></div>';
}
function wpKanjiHint(){
 const {s,p,k}=game,a=wpValues(),skeleton=k==='skeleton';
 const incomplete=(w,j)=>skeleton?a[j]!==w.answer:!a[j];
 let j=skeleton?game.word:s.wpHintTarget;
 if(j==null||!p.words[j]||!incomplete(p.words[j],j))j=p.words.findIndex(incomplete);
 if(j<0)return;
 if(skeleton){game.word=j;game.selected=p.words[j].cells[0];}
 s.wpHintTarget=j;
 const stage=s.hintStage[j]||0;
 if(stage<2||s.hintsUsed>=hintLimit(game.l)){
  s.hintStage[j]=Math.min(2,stage+1);game.wpHintOpen=true;
  activity(s.data===null);persist();render();return;
 }
 delete s.wpHintTarget;
 if(skeleton)wpSet(p.words[j].answer,true);
 else{const next=[...a];next[j]=1;wpCommit(next,{hint:true});}
}
function wpHint(){
 const {s,p,k}=game;if(s.finished)return;
 if(p.kanji){wpKanjiHint();return;}
 if(k==='skeleton'){
 if(s.hintsUsed>=hintLimit(game.l))return;
 if(wpValues()[game.word]===p.words[game.word].answer){const i=p.words.findIndex((w,i)=>wpValues()[i]!==w.answer);if(i<0)return;game.word=i;game.selected=p.words[i].cells[0];}
 wpSet(p.words[game.word].answer,true);return;
 }
 const a=wpValues();let target=s.wpHintTarget;
 if(target==null||a[target]||!p.words[target]){target=p.words.findIndex((_,i)=>!a[i]);if(target<0)return;s.wpHintTarget=target;game.wpHintOpen=true;activity(s.data===null);persist();render();return;}
 if(s.hintsUsed>=hintLimit(game.l)){game.wpHintOpen=true;render();return;}
 // Second press for the same still-unfound target reveals that word and consumes one.
 const next=[...a];next[target]=1;delete s.wpHintTarget;wpCommit(next,{hint:true});
}
let wpStroke=null;
function wpCell(e,board,n){const r=board.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*n/r.width),y=Math.floor((e.clientY-r.top)*n/r.height);return x>=0&&x<n&&y>=0&&y<n?y*n+x:-1;}
function wpPath(start,end,n){
 const dr=Math.floor(end/n)-Math.floor(start/n),dc=end%n-start%n;
 if(dr&&dc&&Math.abs(dr)!==Math.abs(dc))return [];
 const count=Math.max(Math.abs(dr),Math.abs(dc));return Array.from({length:count+1},(_,i)=>start+i*(Math.sign(dr)*n+Math.sign(dc)));
}
function wpPointerDown(e){
 if(view!=='play'||game?.k!=='wordsearch'||game.s.finished||wpStroke||e.isPrimary===false||modal||game.wpHintOpen)return;
 const board=e.target.closest('.wordplay-grid.search');if(!board)return;
 const i=wpCell(e,board,game.p.n);if(i<0)return;e.preventDefault();
 wpStroke={id:e.pointerId,board,start:i,path:[i]};
 try{root.setPointerCapture(e.pointerId)}catch{}
 root.querySelector('.wp-line-layer').innerHTML=wpLines(game.p,wpValues(),[i,i]);
}
function wpPointerMove(e){
 if(wpStroke?.id!==e.pointerId)return;e.preventDefault();
 const i=wpCell(e,wpStroke.board,game.p.n);if(i<0)return;
 const path=wpPath(wpStroke.start,i,game.p.n);
 if(!path.length)return;
 wpStroke.path=path;
 root.querySelector('.wp-line-layer').innerHTML=wpLines(game.p,wpValues(),path.length===1?[...path,...path]:path);
}
function wpPointerFinish(e,cancel=false){
 if(wpStroke?.id!==e.pointerId)return;e.preventDefault();
 const {board,start,path}=wpStroke;wpStroke=null;
 const end=wpCell(e,board,game.p.n),last=end<0?path:wpPath(start,end,game.p.n);
 const a=wpValues(),idx=cancel?-1:game.p.words.findIndex((w,i)=>!a[i]&&last.length===w.cells.length&&(last.every((v,j)=>v===w.cells[j])||last.every((v,j)=>v===w.cells[w.cells.length-1-j])));
 if(idx>=0){const next=[...a];next[idx]=1;if(game.s.wpHintTarget===idx)delete game.s.wpHintTarget;wpCommit(next);return;}
 render();
}
