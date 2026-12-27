'use strict';
const assert=require('node:assert/strict'),{catalog}=require('./puzzles.js');
const wp=require('./wordplay-bank.js');
const banks={...require('./kanji-wordplay.js'),cross:require('./kanji-cross.js'),nankuro:require('./kanji-nankuro.js')};
for(const k of Object.keys(wp))catalog[k]={count:l=>wp[k][l].length,get:(i,l)=>wp[k][l][i]||null};
const base=Object.fromEntries(Object.keys(banks).map(k=>[k,{...catalog[k]}]));
const mix=require('./kanji.js').install(catalog,banks);
let total=0,legacyCases=0;
for(const [k,levels] of Object.entries(banks)){
 const c=catalog[k],kana=base[k],indices=[];
 for(const [l,kanji] of levels.entries()){
  const n=kana.count(l),count=c.count(l);
  assert.equal(count,n+kanji.length);
  if(l<2)assert.equal(kanji.length,0);
  else assert(kanji.length/count>=.1&&kanji.length/count<=.2);
  total+=kanji.length;
  for(let old=0;old<=n;old++){
   legacyCases++;
   const s={serial:old},seen=new Set(),sequence=[];
   for(let i=old;i<count;i++){
    const p=c.get(s.serial,l,s);
    assert(p);
    if(i===old&&old<n)assert.deepEqual(p,kana.get(old,l));
    assert.deepEqual(c.get(s.serial,l,JSON.parse(JSON.stringify(s))),p);
    if(!old)assert.deepEqual(c.get(i,l),p);
    const id=mix.recordId(s);
    assert(!seen.has(id));seen.add(id);
    if(p.kanji){
     assert.deepEqual(p.solution,kanji[id-5000].solution);sequence.push(i+1);
     assert(p.words.every(w=>w.clue&&w.reading));
     if(['cross','nankuro'].includes(k))assert(new Set(p.solution.filter(Boolean)).size<=30);
     if(k==='nankuro')assert.deepEqual(p.givens,p.number.map(num=>p.given[num]||0));
    }else assert.deepEqual(p,kana.get(id,l));
    mix.advance(s);
   }
   assert.equal(c.get(s.serial,l,s),null);
   assert.equal(sequence.length,kanji.length);
   for(let j=old;j<n;j++)assert(seen.has(j));
   if(!old&&kanji.length){indices.push('L'+(l+1)+' '+sequence.join('/')+' of '+count);assert(sequence.every((v,i)=>!i||v>sequence[i-1]+1));}
  }
 }
 console.log(k,indices.join(', '));
}
console.log('PASS',total,'kanji, all',legacyCases,'previous progress positions, stable IDs, unlock ranges and replay');
