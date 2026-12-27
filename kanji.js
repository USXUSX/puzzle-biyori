'use strict';
// The on-disk kana banks are append-only. Track how many of each kind have
// been played so that adding a question cannot change an existing board.
const KanjiMix=(()=>{
 function install(catalog,banks){
  const kana={},length=(k,l)=>banks[k]?.[l]?.length||0;
  function select(k,l,s){
   const done=s.kanjiDone||0, left=length(k,l)-done;
   const remaining=kana[k].count(l)-(s.serial-done);
   if(remaining<=0)return left>0;
   if(!left)return false;
   if(s.isKanji!==undefined)return s.isKanji;
   // An old slot always refers to a kana puzzle, including a completed
   // result screen. Start distributing additions only after "next".
   if(s.kanjiDone===undefined&&s.serial>0)return false;
   if(s.nextKanji==null){
    const spacing=Math.round(remaining/(left+.5));
    s.nextKanji=s.serial+Math.min(remaining,done?Math.max(1,spacing):Math.min(3,Math.floor(spacing/2)));
   }
   return s.serial>=s.nextKanji;
  }
  function advance(s){
   if(s.isKanji){s.kanjiDone++;delete s.nextKanji;}
   delete s.isKanji;
   s.serial++;
  }
  for(const [k,levels] of Object.entries(banks)){
   const c=catalog[k];
   kana[k]={count:c.count,get:c.get};
   c.count=l=>kana[k].count(l)+length(k,l);
   c.get=(i,l,slot)=>{
    if(i<0||i>=c.count(l))return null;
    if(!length(k,l))return kana[k].get(i,l);
    // The two-argument accessor enumerates a fresh player's sequence.
    const s=slot||{serial:0,kanjiDone:0};
    if(!slot)while(s.serial<i){s.isKanji=select(k,l,s);advance(s);}
    s.isKanji=select(k,l,s);
    s.kanjiDone??=0;
    if(!s.isKanji)return kana[k].get(i-s.kanjiDone,l);
    const p=levels[l][s.kanjiDone];
    return k==='nankuro'?{...p,givens:p.number.map(id=>p.given[id]||0)}:p;
   };
  }
  // Keep old record IDs stable, also after more kana are appended.
  const recordId=s=>s.isKanji?5000+s.kanjiDone:s.serial-(s.kanjiDone||0);
  return {advance,recordId,length};
 }
 return {install};
})();
if(typeof module!=='undefined')module.exports=KanjiMix;
