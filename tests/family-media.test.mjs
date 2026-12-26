// Run with Node 22+ using node --test tests/family-media.test.mjs. No network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import JSZip from '../vendor/jszip-3.10.1.min.js';
import {onRequestPost as resolve} from '../functions/api/daily-commentary.js';
import {onRequestGet as audio} from '../functions/api/study-audio.js';
import {discoverMidweek} from '../functions/_shared/meeting-sync.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('index.html');
const client=(...files)=>{
 const c=vm.createContext({Date,Promise,URL,Response,fetch,setTimeout,clearTimeout,console});
 c.window=c;
 for(const file of files)vm.runInContext(read(file),c);
 return c;
};
const segment=(start,end)=>{
 const a=html.indexOf(start),b=html.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);
 return html.slice(a,b);
};
const sample='Uma árvore no jardim abriga pássaros durante toda a manhã de verão.';
const second='As folhas recebem uma chuva fina ao longo da tarde de sábado.';
const clip={start:1,end:3,label:'Teste',url:'https://test.jw-cdn.org/test.mp3'};
const part={title:'Sábado, 26 de dezembro',date:'12-26',blocks:[
 {kind:'p',text:'Sábado, 26 de dezembro'},
 {kind:'p',text:'Exemplo. — Mat. 6:33.'},
 {kind:'p',text:sample+' '+second+' w24.07 24–25 §§ 1-2'}]};
const book={id:'essential-daily-2026',year:2026,sections:[part]};
test('PWA version, syntax, controls and asset paths agree',()=>{
 const {version}=JSON.parse(read('version.json')),sw=read('sw.js');
 assert.ok(sw.includes('RELEASE="'+version+'"'));
 for(const page of [html,read('remote.html')]){
  assert.ok(page.includes('name="family-media-version" content="'+version+'"'));
  for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
  for(const m of page.matchAll(/<script src="([^"]+)"/g))assert.ok(sw.includes('"'+m[1]+'"'),m[1]);
 }
 const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const m of html.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.includes(m[1]),m[1]);
});
test('Brasília midnight, ordinal date, local book and corrupt/duplicate day',()=>{
 const c=client('epub-reader.js');
 const clock=vm.runInContext(segment('function studyToday()', 'var dailyFollow=')+'studyToday',c);
 const index=c.FamilyEpub.todayIndex;
 c.Date=class extends Date{static now(){return Date.parse('2027-01-01T02:59:59Z')}};
 assert.equal(clock().getDate(),31);
 c.Date.now=()=>Date.parse('2027-01-01T03:00:00Z');
 assert.equal(clock().getFullYear(),2027);assert.equal(clock().getDate(),1);
 assert.equal(c.FamilyEpub.dateHeading('Sexta-feira, 1.º de janeiro'), '01-01');
 const date=new Date(2026,11,26);
 assert.equal(index(book,date),0);
 for(const sections of [[part,part],[{date:'12-26'}],[]])assert.equal(index({...book,sections},date),-1);
 assert.equal(index(book,clock()),-1);
});
test('weekly discovery requires one matching date and issue, including New Year',async t=>{
 const one={title:'4–10 de janeiro: Título de teste',track:1,file:{url:'https://test.jw-cdn.org/mwb_T_202701_01.rtf'}};
 let rows=[one];
 t.mock.method(globalThis,'fetch',async url=>{
  assert.match(url,/issue=202701/);
  return Response.json({files:{T:{RTF:rows}}});
 });
 const day=Date.parse('2027-01-04T04:01:00Z');
 assert.equal((await discoverMidweek(day)).title,'Título de teste');
 rows=[one,one];assert.equal(await discoverMidweek(day),null);
 rows=[{...one,title:'11–17 de janeiro: Outro título'}];assert.equal(await discoverMidweek(day),null);
});
test('numbered Bible headings and article 2026604',async t=>{
 const c=client();
 vm.runInContext(read('essential-library.js').replace('root.FamilyEssential={','root.FamilyEssential={chapterRows,'),c);
 for(const title of ['Ezequiel','1 Samuel','2 Reis','3 João']){
  const rows=[title+' 1','1 Texto',title+' 2','1 Texto'].map(text=>({text}));
  assert.equal(c.FamilyEssential.chapterRows(rows,1,2)[0].text,'1 Texto');
 }
 t.mock.method(globalThis,'fetch',async()=>Response.json({files:{T:{MP3:[{file:{url:clip.url},docid:2026604,duration:40}]}}}));
 const r=await audio({request:new Request('https://example.org/?kind=meeting&doc=2026604')});
 assert.equal(r.status,200);
});
test('daily commentary: authenticated, page range, compressed EPUB, exact markers and rejection of ambiguity',async t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-12-26T12:00:00Z'));
 const env={STUDY_CLOUD_AUTHORIZED:'true',REMOTE_DB:{prepare:()=>({bind:()=>({first:async()=>({ok:1})})})}};
 const make=()=>new Request('https://example.org/api/daily-commentary?date=2026-12-26&citation='+encodeURIComponent('w24.07 24–25 §§ 1-2'),{method:'POST',headers:{Authorization:'Bearer '+'a'.repeat(48)},body:sample+' '+second});
 const zip=new JSZip(),doc=2024486;
 const article='<body><p class="qu" id="p3">Questão</p><p class="sb" id="p4">'+sample+'</p><p class="sb" data-pid="7"><span data-pnum="2" class="parNum"/> '+second+'</p></body>';
 zip.file('OEBPS/'+doc+'.xhtml',article);
 const packed=()=>zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
 const markers=[4,7].map((id,i)=>({mepsParagraphId:id,startTime:'00:00:0'+(i*4),duration:'00:00:03'}));
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.includes('fileformat=EPUB'))return Response.json({files:{T:{EPUB:[{file:{url:'https://test.jw-cdn.org/w_T_202407.epub'}}]}}});
  if(url.endsWith('.epub'))return new Response(await packed());
  assert.match(url,/fileformat=MP3&docid=2024486/);
  return Response.json({files:{T:{MP3:[{file:{url:clip.url},docid:doc,duration:10,markers:{documentId:doc,markers}}]}}});
 });
 const run=()=>resolve({request:make(),env});
 assert.equal((await resolve({request:make(),env:{}})).status,503);
 const d=await (await run()).json();assert.equal(d.doc,doc,JSON.stringify(d));assert.deepEqual(d.clips.map(c=>c.id),[4,7]);
 markers.push(markers[1]);assert.equal((await run()).status,422);markers.pop();
 zip.file('OEBPS/2024487.xhtml',article);assert.equal((await run()).status,422);
});
test('Bible starts independently, official commentary can retry alone without speech synthesis',async()=>{
 const c=client('study-audio.js','daily-reader.js'),a=c.FamilyStudyAudio;
 const p=a.plan(book,part),date=new Date(2026,11,26);
 assert.equal(p.bible.book,40);assert.equal(c.FamilyDailyReader.verseIndex(part,p.bible),1);assert.equal(p.citation,'w24.07 24–25 §§ 1-2');
 assert.equal(a.bibleRef({blocks:[{text:'Teste. — 1 Cor. 6:18, 19.'}]}).last,19);
 let reply,bibleCalls=0;
 c.fetch=async url=>{
  if(url.startsWith('/audio/'))return new Response(null,{status:404});
  if(url.includes('kind=bible')){bibleCalls++;return Response.json({kind:'bible',clips:[clip]});}
  return new Promise(r=>{reply=r;});
 };
 const reading=await a.loadDaily(p,date,'key');
 assert.equal(reading.clips[0].stage,'bible');reply(Response.json({error:'Teste'},{status:422}));
 assert.equal((await reading.next).error,'Teste');
 const retry=a.loadDaily(p,date,'key',true);
 reply(Response.json({kind:'daily-commentary',date:'2026-12-26',first:1,last:1,sourceFormat:'EPUB',clips:[{...clip,paragraph:1}]}));
 assert.equal((await retry).clips[1].stage,'commentary');assert.equal(bibleCalls,1);
});
test('closing the reader prevents stale commentary from starting',async()=>{
 const c=client();let started=0;
 const r={nextComment:Promise.resolve({clips:[clip]})};
 Object.assign(c,{clearInterval,epubAudioTimer:null,epubAudioTimeout:null,epubAudio:{pause(){}},epubSpeechNote(){},epubAudioRun:r,document:{hidden:false},epubOfficialPrepare(){started++;}});
 vm.runInContext(segment('function continueDaily(r)', 'function epubOfficialFail('),c);
 c.continueDaily(r);c.epubAudioRun=null;await r.nextComment;assert.equal(started,0);
 c.epubAudioRun=r;c.continueDaily(r);await Promise.resolve();assert.equal(started,1);
});
test('offline cached reading opens without a cloud request, even with corrupt records',async()=>{
 const c=client('epub-reader.js');
 let opened,requests=0;
 Object.assign(c,{activeView:'daily',epubBook:null,familyKey:'',document:{hidden:false,addEventListener(){}},
  navigator:{onLine:false},addEventListener(){},$(){return {focus(){}};},
  epubStore:{...c.FamilyEpub,list:async()=>[null,{year:2026,sections:[{date:'12-26'}],saved:2},book],
   cloudToday(){requests++;}},epubOpen(b){opened=b;}});
 c.Date=class extends Date{static now(){return Date.parse('2026-12-26T13:00:00Z')}};
 vm.runInContext(segment('function worshipDateKey(', 'function worshipWeek(')+segment('function studyToday()', '$("daily-official").onclick='),c);
 await c.epubOpenToday();assert.equal(opened,book);assert.equal(requests,0);
});
test('TV: waiting for commentary, optional announcement failure, retry and stale callbacks',async()=>{
 const c=client();
 const ui={},notes=[],prepared=[];
 const r={dailyCombined:true,index:0,phase:'playing',clips:[{...clip,stage:'bible'}],nextComment:Promise.resolve({clips:[{stage:'bridge'},{...clip,stage:'commentary'}]})};
 Object.assign(c,{clearInterval,epubAudioTimer:null,epubAudioTimeout:null,epubAudio:{pause(){},currentTime:3},epubSpeechNote(t){notes.push(t);},epubAudioRun:r,document:{hidden:false},epubOfficialPrepare(o){prepared.push(o.clips[o.index].stage);o.phase='loading';},epubAudioPlan:{citation:'w24.07 25 § 1'},epubDailyMode:()=>true,
 epubOfficialStop(){c.epubAudioRun=null;},$:id=>ui[id]??={hidden:true,focus(){}}});
 vm.runInContext(segment('function epubClipName(', 'function epubOfficialPrepare(')+segment('function epubOfficialCheck()', 'function epubOfficialPlay('),c);
 c.epubOfficialCheck();assert.equal(r.phase,'waiting');await Promise.resolve();
 assert.deepEqual(prepared,['bridge']);c.epubOfficialFail('optional');assert.deepEqual(prepared,['bridge','commentary']);
 c.epubOfficialFail('media');assert.equal(ui['daily-retry-comment'].hidden,false);assert.equal(c.epubAudioRun,null);
});
test('TV Back dismisses pairing only once',()=>{
 const c=client();let dismiss=0,home=0;
 const handlers=[];
 Object.assign(c,{theater:false,activeView:'meetings',showView(){home++;},$(){return {hidden:false,click(){dismiss++;}};},
 document:{addEventListener(_,fn,capture){if(capture)handlers.unshift(fn);else handlers.push(fn);}}});
 for(const l of html.split('\n').filter(l=>l.startsWith('document.addEventListener("keydown"')&&(/remote-dismiss|library-return/.test(l))))vm.runInContext(l,c);
 for(const keyCode of [461,27,10009]){
  let done=false;
  for(const fn of handlers)if(!done)fn({keyCode,preventDefault(){},stopImmediatePropagation(){done=true;}});
 }
 assert.equal(dismiss,3);assert.equal(home,0);
});
