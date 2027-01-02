'use strict';
const assert=require('node:assert/strict'),P=require('./puzzles.js'),dictionary=require('./nankuro-dictionary.json');
const bank=P.nankuroBank,byLen=Array.from({length:14},(_,n)=>dictionary.filter(w=>w.length===n));
const seasonal=require('./nankuro-new-year.json');
const expanded=[...new Set([...dictionary,...seasonal])];
const seasonalByLen=byLen.map((_,n)=>expanded.filter(w=>w.length===n));
const seen=new Set();let total=0;
for(let l=0;l<bank.length;l++){
 for(const p of bank[l]){
  total++;const n=p.n;assert.equal(p.solution.length,n*n);assert.equal(p.number.length,n*n);
  assert(!seen.has(p.rows.join('/')));seen.add(p.rows.join('/'));
  const all={},rev={};p.number.forEach((id,i)=>{const c=p.solution[i];if(!id){assert.equal(c,null);return;}assert(/^[ぁ-ゖー]$/.test(c));assert(!all[id]||all[id]===c);assert(!rev[c]||rev[c]===id);all[id]=c;rev[c]=id;});
  for(const [id,c] of Object.entries(p.given))assert.equal(all[id],c);
  const actual=[];for(const [dir,dr,dc] of [['よこ',0,1],['たて',1,0]])for(let r=0;r<n;r++)for(let c=0;c<n;c++){if(!p.number[r*n+c]||r-dr>=0&&c-dc>=0&&p.number[(r-dr)*n+c-dc])continue;const cells=[];let a=r,b=c;while(a<n&&b<n&&p.number[a*n+b]){cells.push(a*n+b);a+=dr;b+=dc;}if(cells.length>1)actual.push(dir+':'+cells.join(','));}
  assert.deepEqual(actual.sort(),p.words.map(w=>w.dir+':'+w.cells.join(',')).sort());assert.equal(new Set(p.words.flatMap(w=>w.cells)).size,p.number.filter(Boolean).length);
  const visited=new Set(p.words[0].cells);let prior=0;while(prior!==visited.size){prior=visited.size;for(const w of p.words)if(w.cells.some(i=>visited.has(i)))w.cells.forEach(i=>visited.add(i));}assert.equal(visited.size,p.number.filter(Boolean).length);
  const marked=p.words.filter(w=>w.newYear);
  const special=l<2&&bank[l].indexOf(p)>=[28,24][l]&&bank[l].indexOf(p)<[33,29][l];
  assert.equal(marked.length,special?2:0);
  for(const w of marked)assert(seasonal.includes(w.cells.map(i=>p.solution[i]).join('')));
  const slots=p.words.map(w=>{assert(w.clue&&w.clue.trim());const answer=w.cells.map(i=>p.solution[i]).join('');assert((special?expanded:dictionary).includes(answer));const ids=w.cells.map(i=>p.number[i]);return (special?seasonalByLen:byLen)[ids.length].flatMap(c=>{let m={},r={};for(let j=0;j<c.length;j++){const k=ids[j],v=c[j];if(m[k]&&m[k]!==v||r[v]&&r[v]!==k)return [];m[k]=v;r[v]=k;}return [m];});});
  // Independently enumerate complete consistent word assignments up to two solutions.
  let found=0,sol;
  function dfs(left,m,used){
   if(found>1)return;
   if(!left.length){found++;sol=m;return;}
   let best=-1,opts=null;for(const j of left){const q=slots[j].filter(a=>Object.entries(a).every(([k,v])=>(!m[k]||m[k]===v)&&(!used[v]||used[v]===k)));if(!q.length)return;if(!opts||q.length<opts.length){best=j;opts=q;if(q.length===1)break;}}
   for(const a of opts){const mm={...m,...a},uu={...used};for(const [k,v] of Object.entries(a))uu[v]=k;dfs(left.filter(j=>j!==best),mm,uu);if(found>1)return;}
  }
  dfs(slots.map((_,i)=>i),{...p.given},Object.fromEntries(Object.entries(p.given).map(([k,v])=>[v,k])));
  assert.equal(found,1);assert.deepEqual(sol,all);
 }
 console.log('PASS level',l+1,bank[l].length,'unique dictionary solutions');
}
console.log('PASS total',total,'and all clues, cells, connections');
