const assert=require('node:assert/strict')
const {pictures,links}=require('node:vm').runInNewContext(require('fs').readFileSync('square-test/examples.js','utf8')+';({pictures,links})')
for(const [k,{paths,via=[],portal=[],bridge,walls=[]}] of links.entries()){
 const ids=paths.flat(),ends=paths.flatMap(a=>[a[0],a.at(-1)])
 for(let i=0;i<25;i++)assert.equal(ids.filter(x=>x===i).length,walls.includes(i)?0:i===bridge?2:1,k+' at '+i)
 for(let x of [...via,...portal,bridge].filter(x=>x!=null))assert(!ends.includes(x))
 for(const a of paths)for(let i=1;i<a.length;i++){
  const x=a[i-1],y=a[i]
  assert(Math.abs(x%5-y%5)+Math.abs(Math.floor(x/5)-Math.floor(y/5))===1||portal.includes(x)&&portal.includes(y))
  if(y===bridge)assert.equal(y-x,a[i+1]-y)
 }
}
const {holes,builds,routes,wordLayouts}=require('./square-test/kanji-boards.js')
for(const [i,h] of holes.entries()){
 const cells=new Map(),inputs=new Map()
 for(const [x,y,word,v] of h.bands){
  assert(word.length>=2&&word.length<=4)
  ;[...word].forEach((c,j)=>{
   const id=[x+(v?0:j),y+(v?j:0)].join(',')
   if(cells.has(id))assert.equal(cells.get(id),c)
   cells.set(id,c)
   if(/\d/.test(c)){
    if(inputs.has(c))assert.equal(inputs.get(c),id)
    inputs.set(c,id)
   }
  })
 }
 assert.deepEqual([...inputs.keys()].sort(),[...h.keys].map((_,j)=>String(j)))
 assert.equal(new Set(h.bank).size,[6,8,9,12,16][i])
 assert([...h.keys].every(c=>h.bank.includes(c)))
 assert.equal(builds[i].length,[2,2,3,4,4][i])
 const r=routes[i],points=wordLayouts[i]
 assert.equal(new Set(points.map(String)).size,r.words.length)
 r.words.forEach((a,j)=>r.words.forEach((b,k)=>{
  if(a.at(-1)===b[0])assert.equal(Math.abs(points[j][0]-points[k][0])+Math.abs(points[j][1]-points[k][1]),1)
 }))
 assert.equal(r.xy.length,r.nodes.length)
 assert.equal(r.open.length,r.clues.length)
 assert.equal(r.open.length,r.read.split(' ').length)
 assert.equal(new Set(r.open.map(j=>r.nodes[j])).size,r.open.length)
 for(const word of r.words)word.slice(1).forEach((b,j)=>{
  const [x,y]=r.xy[b], [u,v]=r.xy[word[j]]
  assert((x===u)!==(y===v))
 })
}
const compact=require('node:vm').runInNewContext(require('fs').readFileSync('compact-search.js','utf8')+';compactSearch')
require('./wordplay-bank.js').wordsearch[4].forEach((p,i)=>{
 const [grid,paths]=compact[i]
 assert.equal(grid.length,144)
 p.words.forEach((w,j)=>assert.equal(paths[j].map(c=>grid[c]).join(''),w.answer))
})
function variants(line){
 const runs=line.match(/([1-4])\1*/g)||[],out=[]
 function place(i,str){
  if(str.length>line.length)return
  if(i===runs.length){out.push(str.padEnd(line.length,'0'));return}
  for(let j=+(str.at(-1)===runs[i][0]);j<=line.length-str.length-runs[i].length;j++)place(i+1,str+'0'.repeat(j)+runs[i])
 }
 place(0,'');return out
}
for(const [name,grid] of pictures){
 assert([grid[0],grid.at(-1),... [0,-1].map(i=>grid.map(r=>r.at(i)).join(""))].every(line=>/[1-4]/.test(line)),name)
 const cols=[...grid[0]].map((_,i)=>variants(grid.map(row=>row[i]).join('')))
 const rows=grid.map(variants)
 function solve(y,cs){
  if(y===rows.length)return 1
  let n=0
  for(const row of rows[y]){
   const next=cs.map((c,i)=>c.filter(x=>x[y]===row[i]))
   if(next.every(c=>c.length))n+=solve(y+1,next)
  }
  return n
 }
 assert.equal(solve(0,cols),1,name)
}
