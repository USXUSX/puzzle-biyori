'use strict';
const assert=require('node:assert/strict'),bank=require('./wordplay-bank.js');
const directions=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function getSlots(p){let out=[];for(const [dy,dx] of directions.slice(0,2))for(let y=0;y<p.rows;y++)for(let x=0;x<p.n;x++){
 const at=(r,c)=>r>=0&&r<p.rows&&c>=0&&c<p.n?p.solution[r*p.n+c]:null;
 if(!at(y,x)||at(y-dy,x-dx))continue;let cells=[];for(let r=y,c=x;at(r,c);r+=dy,c+=dx)cells.push(r*p.n+c);if(cells.length>1)out.push(cells);
 }return out;}
function countSolutions(words,slots){const used=new Set(),sol=new Map();let count=0;
 function go(remaining){if(count>1)return;if(!remaining.length){count++;return;}
 const opts=remaining.map(c=>({c,a:words.filter(w=>!used.has(w)&&w.length===c.length&&c.every((i,j)=>!sol.has(i)||sol.get(i)===w[j]))})).sort((a,b)=>a.a.length-b.a.length);
 const {c,a}=opts[0];for(const w of a){used.add(w);let added=[];c.forEach((i,j)=>{if(!sol.has(i)){sol.set(i,w[j]);added.push(i);}});go(remaining.filter(x=>x!==c));for(const i of added)sol.delete(i);used.delete(w);}
 }go(slots);return count;}
function occurrences(p,w){const found=new Set();for(let y=0;y<p.n;y++)for(let x=0;x<p.n;x++)for(const [dy,dx] of directions){const cells=[];for(let j=0;j<w.length;j++){const r=y+dy*j,c=x+dx*j;if(r<0||r>=p.n||c<0||c>=p.n||p.solution[r*p.n+c]!==w[j])break;cells.push(r*p.n+c);}if(cells.length===w.length)found.add(cells.slice().sort((a,b)=>a-b).join(','));}return found;}
for(const [k,levels] of Object.entries(bank)){assert.equal(levels.length,5);const seen=new Set();for(let l=0;l<levels.length;l++){
 assert.equal(levels[l].length,(k==='skeleton'?[31,30,18,18,10]:[28,18,13,13,10])[l]);
 for(const p of levels[l]){assert.equal(p.solution.length,p.n*p.rows);const key=p.solution.map(x=>x??'#').join('');assert(!seen.has(key));seen.add(key);assert.equal(new Set(p.words.map(w=>w.answer)).size,p.words.length);
 for(const w of p.words){assert.equal(w.cells.map(i=>p.solution[i]).join(''),w.answer);assert.equal(w.cells.length,w.answer.length);}
 if(k==='skeleton'){const slots=getSlots(p);assert.equal(slots.length,p.words.length);assert(slots.every(c=>p.words.some(w=>same(w.cells,c))));assert.equal(new Set(slots.flat()).size,p.solution.filter(Boolean).length);assert.equal(countSolutions(p.words.map(w=>w.answer),slots),1);}
 else {assert(p.theme);for(const w of p.words){assert(w.clue);assert.equal(occurrences(p,w.answer).size,1);const dr=Math.floor(w.cells[1]/p.n)-Math.floor(w.cells[0]/p.n),dc=w.cells[1]%p.n-w.cells[0]%p.n;assert(directions.slice(0,l===0?2:l===1?4:l===2?6:8).some(([y,x])=>y===dr&&x===dc));assert(w.cells.every((c,j)=>c===w.cells[0]+j*(dr*p.n+dc)));}}
 }
 console.log(k,'level',l+1,'verified',levels[l].length);
 }}

const cross=require('./puzzles.js').catalog.cross;
for(const l of [0,1]){
 const end=[31,34][l];
 assert.equal(cross.count(l),end+6);
 for(let i=end-5;i<end;i++){
  const p=cross.get(i,l),slots=getSlots(p);
  assert.equal(p.theme,'お正月');
  assert.equal(slots.length,4);
  for(const w of p.words){
   assert(slots.some(c=>same(c,w.cells)));
   assert.equal(w.cells.map(j=>p.solution[j]).join(''),w.answer);
   assert(w.clue&&w.alternate&&w.alternate!==w.clue);
  }
 }
}
