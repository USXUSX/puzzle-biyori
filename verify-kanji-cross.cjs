'use strict';
const assert = require('node:assert/strict');
const bank = require('./kanji-cross.js');
const {solved} = require('./puzzles.js');
const shapes=new Set(),seen=new Set();
assert.deepEqual(bank.map(level=>level.length),[0,0,4,4,4,3,2,2,2,2]);
for(const [level,puzzles] of bank.entries())for(const p of puzzles){
 const {n,rows,solution,words,tray}=p;
 assert.equal(p.kanji,true);
 assert(n>1&&n<=9&&rows>1&&rows<=9);
 assert.equal(solution.length,n*rows);
 assert.equal(words.length,level+2);
 assert.deepEqual([...new Set(solution.filter(Boolean))].sort(),[...tray].sort());
 assert(tray.length<=30&&tray.every(c=>/^\p{Script=Han}$/u.test(c)));
 const shape=[n,rows,solution.map(c=>c?'X':'-').join('')].join('/');
 assert(!shapes.has(shape),'Duplicate layout '+p.title);shapes.add(shape);
 // Derive all slots again from the grid, including any unintended adjacent words.
 const slots=[];
 for(const [dir,dx,dy] of [['よこ',1,0],['たて',0,1]]){
  const lit=(x,y)=>x>=0&&x<n&&y>=0&&y<rows&&solution[y*n+x];
  for(let y=0;y<rows;y++)for(let x=0;x<n;x++){
   if(!lit(x,y)||lit(x-dx,y-dy))continue;
   const cells=[];
   for(let c=x,r=y;lit(c,r);c+=dx,r+=dy)cells.push(r*n+c);
   if(cells.length>1)slots.push({dir,cells});
  }
 }
 const stamp=w=>w.dir+w.cells.join(',');
 assert.deepEqual(words.map(stamp).sort(),slots.map(stamp).sort());
 const starts=[...new Set(slots.map(w=>w.cells[0]))].sort((a,b)=>a-b);
 const reached=new Set([words[0].cells[0]]);
 const grid=Array(solution.length).fill(0);
 for(let pass=0;pass<words.length;pass++)for(const w of words)if(w.cells.some(i=>reached.has(i)))for(const i of w.cells)reached.add(i);
 assert.equal(reached.size,solution.filter(Boolean).length);
 for(const w of words){
  const {answer,reading,clue,alternate,cells,label,dir}=w;
  assert(!seen.has(answer),'Repeated answer '+answer);
  seen.add(answer);
  assert(/^[ぁ-ん]+$/.test(reading)&&typeof reading==='string');
  assert(clue&&alternate&&clue!==alternate);
  assert(!clue.includes(answer)&&!alternate.includes(answer),'Answer appears in clue '+answer);
  assert.equal(label,dir+' '+(starts.indexOf(cells[0])+1));
  assert.equal(cells.map(c=>solution[c]).join(''),answer);
  for(const [i,c] of cells.entries())grid[c]=answer[i];
 }
 assert(solved(p,grid,'cross'));
 grid[words[0].cells[0]]=0;
 assert(!solved(p,grid,'cross'));
}
console.log('PASS',shapes.size,'kanji crosswords and',seen.size,'distinct answers. All slots, connections, hints, labels, keys and clear conditions checked.');
