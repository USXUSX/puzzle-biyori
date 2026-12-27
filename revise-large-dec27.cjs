'use strict';
const fs=require('fs'),assert=require('assert/strict'),bank=require('./large-bank.js');
const randSeed={v:272027};const rand=()=>((randSeed.v=(Math.imul(randSeed.v,1664525)+1013904223)>>>0)/4294967296);
const run=a=>{let out=[],n=0;for(const x of [...a,0])if(x)n++;else if(n){out.push(n);n=0;}return out;};
function clues(a,w,h){return {rows:Array.from({length:h},(_,r)=>run(a.slice(r*w,r*w+w))),cols:Array.from({length:w},(_,c)=>run(Array.from({length:h},(_,r)=>a[r*w+c])))};}
const cache=new Map();
function patterns(n,r){const key=n+':'+r.join(',');if(cache.has(key))return cache.get(key);let all=[];
 function dfs(j,pos,mask){if(j===r.length){all.push(mask);return;}const tail=r.slice(j+1).reduce((a,b)=>a+b+1,0);for(let i=pos;i+r[j]+tail<=n;i++)dfs(j+1,i+r[j]+1,mask|(((1<<r[j])-1)<<i));}
 dfs(0,0,0);if(cache.size>18000)cache.clear();cache.set(key,all);return all;}
function proof(a,w,h){
 const {rows,cols}=clues(a,w,h),lines=Array.from({length:h},(_,r)=>({ids:Array.from({length:w},(_,c)=>r*w+c),opts:patterns(w,rows[r])})).concat(Array.from({length:w},(_,c)=>({ids:Array.from({length:h},(_,r)=>r*w+c),opts:patterns(h,cols[c])})));
 const known=Array(a.length).fill(-1);let remaining=a.length,rounds=0,steps=0;
 while(remaining){let change=0;for(const l of lines){let ones=0,zeros=0;for(let i=0;i<l.ids.length;i++){let v=known[l.ids[i]];if(v===1)ones|=1<<i;else if(v===0)zeros|=1<<i;}l.opts=l.opts.filter(m=>(m&ones)===ones&&!(m&zeros));if(!l.opts.length)return null;let both=(1<<l.ids.length)-1,either=0;for(const m of l.opts){both&=m;either|=m;}for(let i=0;i<l.ids.length;i++){const j=l.ids[i],b=1<<i;if(known[j]!==-1)continue;if(both&b){known[j]=1;change++;}else if(!(either&b)){known[j]=0;change++;}}}
 if(!change)return null;remaining-=change;rounds++;steps+=change;}
 if(!known.every((v,i)=>v===a[i]))throw Error('proof mismatch');return {rounds,steps};
}
function metric(a,w,h){const {rows,cols}=clues(a,w,h),fr=rows.map(x=>x.length===1&&x[0]===w),fc=cols.map(x=>x.length===1&&x[0]===h);
 const full=fr.filter(Boolean).length+fc.filter(Boolean).length,empty=rows.filter(x=>!x.length).length+cols.filter(x=>!x.length).length;
 const fixed=a.reduce((n,v,i)=>n+Number(fr[i/w|0]||fc[i%w]),0),fill=a.reduce((x,y)=>x+y,0)/a.length;
 const ur=new Set(Array.from({length:h},(_,r)=>a.slice(r*w,r*w+w).join(''))).size,uc=new Set(Array.from({length:w},(_,c)=>Array.from({length:h},(_,r)=>a[r*w+c]).join(''))).size;
 const score=full*1.5+Math.max(0,fixed/a.length-.38)*34+Math.max(0,.20-fill,fill-.78)*80+Math.max(0,empty-10)*1.7+Math.max(0,12-ur)*1.6+Math.max(0,12-uc)*1.6;
 return {fill:+fill.toFixed(3),full,empty,fixed,ur,uc,score:+score.toFixed(3)};
}
const shapes=[
 ['010','111','010'],['00100','01110','11111','01110','00100'],['0110','1111','0110'],
 ['110','111','011'],['0110','1100','1100','0110'],['001','011','110','100'],
 ['1111','0110'],['1000','1100','0110','0011'],['111','111'],
 ['00100','01110','11111'],['01110','11111','00100'],['1','1','1','1'],
 ['110','011'],['01110','11011','01110'],['001','111','001'],['11111','11111','01110'],
 ['01110','11111','11111','01110'],['00100','01110','11011','01110','00100'],
 ['0001','0011','0110','1100','1000'],['11111','01110','00100'],['01','11','10']
].map(a=>a.flatMap((s,r)=>[...s].flatMap((x,c)=>x==='1'?[[r,c]]:[])));
const palette=['#d9c29a','#b9ccca','#8aa6a9','#e0c68a','#b6cad2','#b9c9a0'];
const targets=[];
function improve(p,work){
 const w=p.width,h=p.height,original=p.solution.slice(),base=metric(original,w,h);let a=original.slice(),m=base,colors=p.colors.slice(),history=[];
 const cap=Math.ceil(original.length*(base.fill<.12?.19:.18));
 function canModify(i,v){
  const x=p.col*w+i%w,y=p.row*h+Math.floor(i/w),c=p.colors[i];
  // Do not punch white holes into faces or dark outlines. The picture must remain legible.
  if(work===5&&x>=29&&x<=50&&y>=25&&y<=44)return false;
  if(work===6&&x>=17&&x<=46&&y>=23&&y<=43)return false;
  if(work===7&&x>=14&&x<=48&&y>=22&&y<=47)return false;
  if(!v&&c!=='#ffffff'){
   const [r,g,b]=[1,3,5].map(j=>parseInt(c.slice(j,j+2),16));if(.299*r+.587*g+.114*b<112)return false;
  }
  return true;
 }
 function diff(v){return v.reduce((n,x,i)=>n+Number(x!==original[i]),0);}
 // Select cohesive highlights / sky motifs, not random dots. Keep the original silhouette.
 for(let round=0;round<42;round++){
  if(m.full<=8&&m.fixed/a.length<=.40&&m.fill>=.15&&m.fill<=.83&&m.empty<=12&&m.ur>=10&&m.uc>=10)break;
  let candidates=[];
  for(let t=0;t<520;t++){
   let sh=shapes[(rand()*shapes.length)|0].map(([r,c])=>[r,c]);
   if(rand()<.5)sh=sh.map(([r,c])=>[c,r]);if(rand()<.5)sh=sh.map(([r,c])=>[-r,c]);if(rand()<.5)sh=sh.map(([r,c])=>[r,-c]);
   const y=(rand()*h)|0,x=(rand()*w)|0;const pos=sh.map(([r,c])=>[y+r,x+c]);if(pos.some(([r,c])=>r<0||c<0||r>=h||c>=w))continue;
   const ids=pos.map(([r,c])=>r*w+c),v=rand()<(m.fill<.24?.9:m.fill>.70?.1:.4)?1:0;
   // A motif must be predominantly applied to an unbroken field of one tone.
   const changed=ids.filter(i=>a[i]!==v);if(changed.length<Math.max(2,Math.ceil(ids.length*.70)))continue;
   if(changed.some(i=>history.includes(i)||!canModify(i,v)))continue;
   const candidate=a.slice();ids.forEach(i=>candidate[i]=v);if(diff(candidate)>cap)continue;
   const q=metric(candidate,w,h),gain=m.score-q.score;if(gain<=.02)continue;
   let colorBonus=0;if(v===0){const hues=new Set(changed.map(i=>colors[i]));colorBonus=hues.size<=2?.5:-.4*hues.size;}
   candidates.push({candidate,q,changed,v,rank:gain+colorBonus+rand()*.25});
  }
  candidates.sort((a,b)=>b.rank-a.rank);let winner;
  for(const c of candidates.slice(0,85)){const p=proof(c.candidate,w,h);if(p){winner={...c,proof:p};break;}}
  if(!winner){
   // Near a forced line, a one-cell highlight can unblock more than a large motif.
   const single=[];
   for(let i=0;i<a.length;i++){if(history.includes(i)||!canModify(i,1-a[i]))continue;const candidate=a.slice();candidate[i]=1-a[i];if(diff(candidate)>cap)continue;const q=metric(candidate,w,h);if(q.score<m.score-.05)single.push({candidate,q,changed:[i],v:candidate[i],rank:m.score-q.score+rand()*.1});}
   single.sort((a,b)=>b.rank-a.rank);
   for(const c of single.slice(0,95)){const pr=proof(c.candidate,w,h);if(pr){winner={...c,proof:pr};break;}}
  }
  if(!winner)break;
  a=winner.candidate;m=winner.q;history.push(...winner.changed);
  const sky=work===6?(rand()<.7?'#8aa6a9':'#e6cb83'):work===7?palette[4]:palette[5];for(const i of winner.changed){if(!winner.v)colors[i]='#ffffff';else{
    const neigh=[i-1,i+1,i-w,i+w].filter(j=>j>=0&&j<a.length&&original[j]&&colors[j]!=='#ffffff');colors[i]=neigh.length?colors[neigh[0]]:sky;
  }}
 }
 if(base.score-m.score<.1)return null;
 const c=clues(a,w,h),pr=proof(a,w,h);assert(pr);
 const old={...p};delete old.legacy;
 return {...p,...c,solution:a,colors,legacy:old,revision:2,quality:{before:base,after:m,changed:diff(a),proof:pr}};
}
if(require.main===module){
if(bank.some(w=>w.puzzles.some(p=>p.legacy)))throw Error("Already revised; use the pre-release bank to reproduce");
let modified=0;
for(let j=5;j<bank.length;j++){
 const work=bank[j];
 for(let i=0;i<work.puzzles.length;i++){
  // Received records: work 6 tiles 1–4 have been opened. Never edit them.
  if(j===5&&i<4)continue;
  const p=work.puzzles[i],m=metric(p.solution,p.width,p.height);
  if(m.full<10&&m.fixed/p.solution.length<.52&&m.fill>=.12&&m.fill<=.84&&m.empty<=14&&m.ur>=8&&m.uc>=8)continue;
  const q=improve(p,j);if(q){work.puzzles[i]=q;modified++;targets.push([j+1,i+1]);console.log('work',j+1,'tile',i+1,'before',JSON.stringify(m),'after',JSON.stringify(q.quality.after),'changes',q.quality.changed,'rounds',q.quality.proof.rounds);}
  else console.log('retained',j+1,i+1,JSON.stringify(m));
 }
 work.white=work.puzzles.reduce((n,p)=>n+p.solution.filter(v=>!v).length,0);
}
console.log('modified',modified,JSON.stringify(targets));
fs.writeFileSync('large-bank.js',"'use strict';\nconst LargeWorks="+JSON.stringify(bank)+";\nif(typeof module!=='undefined')module.exports=LargeWorks;\n");
}
module.exports={proof,clues,metric};
