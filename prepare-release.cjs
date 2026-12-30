'use strict';
// Release helper: generates a stable asset fingerprint and a version endpoint.
// Run from this project's folder before publishing any new puzzle or UI.
const {createHash}=require('node:crypto');
const {readFileSync,writeFileSync}=require('node:fs');
const files=['daily.js','compact-search.js','play-ui.js','app.js','style.css','puzzles.js','sudoku-bank.js','store.js','large-bank.js','wordplay-bank.js','wordplay.js','kanji-cross.js','kanji-nankuro.js','kanji-wordplay.js','kanji.js'];
const preview=['square-test/release-bank.js','square-test/expansion.js','clear-stamp.svg','square-test/kanji-boards.js','square-test/boards.js','square-test/square.css','square-test/square.js','square-test/samples.js','square-test/samples.css','square-test/examples.js'];
const previews=['square-test/index.html','square-test/samples.html'].map(previewPath=>{
const previewHTML=readFileSync(previewPath,'utf8').replace(/\?v=[a-f0-9]{12}/g,'');
return {previewPath,previewHTML};
});
const htmlPath='index.html';
const current=readFileSync(htmlPath,'utf8');
const cleaned=current
 .replace(/\n<meta name="app-version" content="[^"]*">/g,'')
 .replace(/\?v=[a-f0-9]{12}/g,'');
const h=createHash('sha256');
for(const file of [...files,...preview])h.update(file).update(readFileSync(file));
h.update(cleaned);for(const {previewHTML} of previews)h.update(previewHTML);
const hash=h.digest('hex').slice(0,12);
let html=current;
const meta='<meta name="app-version" content="'+hash+'">';
if(html.includes('<meta name="app-version"')){
 html=html.replace(/<meta name="app-version" content="[^"]*">/,meta);
}else{
 const anchor='<meta name="theme-color" content="#f4f0e7">';
 if(!html.includes(anchor))throw Error('Theme-color tag not found in index.html');
 html=html.replace(anchor,anchor+'\n'+meta);
}
for(const file of files){
 const escaped=file.replace(/\./g,'\\.');
 const re=new RegExp('(href|src)="'+escaped+'(?:\\?v=[^"]*)?"','g');
 html=html.replace(re,(_match,attr)=>attr+'="'+file+'?v='+hash+'"');
}
for(const {previewPath,previewHTML} of previews)writeFileSync(previewPath,previewHTML.replace(/(href|src)="([^"]+\.(?:js|css))"/g,(_,attr,file)=>attr+'="'+file+'?v='+hash+'"'));
writeFileSync(htmlPath,html);
writeFileSync('version.json',JSON.stringify({version:hash})+'\n');
process.stdout.write('Release version '+hash+'\n');
