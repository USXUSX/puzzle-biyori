"""Browser checks with isolated storage. All requests are served from local files."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parent
url='https://biyori.test/'
def local(route):
    req=route.request
    assert req.url.startswith(url) and req.method=='GET', req.url
    filename=req.url[len(url):].split('?')[0] or 'index.html'
    assert Path(filename).name==filename
    path=root/filename
    if path.is_file():
        route.fulfill(path=path)
    else:
        route.fulfill(status=404)

def check(engine):
    browser=engine.launch()
    ctx=browser.new_context(viewport=dict(width=820,height=1180),has_touch=True,locale='ja-JP',service_workers='block')
    ctx.route('**/*',local)
    page=ctx.new_page()
    page.set_default_timeout(3000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    ev=page.evaluate
    def tap(a):
        page.locator('button[data-a="'+a+'"]').first.tap()
    def shot(name):
        if len(sys.argv)>1:
            page.screenshot(path=str(Path(sys.argv[1])/(engine.name+'-'+name+'.png')))
    def badges():
        return ev('Array.from(document.querySelectorAll(".card-added"),x=>x.closest("button").dataset.a)')
    assert not errors,errors
    assert not badges()
    ev("""() => {
        delete state.stockSeen;
        for(const k in catalog)state.unlockSchedule[k]={level:catalog[k].levels.length,at:0};
        state.levels.cross=2;
        state.slots['cross:2']={serial:3,moves:[],data:null,ms:55};
        persist()
    }""")
    page.reload()
    assert sorted(badges())==['open:cross','open:nankuro','open:skeleton']
    assert ev('document.querySelectorAll(".card-new").length')==1
    shot('home')
    tap('open:cross')
    assert ev('!game.p.kanji && game.s.serial===3 && game.s.ms===55')
    tap('home')
    page.reload()
    assert sorted(badges())==['open:nankuro','open:skeleton']
    ev('state.stockSeen.cross--;persist()')
    page.reload()
    assert 'open:cross' in badges()
    tap('open:skeleton')
    tap('wp-mode:wordsearch')
    tap('home')
    assert 'open:skeleton' not in badges()
    ev('state.stockSeen.skeleton--;render()')
    tap('open:skeleton')
    assert ev('game.k')=='wordsearch'
    tap('home')
    assert 'open:skeleton' not in badges()
    ev("""() => {
      window.tryBoard=(k,l=2,j=0)=>{
       const key=k+':'+l;
       const s=state.slots[key]={serial:0,data:null,ms:0};
       while(true){
        const p=catalog[k].get(s.serial,l,s);
        if(!p)throw Error('no board');
        if(s.isKanji&&s.kanjiDone===j)break;
        mix.advance(s);
       }
       begin(k,l);
      };
    }""")
    for k in ['skeleton','wordsearch','cross','nankuro']:
        ev('tryBoard("'+k+'")')
        assert ev('game.p.kanji && document.body.classList.contains("is-kanji")')
        if k in ('cross','nankuro'):
            assert ev('document.querySelectorAll(".kanji-key").length===new Set(game.p.solution.filter(Boolean)).size && !document.querySelector(".kana-special")')
            pos=ev('game.selected')
            ch=ev('game.p.solution[game.selected]')
            tap('key:'+ch)
            assert ev('values()['+str(pos)+']')==ch
            if k=='nankuro':
                assert ev('game.p.number.every((v,i)=>v!==nkCode()||values()[i]===game.p.solution[i])')
                assert ev('!!document.querySelector(".kanji-key.used-letter") && !!document.querySelector(".kanji-key.fixed-letter:disabled")')
            tap('undo')
            tap('redo')
            tap('cell:'+str(pos))
            tap('key:0')
            assert not ev('values()['+str(pos)+']')
        elif k=='skeleton':
            tap('wp-set:'+ev('game.p.words[0].answer'))
            assert ev('values()[0]===game.p.words[0].answer')
            tap('undo')
        else:
            points=ev("""() => {const g=document.querySelector('.wordplay-grid').getBoundingClientRect(),n=game.p.n,c=game.p.words[0].cells;return [c[0],c.at(-1)].map(i=>[g.x+g.width*(i%n+.5)/n,g.y+g.height*(Math.floor(i/n)+.5)/n]);}""")
            page.mouse.move(*points[0]);page.mouse.down();page.mouse.move(*points[1]);page.mouse.up()
            assert ev('values()[0]===1')
        shot(k)
        tap('hint')
        assert ev('game.s.hintsUsed===0 && !document.querySelector(".kanji-reading")')
        tap('hint')
        assert ev('game.s.hintsUsed===0 && !!document.querySelector(".kanji-reading")'),k
        shot(k+'-reading')
        tap('hint')
        if k=='cross':tap('cross-answer-yes')
        assert ev('game.s.hintsUsed===1')
        saved=ev('[values(),game.s.serial,game.s.kanjiDone,game.s.hintsUsed,game.p.solution]')
        assert ev('state.playRecords.at(-1).puzzleSerial===5000')
        tap('home')
        tap('open:'+('skeleton' if k=='wordsearch' else k))
        assert ev('[values(),game.s.serial,game.s.kanjiDone,game.s.hintsUsed,game.p.solution]')==saved
        if k=='wordsearch':
            remaining=ev("""() => {const g=document.querySelector('.wordplay-grid').getBoundingClientRect(),n=game.p.n;return game.p.words.filter((w,i)=>!values()[i]).map(w=>[w.cells[0],w.cells.at(-1)].map(i=>[g.x+g.width*(i%n+.5)/n,g.y+g.height*(Math.floor(i/n)+.5)/n]));}""")
            for start,end in remaining:
                page.mouse.move(*start);page.mouse.down();page.mouse.move(*end);page.mouse.up()
        else:
            ev("""() => {
             const {p,k}=game;
             const click=a=>{const b=document.querySelector('button[data-a="'+a+'"]');if(!b||b.disabled)throw Error(a);b.click()};
             if(k==='skeleton'){
              for(const [j,w] of p.words.entries()){
               if(values()[j]===w.answer)continue;
               const c='cell:'+w.cells[0];click(c);if(game.word!==j)click(c);
               click('wp-set:'+w.answer);
              }
             }else for(const [j,ch] of p.solution.entries()){
              if(!ch||values()[j]===ch)continue;
              click('cell:'+j);click('key:'+ch);
             }
            }""")
        assert ev('game.s.finished')=='solved'
        tap('next')
        assert ev('!game.p.kanji && !game.s.hintsUsed && !game.s.data')
        tap('home')
    assert not badges()
    for width,height in [(820,1180),(1180,820),(1024,768),(590,820),(390,844)]:
        page.set_viewport_size(dict(width=width,height=height))
        bounds=ev("""() => {
         let issues=[],minKey=100,minCell=100;
         for(const [k,bank] of Object.entries({...KanjiWordplay,cross:KanjiCross,nankuro:KanjiNankuro})){
          bank.forEach((level,l)=>level.forEach((_,j)=>{
           tryBoard(k,l,j);
           const footer=document.querySelector('#game-footer').getBoundingClientRect();
           for(const sel of ['.kanji-key','.cross-board','.wp-cell','.nk-cell','.kanji-keyboard','.wordplay-grid','.wp-words']){
            const items=document.querySelectorAll(sel);
            if(!items.length)continue;
            const a=items[0].getBoundingClientRect(),b=items[items.length-1].getBoundingClientRect();
            if(a.width<1||a.height<1||a.left<-.5||b.right>innerWidth+1||b.bottom>footer.top+2)issues.push([k,l,j,sel,a.width,b.right,b.bottom,footer.top]);
            if(innerWidth>=700&&sel==='.wp-words'&&items[0].scrollHeight>items[0].clientHeight+2)issues.push([k,l,j,'list height',items[0].scrollHeight,items[0].clientHeight]);
            if(sel==='.kanji-key')minKey=Math.min(minKey,a.height);
            if(sel==='.wp-cell'||sel==='.nk-cell')minCell=Math.min(minCell,a.height);
           }
          }));
         }
         return {issues,minKey,minCell};
        }""")
        print(engine.name,width,height,len(bounds['issues']),'issues','min key height',round(bounds['minKey']),'min cell',round(bounds['minCell']),flush=True)
        assert not bounds['issues'],bounds['issues'][:4]
        if width in [820,1180,390]:
            for k,l in [('skeleton',4),('wordsearch',4),('nankuro',7),('cross',9)]:
                ev('tryBoard("'+k+'",'+str(l)+',1)')
                shot(k+'-'+str(width))
    ev('navigate("home")')
    page.reload()
    tap('open:cross')
    assert ev('game.p.kanji && game.s.kanjiDone===1')
    assert not errors,errors
    print('PASS',engine.name,'input, hints, legacy progress, results, save and reload, badge cycles and layout',flush=True)
    browser.close()
with sync_playwright() as pw:
    for engine in (pw.chromium,pw.webkit):check(engine)
