'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {square,link:[links],nono:[pictures]}=vm.runInNewContext(fs.readFileSync('square-test/release-bank.js','utf8')+';releaseBank')
const ui=vm.runInNewContext(fs.readFileSync('play-ui.js','utf8')+';PlayUI')
for(const [k,m,a] of [...square.map((a,m)=>['square',m,a]),['link',0,links],['nono',0,pictures]]){
 assert.deepEqual(Array.from(a,l=>l.length),Array.from(ui.stock(k,m)))
}
for(const [m,levels] of square.entries())for(const p of levels.flat()){
 const {n,blocks,clues}=p
 const all=Array.from({length:n*n},(_,i)=>i).filter(i=>!blocks.includes(i))
 const options=Array.from({length:n*n},()=>[])
 let found=0
 for(const a of all)for(let w=1;w<=n-a%n;w++)for(let h=1;h<=n-Math.floor(a/n);h++){
  const cells=Array.from({length:w*h},(_,i)=>a+i%w+Math.floor(i/w)*n)
  if(blocks.some(i=>cells.includes(i)))continue
  const matches=clues.filter(c=>cells.includes(c.i))
  if(matches.length!==1)continue
  const q=matches[0]
  if(q.v!==[w*h,0,2*(w+h)][m]||q.s&&q.s!==(w===h?'□':w>h?'↔':'↕'))continue
  if(q.a===a&&q.w===w&&q.h===h)found++
  for(const i of cells)options[i].push(cells)
 }
 assert.equal(found,clues.length)
 function count(left){
  if(!left.size)return 1
  let n=0
  const first=[...left].sort((a,b)=>options[a].length-options[b].length)[0]
  for(const cells of options[first])if(cells.every(i=>left.has(i))){
   const next=new Set(left)
   for(const i of cells)next.delete(i)
   n+=count(next)
   if(n>1)break
  }
  return n
 }
 assert.equal(count(new Set(all)),1)
}
const P=require('./puzzles.js'),countLinks=require('./count-links.cjs')
for(let l=0;l<7;l++){
 if(l<5){
  const c=P.catalog.nono
  assert.equal(c.count(l),[34,32,31,32,33][l])
  for(let i=l<2?21:24;i<c.count(l);i++){
   const p=c.get(i,l)
   assert.equal(P.nonoCount(p.rows,p.cols),1,p.title)
   assert.equal(P.picBank.filter(q=>q.width===p.width&&q.solution.join()===p.solution.join()).length,1,p.title)
  }
 }
 const c=P.catalog.link
 for(let i=0;i<c.count(l);i++){
  const p=c.get(i,l)
  assert(P.linkSolved(p,p.solution))
  if(i>=c.count(l)-[20,20,15,15,10,10,10][l])assert.equal(countLinks({n:p.n,paths:p.solution}),1)
 }
}
for(const {paths,via=[],walls=[],bridge,portal=[]} of links.flat()){
 assert.equal(countLinks({paths,via,walls,bridge,portal}),1)
 const cells=paths.flat()
 assert(paths.length<=5)
 for(let i=0;i<25;i++)assert.equal(cells.filter(x=>x===i).length,walls.includes(i)?0:bridge===i?2:1)
 const ends=paths.flatMap(a=>[a[0],a.at(-1)])
 for(const i of [...via,...portal,bridge])assert(!ends.includes(i))
 for(const a of paths)for(let i=1;i<a.length;i++){
  assert(P.linkAdjacent(a[i],a[i-1],5)||portal.includes(a[i])&&portal.includes(a[i-1]))
  if(a[i]===bridge)assert.equal(a[i]-a[i-1],a[i+1]-a[i])
 }
}
assert.equal(new Set(pictures.flat().map(p=>p[1].join())).size,166)
function variants(line){
 const runs=line.match(/([1-4])\1*/g)||[],out=[]
 function place(i,str){
  if(str.length>line.length)return
  if(i===runs.length){out.push(str.padEnd(line.length,'0'));return}
  for(let j=+(str.at(-1)===runs[i][0]);j<=line.length-str.length-runs[i].length;j++)place(i+1,str+'0'.repeat(j)+runs[i])
 }
 place(0,'');return out
}
function unique(grid){
 let cols=[...grid[0]].map((_,i)=>variants(grid.map(row=>row[i]).join('')))
 let rows=grid.map(variants)
 for(let k=0;k<35;k++){
  let changed=false
  for(let i=0;i<rows.length;i++){
   const sets=cols.map(c=>new Set(c.map(s=>s[i])))
   const a=rows[i].filter(s=>sets.every((s1,j)=>s1.has(s[j])))
   if(!a.length)return false
   if(a.length<rows[i].length)changed=true
   rows[i]=a
  }
  if(rows.every(a=>a.length===1)&&cols.every(a=>a.length===1))return true
  ;[rows,cols]=[cols,rows]
  if(!changed&&k>0)return false
 }
 return false
}
for(const [name,g] of pictures.flat()){
 assert(new Set(g.join('').replaceAll('0','')).size>=2)
 assert(unique(g),name)
}
console.log('Verified 490 square, 220 trick, 166 color and all normal links')
