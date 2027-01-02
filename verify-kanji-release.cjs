'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {kanjiBank}=require('./square-test/kanji-boards.js')
const ui=vm.runInNewContext(fs.readFileSync('play-ui.js','utf8')+';PlayUI')
assert.equal(kanjiBank.length,3)
for(const [m,levels] of kanjiBank.entries()){
 assert.deepEqual(levels.map(a=>a.length),Array.from(ui.stock('kanji',m)))
 assert.equal(new Set(levels.flat().map(p=>JSON.stringify(p))).size,25)
 for(const [i,rows] of levels.entries()){
  assert(ui.levelFor('kanji',m)>=i+1)
  for(const q of rows){
   if(m===0){
    assert.equal(q.keys.length,q.tips.length)
    const grid=new Map()
    for(const [x,y,s,v] of q.bands)Array.from(s).forEach((c,j)=>{
     const key=[x+(v?0:j),y+(v?j:0)].join()
     if(grid.has(key))assert.equal(grid.get(key),c)
     grid.set(key,c)
    })
    Array.from(q.keys).forEach((c,j)=>{assert(q.bank.includes(c));assert([...grid.values()].includes(String(j)))})
   }else if(m===1){
    for(const [c,parts,shape,meaning,reading,given=[]] of q){
     assert(c&&meaning&&reading&&shape)
     assert.equal(parts.length,['right','three','bottom'].includes(shape)?3:2)
     assert(given.length<parts.length&&given.every(j=>parts[j]))
    }
   }else{
    assert.equal(q.nodes.length,q.xy.length)
    assert.equal(q.clues.length,q.open.length)
    assert.equal(q.read.split(' ').length,q.open.length)
    assert.equal(new Set(q.open.map(i=>q.nodes[i])).size,q.open.length)
    for(const w of q.words)for(let i=1;i<w.length;i++){
     const [a,b]=q.xy[w[i-1]],[x,y]=q.xy[w[i]]
     assert((a===x)!==(b===y))
     assert(!q.xy.some(([u,v])=>a===x?u===a&&(v-b)*(v-y)<0:v===b&&(u-a)*(u-x)<0))
    }
   }
   ui.complete('kanji',m+':'+(i+1))
  }
 }
 assert(!ui.hasStock('kanji',m))
}
assert.equal(ui.score('kanji'),75)
console.log('PASS kanji 75')
