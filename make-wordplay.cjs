'use strict';
const fs=require('fs'),P=require('./puzzles.js');
const dict=require('./nankuro-dictionary.json').filter(w=>/^[ぁ-ゖー]+$/.test(w)&&w.length>=2&&w.length<=7);
let seed=12272026;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const shuffle=a=>a.map(x=>[rand(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const byChar={};for(const w of dict)for(let i=0;i<w.length;i++)(byChar[w[i]]??=[]).push([w,i]);
const usage={};
function gen(n,target){
 const grid=Array(n*n).fill(null),used=new Set(),placed=[];
 const at=(r,c)=>r<0||c<0||r>=n||c>=n?null:grid[r*n+c];
 function check(w,r,c,d){
 const dr=d===2?1:0,dc=d===1?1:0;
 if(r<0||c<0||r+dr*(w.length-1)>=n||c+dc*(w.length-1)>=n||at(r-dr,c-dc)||at(r+dr*w.length,c+dc*w.length))return 0;
 let hits=0;for(let j=0;j<w.length;j++){const y=r+dr*j,x=c+dc*j,q=at(y,x);
 if(q){if(q.ch!==w[j]||(q.d&d))return 0;hits++;}
 else if(at(y-dc,x-dr)||at(y+dc,x+dr))return 0;}return hits;
 }
 function place(w,r,c,d){const dr=d===2?1:0,dc=d===1?1:0;const cells=[];for(let j=0;j<w.length;j++){const k=(r+dr*j)*n+c+dc*j;grid[k]={ch:w[j],d:(grid[k]?.d||0)|d};cells.push(k);}used.add(w);placed.push({answer:w,cells,dir:d===1?'よこ':'たて'});}
 const first=shuffle(dict.filter(w=>w.length>=3&&w.length<=Math.min(n-1,6))).slice(0,20).sort((a,b)=>(usage[a]||0)-(usage[b]||0))[0];
 place(first,Math.floor(n/2),Math.floor((n-first.length)/2),1);
 while(placed.length<target){
 let best=null;
 for(let i=0;i<grid.length;i++){const q=grid[i];if(!q||q.d===3)continue;const d=q.d===1?2:1;
 for(const [w,j] of byChar[q.ch]||[]){if(used.has(w)||w.length>Math.min(n-1,7))continue;const r=(i/n|0)-(d===2?j:0),c=i%n-(d===1?j:0),hit=check(w,r,c,d);if(!hit)continue;
 const score=hit*7+w.length*.25-(usage[w]||0)*1.3+rand()*8;
 if(!best||score>best.score)best={w,r,c,d,score};}}
 if(!best)break;place(best.w,best.r,best.c,best.d);
 }
 if(placed.length<target)return null;
 return {n,rows:n,solution:grid.map(q=>q?.ch||null),words:placed};
}
function proof(p){
 const words=p.words,slots=words.map(w=>w.cells),bank=words.map(w=>w.answer),a=Array(slots.length).fill(-1),used=new Set(),letters=Array(p.n*p.rows).fill(null);let solutions=0,visits=0;
 function dfs(){
 if(++visits>25000||solutions>1)return;
 let best=-1,opts=null;
 for(let i=0;i<slots.length;i++)if(a[i]===-1){const q=bank.flatMap((w,j)=>!used.has(j)&&w.length===slots[i].length&&slots[i].every((c,k)=>!letters[c]||letters[c]===w[k])?[j]:[]);
 if(!q.length)return;
 if(!opts||q.length<opts.length){best=i;opts=q;}}
 if(best<0){solutions++;return;}
 for(const j of opts){const added=[];a[best]=j;used.add(j);slots[best].forEach((c,k)=>{if(!letters[c]){letters[c]=bank[j][k];added.push(c);}});dfs();for(const c of added)letters[c]=null;used.delete(j);a[best]=-1;}
 }
 dfs();return {solutions,visits};
}
const themes={
'果物':{'みかん':'皮をむくと小さな房に分かれる冬の果物。','りんご':'赤や青の丸い果物。','いちご':'赤い実の表面につぶつぶがある。','すいか':'緑のしま模様で中が赤い夏の果物。','ぶどう':'小さな実が房になって実る。','もも':'うぶ毛のある甘い果物。','めろん':'網目模様の皮で熟すと甘く香る。','なし':'みずみずしくしゃりしゃりした食感。','ばなな':'黄色く細長く曲がった果物。','かき':'秋に熟し、干しても食べる。','さくらんぼ':'赤い小さな実が柄でつながる。','びわ':'橙色の実に大きな種がある。','きうい':'茶色い毛のある皮、中は緑色。','れもん':'黄色く酸っぱい柑橘。','すもも':'甘酸っぱい小ぶりの夏の果物。'},
'動物':{'うさぎ':'長い耳でぴょんぴょん跳ねる。','きりん':'首がとても長い。','ぞう':'長い鼻と大きな耳。','らいおん':'雄にはたてがみがある。','ぱんだ':'白黒の模様で笹が好き。','こあら':'ユーカリの葉を食べる。','たぬき':'丸い顔とふさふさの尾。','きつね':'とがった鼻と大きな尾。','りす':'木の実を集める小動物。','かば':'水辺にすむ大きな口の動物。','しまうま':'白黒のしま模様の馬。','らっこ':'仰向けで貝を割る。','いるか':'海で跳ねる賢い哺乳類。','くま':'冬眠する大きな動物。','さる':'木登りが得意な霊長類。'},
'花':{'さくら':'春にお花見をする淡い花。','すみれ':'春に小さな紫の花を咲かせる。','たんぽぽ':'黄色い花のあと白い綿毛になる。','ひまわり':'夏に太陽のような大きな花。','あさがお':'朝に花を開くつる植物。','あじさい':'梅雨に丸く集まって咲く。','こすもす':'秋桜とも書く。','ばら':'とげがあり香り高い。','ゆり':'大きな花びらが特徴。','すいせん':'冬から春に黄色や白の花。','つばき':'厚い葉を持ち冬に咲く花。','なでしこ':'細かく裂けた花びらがある。','りんどう':'秋に青紫色の花を咲かせる。','ぼたん':'大輪の豪華な花。','きく':'秋に咲く日本で親しまれる花。'},
'野菜':{'きゅうり':'細長く緑色で漬物にもする。','なす':'紫色の皮を持つ。','とまと':'赤く熟して生でも食べる。','にんじん':'橙色の根菜。','だいこん':'白く長い根菜。','かぼちゃ':'切ると黄色い実の野菜。','れたす':'サラダによく使う葉野菜。','きゃべつ':'葉が重なり丸くなる。','じゃがいも':'ポテトチップスの材料。','たまねぎ':'切ると涙が出ることがある。','れんこん':'断面に穴が開いている。','ごぼう':'土の中に伸びる細長い根菜。','ぴーまん':'緑色で中が空洞の野菜。','おくら':'切ると星形になり粘りがある。','ねぎ':'薬味によく使う長い野菜。'},
'鳥':{'すずめ':'町でよく見る小さな茶色い鳥。','つばめ':'春に渡ってきて軒下に巣を作る。','はと':'公園などでよく見る鳥。','からす':'真っ黒で賢い鳥。','うぐいす':'春にホーホケキョと鳴く。','ふくろう':'夜に活動する丸い目の鳥。','かわせみ':'青い羽で水辺の魚を捕る。','つる':'長い脚の縁起の良い鳥。','はくちょう':'白く長い首の水鳥。','かも':'水面を泳ぐ鳥。','にわとり':'卵を産み朝に鳴く。','あひる':'家畜として飼われる水鳥。','きじ':'桃太郎のお供の一羽。','とんび':'空で輪を描くように飛ぶ。','めじろ':'目の周りが白い小鳥。'},
'台所':{'やかん':'湯を沸かす取っ手のある道具。','なべ':'煮物を作る容器。','ふらいぱん':'焼いたり炒めたりする平たい道具。','まないた':'材料を切るとき下に敷く板。','ほうちょう':'食材を切る刃物。','おたま':'汁物をすくう道具。','しゃもじ':'ご飯をよそう道具。','ざる':'水気を切る網状の道具。','ぼうる':'混ぜたりこねたりする容器。','ふきん':'食器などを拭く布。','おさら':'料理を盛る平たい食器。','ちゃわん':'ご飯を盛る器。','はし':'二本で食べ物をつまむ。','こっぷ':'飲み物を入れる器。','すぷーん':'液体や小さな食べ物をすくう。'},
'海の生き物':{'まぐろ':'寿司の赤身でおなじみの魚。','たい':'お祝いの席で出る赤い魚。','あじ':'干物やフライでよく食べる魚。','さば':'青魚で味噌煮にする。','いわし':'群れで泳ぐ小さな青魚。','たこ':'八本の足を持つ。','いか':'十本の腕を持つ。','くらげ':'透明でふわふわ漂う。','ひとで':'星形の海の生き物。','うに':'とげに覆われる海の生き物。','あわび':'一枚貝で高級食材。','ほたて':'扇形の殻を持つ貝。','えび':'長いひげと曲がった体。','かに':'はさみと硬い甲羅で横歩き。','いるか':'海で生活する哺乳類。'},
'楽器':{'ぴあの':'白黒の鍵盤を弾く。','ぎたー':'弦を指やピックで弾く。','ばいおりん':'弓で弦をこすって音を出す。','たいこ':'皮をたたいて音を出す。','ふるーと':'横に構えて息を吹く。','とらんぺっと':'金管楽器で明るい音がする。','くらりねっと':'黒い管とリードを使う。','はーもにか':'口に当てて吹いたり吸ったりする。','かすたねっと':'二枚の板を打ち合わせる。','たんばりん':'輪の周りに金属の小皿がある。','こと':'長い胴に張った弦を爪で弾く。','しゃみせん':'三本の弦をばちで弾く。','しゃくはち':'竹で作る縦笛。','おかりな':'陶器製の小さな笛。','すず':'振るとちりんと鳴る。'},
'和菓子':{'だんご':'丸めた生地を串に刺すこともある。','どらやき':'丸い皮であんをはさんだ菓子。','ようかん':'あんを寒天で固めた菓子。','もなか':'ぱりっとした皮であんを包む。','まんじゅう':'小麦粉などの皮であんを包む。','だいふく':'もちであんを包む。','おはぎ':'もち米をあんで包む。','せんべい':'米などを薄く焼いた菓子。','あられ':'小粒の米菓。','かりんとう':'棒状に揚げて糖蜜をからめる。','わらびもち':'柔らかく弾力がありきなこをかける。','さくらもち':'塩漬けの葉で包まれた春の菓子。','かしわもち':'大きな葉で包む端午の節句の菓子。','くずもち':'冷やして黒蜜などをかける。','みたらし':'甘辛いたれをかけた串団子。'},
'身の回り':{'とけい':'時刻を知る道具。','かがみ':'自分の姿を映す。','かさ':'雨の日にさす。','くつ':'外に出るとき足にはく。','まくら':'寝るとき頭の下に置く。','ふとん':'寝るとき体に掛けたり敷いたりする。','めがね':'視力を補ったり目を守る。','はさみ':'二つの刃で紙などを切る。','えんぴつ':'芯で文字を書く。','けしごむ':'鉛筆の文字を消す。','かばん':'荷物を入れて持ち歩く。','てぬぐい':'手を拭く細長い布。','くし':'髪を整える道具。','はぶらし':'歯を磨く道具。','たおる':'体の水分を拭き取る布。'},
'昆虫':{'ちょう':'花の蜜を吸いひらひら飛ぶ。','とんぼ':'長い胴と大きな目がある。','かぶとむし':'雄に立派な角がある。','くわがた':'大きなはさみのようなあご。','せみ':'夏に木で大きな声で鳴く。','ほたる':'夜にお尻を光らせる。','あり':'行列で餌を運ぶ小さな虫。','はち':'花の蜜を集めたり巣を作ったりする。','ばった':'長い後ろ脚で跳ねる。','かまきり':'鎌のような前脚を持つ。','こおろぎ':'秋にリーリーと鳴く。','すずむし':'鈴のような音で鳴く。','てんとうむし':'丸い背に点々模様がある。','あめんぼ':'水面をすいすい移動する。','みのむし':'葉や小枝の袋に入っている幼虫。'},
'冬':{'こたつ':'布団を掛けた暖房器具。','ゆきだるま':'雪玉を重ねて作る。','てぶくろ':'手にはめて寒さを防ぐ。','まふらー':'首に巻く防寒具。','すとーぶ':'部屋を暖める器具。','おでん':'具材をだしで煮た温かい料理。','なべ':'卓上で具を煮ながら食べる料理。','みかん':'冬にこたつで食べることもある柑橘。','おもち':'正月に焼いたり雑煮に入れたりする。','おせち':'正月に食べる料理。','おとしだま':'正月に子供へ渡すことが多い。','しも':'寒い朝に地面に白くできる。','つらら':'屋根などから下がる氷。','ゆたんぽ':'お湯を入れて寝床を暖める。','はつゆき':'その年の冬に初めて降る雪。'}
};
const dirs=[[[0,1],[1,0]],[[0,1],[1,0],[0,-1],[-1,0]],[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1]],[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]];
const fillers='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわんがぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽゃゅょっー';
function findAll(board,n,w,dd){let out=[];for(let r=0;r<n;r++)for(let c=0;c<n;c++)for(const [dy,dx] of dd){let cells=[];for(let i=0;i<w.length;i++){const y=r+i*dy,x=c+i*dx;if(y<0||y>=n||x<0||x>=n||board[y*n+x]!==w[i])break;cells.push(y*n+x);}if(cells.length===w.length)out.push(cells);}return out;}
function searchGen(n,target,level,theme){
 const pool=Object.keys(themes[theme]).filter(w=>w.length<=n),dd=dirs[Math.min(level,3)],grid=Array(n*n).fill(''),entries=[];
 for(const w of shuffle(pool).slice(0,target).sort((a,b)=>b.length-a.length)){
 let best=null;
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)for(const [dy,dx] of dd){const cells=[];let overlap=0;for(let i=0;i<w.length;i++){const y=r+i*dy,x=c+i*dx;if(y<0||y>=n||x<0||x>=n)break;const j=y*n+x;if(grid[j]&&grid[j]!==w[i])break;if(grid[j])overlap++;cells.push(j);}if(cells.length!==w.length)continue;
 const score=rand()*10+overlap*(level>=3?2:-2);if(!best||score>best.score)best={cells,score};
 }if(!best)return null;best.cells.forEach((c,i)=>grid[c]=w[i]);entries.push({answer:w,cells:best.cells,clue:themes[theme][w]});}
 for(let tries=0;tries<100;tries++){const board=grid.map(v=>v||fillers[Math.floor(rand()*fillers.length)]);let ok=true;for(const w of pool){const expected=entries.find(e=>e.answer===w),matches=findAll(board,n,w,dirs[3]);const unique=new Set(matches.map(a=>[...a].sort((a,b)=>a-b).join(',')));if(expected?unique.size!==1||!matches.some(a=>a.join(',')===expected.cells.join(',')):unique.size!==0){ok=false;break;}}if(ok)return {n,rows:n,theme,solution:board,words:shuffle(entries)};}
 return null;
}
const sk=[],ws=[],seen=new Set(),skConf=[[7,5],[8,7],[9,9],[11,11],[13,14]],wsConf=[[8,8],[9,9],[10,10],[12,12],[14,14]],themeNames=Object.keys(themes);
for(let l=0;l<5;l++){
 const goal=l<4?13:10;const a=[],b=[];
 for(let i=0;i<1500&&a.length<goal;i++){const p=gen(...skConf[l]);if(!p)continue;const key=p.solution.join('');if(seen.has(key))continue;const pr=proof(p);if(pr.solutions!==1||pr.visits>25000)continue;seen.add(key);a.push({...p,proof:pr});for(const w of p.words)usage[w.answer]=(usage[w.answer]||0)+1;}
 for(let i=0;i<3000&&b.length<goal;i++){const theme=themeNames[(b.length+l*3)%themeNames.length],p=searchGen(...wsConf[l],l,theme);if(!p)continue;const key=p.solution.join('');if(seen.has(key))continue;seen.add(key);b.push(p);}
 if(a.length!==goal||b.length!==goal)throw Error('stock '+l+' '+a.length+' '+b.length);
 sk.push(a);ws.push(b);console.log('level',l+1,a.length,b.length,'skeleton proof visits',a.map(x=>x.proof.visits).join(','));
}
fs.writeFileSync('wordplay-bank.js','const WordplayBank='+JSON.stringify({skeleton:sk,wordsearch:ws})+';\nif(typeof module!=="undefined")module.exports=WordplayBank;\n');
