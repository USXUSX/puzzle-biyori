'use strict';
const assert=require('node:assert/strict');
const bank=require('./kanji-nankuro.js');
const {dictionary,extra,build}=require('./make-kanji-nankuro.cjs');
assert.deepEqual(bank,build());
assert.deepEqual(bank.map(q=>q.length),[0,0,4,2,2,2,2,2]);
const vocabulary=[...dictionary.keys(),...extra];
assert.equal(new Set(vocabulary).size,vocabulary.length);

// Test all compatible dictionary words using only the visible candidates,
// printed numbers and givens. Neither clues nor answer cells guide the search.
function solve(p,letters){
 const slots=p.words.map(w=>{
  const codes=w.cells.map(i=>p.number[i]);
  return vocabulary.filter(word=>word.length===codes.length&&[...word].every((c,j)=>
   letters.has(c)&&word.indexOf(c)===codes.indexOf(codes[j])
  )).map(word=>codes.map((id,j)=>[id,word[j]]));
 });
 const answers=[];
 function search(remaining,values,inverse){
  if(answers.length>1)return;
  if(!remaining.length){answers.push(values);return;}
  let next=null,options=null;
  for(const i of remaining){
   const choices=slots[i].filter(pairs=>pairs.every(([id,c])=>
    (!values[id]||values[id]===c)&&(!inverse[c]||inverse[c]===id)));
   if(!choices.length)return;
   if(!options||options.length>choices.length){next=i;options=choices;}
  }
  for(const pairs of options){
   const a={...values},b={...inverse};
   for(const [id,c] of pairs){a[id]=c;b[c]=id;}
   search(remaining.filter(i=>i!==next),a,b);
  }
 }
 search(slots.map((_,i)=>i),p.given,Object.fromEntries(Object.entries(p.given).map(([id,c])=>[c,+id])));
 return answers;
}
const seen=new Set();
for(const [level,questions] of bank.entries())for(const p of questions){
 assert(p.kanji);
 const {n,rows,number,solution,given,words}=p;
 assert.equal(rows.length,n);
 assert(rows.every(row=>row.length===n&&/^[#\p{Script=Han}]+$/u.test(row)));
 assert(!seen.has(rows.join('/')));seen.add(rows.join('/'));
 assert.deepEqual(solution,[...rows.join('')].map(c=>c==='#'?null:c));
 assert.equal(number.length,n*n);
 const codes={},letters=new Set(solution.filter(Boolean)),counts={};
 assert(letters.size<=30);
 for(const [i,c] of solution.entries()){
  const id=number[i];
  if(!c){assert.equal(id,0);continue;}
  assert(Number.isInteger(id)&&id>0&&id<=letters.size);
  assert(!codes[id]||codes[id]===c);
  codes[id]=c;
  counts[id]=(counts[id]||0)+1;
 }
 assert.equal(Object.keys(codes).length,letters.size);
 for(const [k,c] of Object.entries(given))assert.equal(codes[k],c);
 assert(Object.keys(given).length>=3);
 assert.equal(letters.size-Object.keys(given).length,2*level+3);
 assert(Object.keys(codes).filter(k=>!given[k]&&counts[k]>=2).length>=3);
 const expected=[];
 for(const dir of ['たて','よこ'])for(let r=0;r<n;r++){
  const cells=Array.from({length:n},(_,i)=>dir==='たて'?i*n+r:r*n+i);
  const line=cells.map(i=>solution[i]||'#').join('');
  for(const m of line.matchAll(/[^#]{2,}/g))expected.push(dir+':'+cells.slice(m.index,m.index+m[0].length));
 }
 assert.deepEqual(words.map(w=>w.dir+':'+w.cells).sort(),expected.sort());
 const answers=words.map(w=>w.cells.map(i=>solution[i]).join(''));
 assert.equal(new Set(answers).size,words.length);
 for(const [j,w] of words.entries()){
  assert(/^[ぁ-ゖ]+$/.test(w.reading));
  assert(w.clue&&!w.clue.includes(answers[j]));
  assert.deepEqual({reading:w.reading,clue:w.clue},dictionary.get(answers[j]));
 }
 const connected=new Set(words[0].cells);
 for(let size=0;size!==connected.size;){
  size=connected.size;
  for(const w of words)if(w.cells.some(i=>connected.has(i)))w.cells.forEach(i=>connected.add(i));
 }
 assert.equal(connected.size,solution.filter(Boolean).length);
 assert.deepEqual(solve(p,letters),[codes]);
 console.log('PASS level',level+1,n+'×'+n,words.length+' words',letters.size+' keys',letters.size-Object.keys(given).length+' unknowns');
}
console.log('Verified',seen.size,'unique puzzles in a',vocabulary.length,'word dictionary');
