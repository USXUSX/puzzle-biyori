'use strict';
const assert = require('node:assert/strict');
const bank = require('./kanji-wordplay.js');
const directions = [[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
const name = (k,l,i) => k+' '+(l+1)+'-'+(i+1);

// Derive the slots from the board itself, independently of the answer key.
function slotsFor(p) {
  const at = (r,c) => r>=0 && c>=0 && r<p.rows && c<p.n && p.solution[r*p.n+c];
  const slots = [];
  for (const [dy,dx] of directions.slice(0,2)) {
    for (let r=0; r<p.rows; r++) for (let c=0; c<p.n; c++) {
      if (!at(r,c) || at(r-dy,c-dx)) continue;
      const cells = [];
      for (let y=r,x=c; at(y,x); y+=dy,x+=dx) cells.push(y*p.n+x);
      if (cells.length>1) slots.push(cells);
    }
  }
  return slots;
}
function checkSkeleton(p) {
  const slots = slotsFor(p);
  assert.deepEqual(slots.map(String).sort(),p.words.map(w=>String(w.cells)).sort());
  for (const w of p.words) assert.equal(w.dir,w.cells[1]-w.cells[0]===1?'よこ':'たて');
  const covered = new Set(slots[0]);
  let prior;
  do {
    prior = covered.size;
    for (const s of slots) if (s.some(i=>covered.has(i))) s.forEach(i=>covered.add(i));
  } while (prior!==covered.size);
  assert.equal(covered.size,p.solution.filter(Boolean).length);
  const answers = p.words.map(w=>w.answer);
  let solutions = 0;
  function visit(board,remaining,pool) {
    if (solutions>1) return;
    if (!remaining.length) { solutions++; return; }
    const choices = remaining.map(slot=>({
      slot, words:pool.filter(w=>w.length===slot.length && slot.every((c,i)=>!board[c] || board[c]===w[i]))
    })).sort((a,b)=>a.words.length-b.words.length);
    const {slot,words} = choices[0];
    for (const w of words) {
      const next = board.slice();
      slot.forEach((c,i)=>next[c]=w[i]);
      visit(next,remaining.filter(s=>s!==slot),pool.filter(v=>v!==w));
    }
  }
  visit([],slots,answers);
  assert.equal(solutions,1,'Skeleton must have exactly one arrangement');
}
function checkSearch(p,l) {
  const paths = new Set();
  assert(p.theme && p.n===p.rows && p.solution.every(Boolean));
  for (const {answer,cells} of p.words) {
    const hits = new Set();
    const step = cells[1]-cells[0];
    assert(directions.slice(0,l===2?6:8).some(([dy,dx])=>dy*p.n+dx===step));
    // Search every direction, including those not normally generated at this level.
    for (const [dy,dx] of directions) for (let r=0;r<p.rows;r++) for (let c=0;c<p.n;c++) {
      const path = [];
      for (let i=0;i<answer.length;i++) {
        const y=r+i*dy,x=c+i*dx,j=y*p.n+x;
        if (y<0 || x<0 || y>=p.rows || x>=p.n || p.solution[j]!==answer[i]) break;
        path.push(j);
      }
      if (path.length===answer.length) hits.add(String(path));
    }
    assert.deepEqual([...hits],[String(cells)],answer);
    // The UI accepts either stroke direction, so two answers must never share a path.
    const key = [...cells].sort((a,b)=>a-b).join(',');
    assert(!paths.has(key),answer);
    paths.add(key);
  }
}
const seen = new Set();
for (const [k,levels] of Object.entries(bank)) {
  assert.deepEqual(levels.map(a=>a.length),[0,0,2,2,2]);
  levels.forEach((level,l)=>level.forEach((p,i)=>{
    const id = name(k,l,i);
    assert.equal(p.kanji,true,id);
    assert.equal(p.solution.length,p.n*p.rows,id);
    assert(p.solution.every(v=>v===null || /^\p{Script=Han}$/u.test(v)),id);
    assert(!seen.has(String(p.solution)),id);
    seen.add(String(p.solution));
    assert.equal(new Set(p.words.map(w=>w.answer)).size,p.words.length,id);
    for (const w of p.words) {
      assert.equal(w.cells.map(c=>p.solution[c]).join(''),w.answer,id);
      assert.equal(w.cells.length,w.answer.length,id);
      assert(/^[ぁ-ゖ]+$/.test(w.reading) && w.clue.trim() && !w.clue.includes(w.answer),w.answer);
    }
    if (k==='skeleton') checkSkeleton(p);
    else checkSearch(p,l);
    console.log('PASS',id,p.theme||'唯一解',p.words.length+'語');
  }));
}
assert.equal(seen.size,12);
