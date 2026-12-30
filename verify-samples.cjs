const assert=require('node:assert/strict')
const {pictures,links,fill,build,chains}=require('node:vm').runInNewContext(require('fs').readFileSync('square-test/examples.js','utf8')+';({pictures,links,fill,build,chains})')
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
for(const [a] of fill)assert.equal(a.length,5)
for(const [a,r,h] of chains)assert(a.length===r.length+1&&r.length===h.length)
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
