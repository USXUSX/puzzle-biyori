'use strict';
const fs=require('fs'),P=require('./puzzles.js');
const dict={};for(const p of [...P.crossBank,...P.largeCrossBank])for(const w of p.words)if(w.clue&&!/地名|旅と温泉/.test(p.theme||''))dict[w.answer]=w.clue;
const {trial,additional}=require('./nankuro-source.json');
Object.assign(dict,additional);
const words=require('./nankuro-dictionary.json').filter(w=>dict[w]);
const byLen=Array.from({length:9},(_,n)=>words.filter(w=>w.length===n));
let seed=122720262;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const shuffle=a=>a.map(x=>[rand(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const byChar={};for(const w of words)for(let i=0;i<w.length;i++)(byChar[w[i]]??=[]).push([w,i]);
const usage={};
function gen(n,target){
 const grid=Array(n*n).fill(null),used=new Set(),placed=[];
 const at=(r,c)=>r<0||c<0||r>=n||c>=n?null:grid[r*n+c];
 function check(w,r,c,d){
  const dr=d===2?1:0,dc=d===1?1:0;
  if(r<0||c<0||r+dr*(w.length-1)>=n||c+dc*(w.length-1)>=n||at(r-dr,c-dc)||at(r+dr*w.length,c+dc*w.length))return 0;
  let hits=0;for(let j=0;j<w.length;j++){const y=r+dr*j,x=c+dc*j,q=at(y,x);
   if(q){if(q.ch!==w[j]||(q.d&d))return 0;hits++;}
   else if(at(y-dc,x-dr)||at(y+dc,x+dr))return 0;
  }return hits;
 }
 function place(w,r,c,d){const dr=d===2?1:0,dc=d===1?1:0;for(let j=0;j<w.length;j++){const k=(r+dr*j)*n+c+dc*j;grid[k]={ch:w[j],d:(grid[k]?.d||0)|d};}used.add(w);placed.push(w);}
 const first=shuffle(words.filter(w=>w.length>=Math.min(4,n)&&w.length<=Math.min(n,6))).slice(0,15).sort((a,b)=>(usage[a]||0)-(usage[b]||0))[0];if(!first)return;
 place(first,Math.floor(n/2),Math.floor((n-first.length)/2),1);
 while(placed.length<target){
  const have=new Set(grid.filter(Boolean).map(q=>q.ch));let best=null;
  for(let i=0;i<grid.length;i++){const q=grid[i];if(!q||q.d===3)continue;const d=q.d===1?2:1;
   for(const [w,j] of byChar[q.ch]||[]){if(used.has(w)||w.length>Math.min(n,7))continue;
    const r=(i/n|0)-(d===2?j:0),c=i%n-(d===1?j:0),hit=check(w,r,c,d);if(!hit)continue;
    const repeat=[...w].filter(x=>have.has(x)).length;const score=hit*6+repeat*0.7+w.length*.25-(usage[w]||0)*.4+rand()*5;
    if(!best||score>best.score)best={w,r,c,d,score};
   }
  }
  if(!best)break;place(best.w,best.r,best.c,best.d);
 }
 if(placed.length<target-1)return;
 const rows=Array.from({length:n},(_,i)=>grid.slice(i*n,(i+1)*n).map(q=>q?.ch||'#').join(''));
 return rows;
}
function slots(rows){const n=rows.length,out=[];for(const [dir,dr,dc] of [['よこ',0,1],['たて',1,0]])for(let r=0;r<n;r++)for(let c=0;c<n;c++){if(rows[r][c]==='#'||r-dr>=0&&c-dc>=0&&rows[r-dr][c-dc]!=='#')continue;let a=r,b=c,w='',cells=[];while(a<n&&b<n&&rows[a][b]!=='#'){cells.push(a*n+b);w+=rows[a][b];a+=dr;b+=dc;}if(cells.length>1)out.push({dir,cells,answer:w,clue:dict[w]});}return out;}
function makePuzzle(rows,level){
 const n=rows.length,sol=rows.join('').split('').map(x=>x==='#'?null:x),letters=[...new Set(sol.filter(Boolean))],ids=shuffle(letters).reduce((m,c,i)=>(m[c]=i+1,m),{}),num=sol.map(c=>ids[c]||0),ss=slots(rows);
 if(ss.some(w=>!w.clue)||new Set(ss.flatMap(w=>w.cells)).size!==sol.filter(Boolean).length||new Set(ss.map(w=>w.answer)).size!==ss.length)return;
 // Candidate encodings use one-to-one letter assignments within each word.
 const candidates=ss.map(w=>{const codes=w.cells.map(i=>num[i]);return byLen[codes.length].flatMap(word=>{const a={},b={};for(let j=0;j<word.length;j++){const k=codes[j],c=word[j];if(a[k]&&a[k]!==c||b[c]&&b[c]!==k)return [];a[k]=c;b[c]=k;}return [a];});});
 // Sound propagation: intersect allowed letters for each code across every word occurrence.
 function solve(given){
  const m={...given},taken=Object.fromEntries(Object.entries(m).map(([k,v])=>[v,+k]));let rounds=0,steps=0;
  while(true){const domains={};for(let j=0;j<ss.length;j++){const opts=candidates[j].filter(a=>Object.entries(a).every(([k,v])=>(!m[k]||m[k]===v)&&(!taken[v]||taken[v]===+k)));if(!opts.length)return null;
   for(const k of Object.keys(opts[0])){const d=new Set(opts.map(a=>a[k]));domains[k]=domains[k]?new Set([...domains[k]].filter(c=>d.has(c))):d;}
  }
  let progress=0;for(const [k,d] of Object.entries(domains)){if(!d.size)return null;if(d.size===1&&!m[k]){const c=[...d][0];if(taken[c]&&taken[c]!==+k)return null;m[k]=c;taken[c]=+k;progress++;steps++;}}
  if(!progress)break;rounds++;
  }
  return Object.keys(m).length===letters.length?{rounds,steps}:null;
 }
 const all=Object.fromEntries(letters.map(c=>[ids[c],c]));
 // Keep an increasing number of unknown codes. Start with a full assignment,
 // then remove only values whose uniqueness can be proved by propagation.
 const fraction=[.55,.49,.43,.37,.32,.27,.22,.18][level];
 const min=Math.max(2,Math.ceil(letters.length*fraction));let best=null;
 for(let t=0;t<5;t++){
  const given={...all};for(const k of shuffle(Object.keys(given))){if(Object.keys(given).length<=min)break;const old=given[k];delete given[k];if(!solve(given))given[k]=old;}
  const proof=solve(given);if(proof&&(!best||Object.keys(given).length<Object.keys(best.given).length||(Object.keys(given).length===Object.keys(best.given).length&&proof.rounds>best.proof.rounds)))best={given,proof};
 }
 if(!best||letters.length-Object.keys(best.given).length<2)return;
 return {n,rows,number:num,solution:sol,given:best.given,words:ss.map(({dir,cells,clue})=>({dir,cells,clue})),proof:best.proof};
}

if(P.nankuroBank[0].length!==14||P.nankuroBank[1].length!==10)throw Error('This one-time supplement needs the original bank');
const bank=P.nankuroBank,seen=new Set(bank.flat().map(p=>p.rows.join('/')));
for(const p of bank.flat())for(const w of p.words){const a=w.cells.map(i=>p.solution[i]).join('');usage[a]=(usage[a]||0)+1;}
for(let l=0;l<2;l++){
 const list=[],n=5+l,target=5+l;
 for(let i=0;i<2000&&list.length<4;i++){
  const rows=gen(n,target);if(!rows||seen.has(rows.join('/')))continue;
  const p=makePuzzle(rows,l);if(!p)continue;seen.add(rows.join('/'));list.push(p);
  for(const w of slots(rows))usage[w.answer]=(usage[w.answer]||0)+1;
 }
 if(list.length!==4)throw Error('stock '+l);
 list.sort((a,b)=>a.proof.steps-b.proof.steps||a.proof.rounds-b.proof.rounds);
 bank[l].push(...list);console.log('Appended',l+1,list.length,list.map(p=>p.proof));
}
const text=fs.readFileSync('puzzles.js','utf8'),start=text.indexOf('const nankuroBank='),end=text.indexOf('\nconst nankuroPuzzle=',start);
if(start<0||end<0)throw Error('bank markers');
fs.writeFileSync('puzzles.js',text.slice(0,start)+'const nankuroBank='+JSON.stringify(bank)+';'+text.slice(end));
