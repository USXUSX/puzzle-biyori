const assert=require('node:assert/strict'),P=require('./puzzles.js'),fs=require('fs')
const B=eval(fs.readFileSync('square-test/release-bank.js','utf8')+';releaseBank')
for(const levels of B.square)for(const a of levels){
 const seen=new Set(a.map(p=>JSON.stringify([p.blocks.slice().sort(),p.clues.map(c=>[c.i,c.v,c.s]).sort()])))
 assert.equal(a.length,seen.size)
}
const keys=new Set()
function check(p){
 const key=p.n+'x'+p.rows+':'+p.solution.map(x=>x||'#').join('')
 assert(!keys.has(key));keys.add(key)
 const slots=[]
 for(const d of [1,p.n])for(let i=0;i<p.solution.length;i++){
  if(!p.solution[i]||((d!==1||i%p.n)&&p.solution[i-d]))continue
  const cells=[]
  for(let j=i;p.solution[j]&&(d!==1||j===i||j%p.n);j+=d)cells.push(j)
  if(cells.length>1)slots.push(cells.join())
 }
 assert.deepEqual(slots.sort(),p.words.map(w=>w.cells.join()).sort())
 for(const w of p.words){
  assert.equal(w.answer,w.cells.map(i=>p.solution[i]).join(''))
  assert(w.clue&&w.alternate&&w.clue!==w.alternate)
 }
}
for(let l=0;l<10;l++)for(let i=[26,29,26,26,24,20,10,10,10,10][l]+(l<2?5:0);i<P.catalog.cross.count(l);i++)check(P.catalog.cross.get(i,l))
P.largeCrossBank.slice(2).forEach(check)
assert.equal(keys.size,64)
console.log('Verified all 64 added crosswords and checked square grids for duplicates')
