'use strict';
const assert=require('node:assert/strict'),bank=require('./large-bank.js'),{proof,clues,metric}=require('./revise-large-dec27.cjs');
let total=0,modified=0,before=0,after=0;
for(const w of bank){
 assert.equal(w.puzzles.length,w.rows*w.columns);
 for(const p of w.puzzles){
  total++;assert.equal(p.solution.length,p.width*p.height);assert.equal(p.colors.length,p.solution.length);
  for(const q of [p,...(p.legacy?[p.legacy]:[])]){
   assert(q.solution.every(v=>v===0||v===1));assert(q.solution.every((v,i)=>!!v===(q.colors[i].toLowerCase()!=='#ffffff')));
   assert.deepEqual(clues(q.solution,q.width,q.height),{rows:q.rows,cols:q.cols});
   // Exhaustive compatible row/column patterns until all cells are forced: no guessing.
   assert(proof(q.solution,q.width,q.height),'Unable to prove '+w.index+':'+p.index);
   const fixed=q.solution.map((v,i)=>q.rows[Math.floor(i/q.width)].join(',')===String(q.width)||q.cols[i%q.width].join(',')===String(q.height));
   assert(fixed.every((v,i)=>!v||q.solution[i]===1));
  }
  if(p.legacy){assert(w.index>=6&&!(w.index===6&&p.index<4));modified++;const a=metric(p.legacy.solution,p.width,p.height),b=metric(p.solution,p.width,p.height);assert(b.score<a.score);before+=a.full;after+=b.full;}
 }
}
assert.equal(total,103);assert.equal(modified,23);console.log('PASS',total,'tiles,',modified,'revisions + legacy; full lines',before,'->',after);
