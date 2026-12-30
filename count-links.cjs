// Enumerate degree-constrained edge covers. A fixed component cannot contain
// a cycle or different numbered endpoints. Split bridges into two tracks.
module.exports=function countLinks({paths,n=5,via=[],walls=[],portal=[],bridge}){
 const N=n*n+(bridge==null?0:1),labels=Array(N).fill(0),need=Array(N).fill(2),edges=[]
 for(const v of walls)need[v]=0
 paths.forEach((path,k)=>{
  for(const v of [path[0],path.at(-1)]){labels[v]=k+1;need[v]=1}
  for(const v of via)if(path.includes(v))labels[v]=k+1
 })
 const track=(v,d)=>v===bridge&&d===n?n*n:v
 for(let i=0;i<n*n;i++)for(const d of [1,n]){
  if(d===1&&i%n===n-1||i+d>=n*n||!need[i]||!need[i+d])continue
  edges.push([track(i,d),track(i+d,d)])
 }
 if(portal.length)edges.push(portal)
 const initial=new Int8Array(edges.length)
 if(portal.length)initial[edges.length-1]=1
 let budget=100000
 function solve(s){
  if(--budget<0)return 2
  const parent=Array.from({length:N},(_,i)=>i),tag=labels.slice(),req=need.slice()
  function find(x){while(parent[x]!==x)x=parent[x];return x}
  function add(i){
   const [x,y]=edges[i],u=find(x),v=find(y)
   if(u===v||tag[u]&&tag[v]&&tag[u]!==tag[v])return false
   parent[u]=v;tag[v]||=tag[u];req[x]--;req[y]--;s[i]=1
   return true
  }
  for(let i=0;i<s.length;i++)if(s[i]===1&&!add(i))return 0
  for(;;){
   const options=Array.from({length:N},()=>[])
   for(let i=0;i<s.length;i++)if(!s[i]){
    const [x,y]=edges[i],u=find(x),v=find(y)
    if(!req[x]||!req[y]||u===v||tag[u]&&tag[v]&&tag[u]!==tag[v])s[i]=-1
    else{options[x].push(i);options[y].push(i)}
   }
   let change=false,best
   for(let v=0;v<N;v++){
    const a=options[v]
    if(req[v]<0||req[v]>a.length)return 0
    if(req[v]&&req[v]===a.length){
     for(const i of a)if(!s[i]&&!add(i))return 0
     change=true;break
    }
    if(a.length&&(!best||a.length<best.length))best=a
   }
   if(change)continue
   if(!best)return bridge!=null&&find(bridge)===find(n*n)?0:1
   const i=best[0],t=s.slice();t[i]=1;s[i]=-1
   const k=solve(t)
   return k>=2?2:Math.min(2,k+solve(s))
  }
 }
 return solve(initial)
}
