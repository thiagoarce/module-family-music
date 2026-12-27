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
 assert.deepEqual(Array.from((await retry).clips,c=>c.stage),['commentary']);assert.equal(bibleCalls,1);
});
test('daily playback requests only Bible and Watchtower recordings, including fallback',async()=>{
 const c=client('study-audio.js'),a=c.FamilyStudyAudio,requests=[];
 const plan=a.plan(book,part),date=new Date(2026,11,26);
 let offline=false;
 c.fetch=async url=>{
  requests.push(url);
  if(url.includes('kind=bible'))return offline?new Response(null,{status:503}):Response.json({kind:'bible',clips:[clip,{...clip,start:4,end:6}]});
  if(url.startsWith('/api/daily-commentary?'))return Response.json({kind:'daily-commentary',date:'2026-12-26',first:1,last:1,sourceFormat:'MP3',clips:[{...clip,paragraph:1}]});
  throw Error('Unexpected request');
 };
 const reading=await a.loadDaily(plan,date,'key');
 const sequence=[...reading.clips,...(await reading.next).clips];
 assert.deepEqual(sequence.map(x=>x.stage),['bible','bible','commentary']);
 assert.ok(sequence.every(x=>x.url===clip.url));
 offline=true;
 const fallback=await a.loadDaily(plan,date,'key');
 assert.equal(fallback.verseMissing,true);
 assert.deepEqual(Array.from(fallback.clips,x=>x.stage),['commentary']);
 assert.equal(requests.length,4);
 assert.ok(requests.every(url=>url.startsWith('/api/')));
});
test('closing the reader prevents stale commentary from starting',async()=>{
 const c=client();let started=0;
 const r={nextComment:Promise.resolve({clips:[clip]})};
 Object.assign(c,{clearInterval,epubAudioTimer:null,epubAudioTimeout:null,epubAudio:{pause(){}},epubSpeechNote(){},epubAudioRun:r,epubAudioPlan:null,document:{hidden:false},epubOfficialPrepare(){started++;}});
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
test('TV: verse leads directly to commentary and a failed track can be retried',async()=>{
 const c=client();
 const ui={},notes=[],prepared=[];
 const r={dailyCombined:true,index:0,phase:'playing',clips:[{...clip,stage:'bible'}],nextComment:Promise.resolve({clips:[{...clip,stage:'commentary'}]})};
 Object.assign(c,{clearInterval,epubAudioTimer:null,epubAudioTimeout:null,epubAudio:{pause(){},currentTime:3},epubSpeechNote(t){notes.push(t);},epubAudioRun:r,document:{hidden:false},epubOfficialPrepare(o){prepared.push(o.clips[o.index].stage);o.phase='loading';},epubAudioPlan:{citation:'w24.07 25 § 1'},epubDailyMode:()=>true,
 epubOfficialStop(){c.epubAudioRun=null;},$:id=>ui[id]??={hidden:true,focus(){}}});
 vm.runInContext(segment('function epubClipName(', 'function epubOfficialPrepare(')+segment('function epubOfficialCheck()', 'function epubOfficialPlay('),c);
 c.epubOfficialCheck();assert.equal(r.phase,'waiting');await Promise.resolve();
 assert.deepEqual(prepared,['commentary']);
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

import {onRequestPost as familySync} from '../functions/api/family-sync.js';
import {watchtowerByDate,meetingSync} from '../functions/_shared/meeting-sync.js';

test('study sync preserves private fields and old clients cannot erase shared progress',async t=>{
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('CREATE TABLE family_profiles(key_hash TEXT PRIMARY KEY,revision INTEGER,state TEXT,updated INTEGER)');
 const env={REMOTE_DB:{prepare:sql=>({bind:(...params)=>({
  first:async()=>db.prepare(sql).get(...params),run:async()=>db.prepare(sql).run(...params)
 })})}};
 const send=async body=>{
  const r=await familySync({env,request:new Request('https://example.org/api/family-sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  return {status:r.status,...await r.json()};
 };
 const create=await send({action:'create',state:{}});
 assert.equal(create.status,200);
 const key=create.key,now=Date.now();
 const row={key:'point:2026-W52:watchtower',value:11,updated:now};
 const marks={study:[{...row,notes:'never transmit',verseText:'ignore'}, {key:'secret',value:1,updated:now},{key:'week:2026-W99:midweek',value:1,updated:now}]};
 const saved=await send({action:'write',revision:1,shareStudy:true,state:marks,key});
 assert.deepEqual(saved.state.study,[row]);
 const oldRead=await send({action:'read',key});assert.equal(oldRead.state.study,undefined);
 const legacy=await send({action:'write',revision:2,state:{favorites:['jw:test|pt-BR']},key});
 assert.equal(legacy.status,200);
 const recent=await send({action:'read',shareStudy:true,key});
 assert.deepEqual(recent.state.study,[row]);assert.deepEqual(recent.state.favorites,['jw:test|pt-BR']);
 const conflict=await send({action:'write',revision:2,state:{study:[]},shareStudy:true,key});
 assert.equal(conflict.status,409);assert.deepEqual(conflict.state.study,[row]);
 assert.equal((await send({action:'read',key:'0'.repeat(48),shareStudy:true})).status,404);
});
test('two devices can undo a completion, resume by part and merge simultaneous changes deterministically',()=>{
 const c=client('family-sync-core.js'),core=c.FamilySyncCore;
 const key='week:2026-W53:midweek',base={study:[{key,value:1,updated:5}]};
 const a={study:[{key,value:0,updated:10},{key:'point:2026-W53:midweek',value:8,updated:11}]};
 const b={study:[...base.study,{key:'day:2026-12-28',value:1,updated:8}]};
 const merged=core.merge(base,a,b);
 assert.equal(merged.study.length,3);
 assert.equal(merged.study.find(r=>r.key===key).value,0);
 assert.ok(core.equal(merged,core.merge(base,b,a)));
 assert.ok(core.equal(core.merge(base,merged,b),merged));
 assert.equal(core.restore('midweek',[{label:'Abertura'},{label:'8. Título'}],8),1);
 assert.equal(core.restore('watchtower',[{first:1},{first:3},{first:6}],6),2);
 assert.equal(core.restore('watchtower',[{first:2},{first:2}],2),-1);
 assert.equal(core.restore('midweek',[{label:'3. Título'}],1),-1);
 assert.equal(core.sorted({}).study.length,0);
});
test('only the selected workbook part opens a unique local chapter or lesson',()=>{
 const c=client('congregation-study.js'),s=c.FamilyCongregationStudy;
 const reference=text=>s.reference([{text}],'wcg');
 assert.equal(reference('wcg introdução da seção 2, linha do tempo e cap. 22'),22);
 assert.equal(reference('wcg cap. 22 e 23'),null);
 assert.equal(reference('cap. 22'),null);
 assert.equal(s.reference([{text:'(4 min) (th lição 2)'}],'th'),2);
 const make=(pub,title)=>({name:pub+'_T.epub',sections:[{title,blocks:[{text:title},{text:'Título'},{text:'Exemplo'}]}]});
 const chapter=make('wcg','CAPÍTULO 22'),lesson=make('th','LIÇÃO 2');
 assert.equal(s.local([chapter,lesson],'wcg',22,'2026-W52').meetingContext.kind,'congregation');
 assert.equal(s.local([chapter,lesson],'th',2,'2026-W52').meetingContext.kind,'lesson');
 assert.equal(s.local([chapter,chapter],'wcg',22,'2026-W52'),null);
 assert.equal(s.local([chapter],'wcg',2,'2026-W52'),null);
});
test('publication code can appear on the section introduction, before the chapter link',()=>{
 const c=client();
 vm.runInContext(read('functions/api/congregation-study.js').split('export async function onRequestPost')[0],c);
 const link=(id,text)=>'<a href="/pt/wol/pc/r5/lp-t/202026408/'+id+'/0">'+text+'</a>';
 const header='<h3>8. Estudo bíblico de congregação</h3>';
 const section=header+link(9,'wcg introdução da seção 2,')+link(10,'linha do tempo')+' e '+link(11,'cap. 22');
 assert.equal(c.weeklyCitation(section).chapter,22);
 assert.equal(c.weeklyCitation(section+link(12,'cap. 23')),null);
 assert.equal(c.weeklyCitation(header+link(11,'cap. 22')),null);
 assert.equal(c.workbookPath('<a href="/pt/wol/d/r5/lp-t/202026408">Apostila Vida e Ministério</a>'),'/pt/wol/d/r5/lp-t/202026408');
});
test('A Sentinela: reject ambiguous dates, recover full audio when WOL is unavailable',async t=>{
 const doc=2026604,now=Date.parse('2026-12-26T12:00:00Z');
 let duplicate=false;
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.startsWith('https://wol.'))return new Response(null,{status:403});
  if(url.includes('fileformat=MP3'))return Response.json({files:{T:{MP3:[{file:{url:clip.url},docid:doc,duration:34}]}}});
  const row={title:'21-27 de dezembro: Artigo teste',docid:doc,file:{url:'https://test.jw-cdn.org/w_T_202610_04.rtf'}};
  return Response.json({files:{T:{RTF:url.includes('issue=202610')?(duplicate?[row,row]:[row]):[]}}});
 });
 assert.equal((await watchtowerByDate(now)).doc,doc);
 duplicate=true;assert.equal(await watchtowerByDate(now),null);
 const sync=await meetingSync(doc);
 assert.equal(sync.audio.track.id,doc);
 assert.equal(sync.audio.track.end,34);assert.equal(sync.audio.groups.length,0);
});
test('date and range discovery across years works with prior-year local issues',()=>{
 const c=client('meeting-material.js','study-audio.js');
 vm.runInContext(segment('function worshipWeek(', 'function worshipFormat(')+segment('function workbookReading(', 'function epubPrepSetup('),c);
 const w=c.worshipWeek(new Date(2027,0,4),0);
 const book={meetingImport:true,name:'w_T_202611.epub',title:'A Sentinela',sections:[{title:'4-10 de janeiro',blocks:[{text:'Exemplo'}]}]};
 assert.equal(c.FamilyMeetingMaterial.find([book],w,'watchtower').index,0);
 const section={title:'4-10 de janeiro',blocks:[{text:'EZEQUIEL 7–8'}]};
 assert.equal(c.workbookReading(null,section).last,8);
});
test('two app sessions share study actions only after opt-in, independently from the transcript panel',()=>{
 const makeClient=()=>{
  const c=client('family-sync-core.js'),ui={},storage=new Map();
  Object.assign(c,{
   $:id=>ui[id]??={setAttribute(){}},confirm:()=>true,clearTimeout(){},setTimeout(){return 1;},
   document:{hidden:false},activeView:'settings',prefs:{favorites:[],playlists:[]},watchHistory:{},
   localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null},
   worshipStorage:'marks',worshipRecords:{},studyRows:[{text:'transcript'}],
   save(){},persistHistory(){},updateFavorite(){},updateWatchButton(){},houseFamilyChanged(){},
   studyToday:()=>new Date(2026,11,26),worshipDateKey:()=> '2026-12-26',worshipWeek:()=>({key:'2026-W52'})
  });
  vm.runInContext(segment('function worshipRead()', 'var worshipHistoryOffset=')+segment('var shareStudy=false','function linkFamily('),c);
  c.familyKey='a'.repeat(48);c.familyReady=true;
  c.familyApi=(b,cb)=>{
   if(b.action==='write'){state=b.state;revision++;}
   cb(200,{revision,state:{...state,study:c.shareStudy?state.study:[]}});
  };
  return c;
 };
 let state={favorites:[],playlists:[],history:[],study:[]},revision=1;
 const tv=makeClient(),phone=makeClient();
 tv.worshipWrite('day:2026-12-26',true);
 assert.equal(tv.familySnapshot().study.length,0);
 tv.$('study-share').onclick();
 tv.studyChange('point:2026-W52:midweek',8);tv.familySync();
 phone.$('study-share').onclick();
 assert.equal(phone.studyPoint('midweek','2026-W52'),8);
 assert.equal(phone.worshipRecords['day:2026-12-26'],true);
 assert.equal(phone.studyRows[0].text,'transcript');
 phone.worshipWrite('week:2026-W52:watchtower',true);phone.familySync();tv.familySync();
 assert.equal(tv.worshipRecords['week:2026-W52:watchtower'],true);
 phone.$('study-share').onclick();
 assert.equal(phone.familySnapshot().study.length,0);
});

import {readerCommand,readerState} from '../functions/_shared/reader-control.js';
import {onRequestPost as qrApi} from '../functions/api/remote.js';
import {onRequestPost as deviceApi} from '../functions/api/family-devices.js';

function readerTV(){
 const c=client('reader-remote.js'),nodes={},ui=id=>nodes[id]??={hidden:true,textContent:''};
 let counter=0;
 Object.assign(c,{
  $:ui,document:{hidden:false},theater:false,active:null,houseReaderConsent:false,
  houseToken:()=>String(++counter).padStart(48,'0'),
  epubBook:{meetingContext:{kind:'watchtower'}},epubIndex:0,epubStudyIndex:0,
  epubStudy:{groups:[{question:0,first:1,last:2},{question:2,first:3,last:3}]},
  epubStudyFocused:true,epubDailyMode:()=>false,epubFitActive:()=>true,
  epubFitIndex:0,epubFitOffsets:[0,100],epubFitPage:i=>c.epubFitIndex=i,
  epubDailyPending:false,epubBiblePending:false,epubBibleGen:0,epubAudioGen:0,
  epubChapter:null,epubPrepArea:null,epubAudioRun:null,epubAudioTimer:null,
  epubAudio:{currentTime:31,pause(){this.paused=true;}},clearInterval,
  epubStudyGo:i=>{c.epubStudyIndex=i;c.epubFitIndex=0;},
  epubSpeechNote:()=>{},epubOfficialReadyControls:()=>{},
  epubOfficialPlay:()=>{c.epubAudioRun.phase='playing';c.epubAudio.paused=false;},
  epubBibleClose:()=>{ui('epub-bible-dialog').hidden=true;c.epubBibleGen++;c.epubAudioRun=null;}
 });
 ui('epub-reader').hidden=ui('epub-meeting-audio').hidden=false;
 ui('epub-text').children=['João 3:16','João 3:16','Salmos 1:1-2'].map(label=>({
  querySelectorAll:()=>[{readerRef:label,click(){c.epubBibleRef={label};ui('epub-bible-dialog').hidden=false;}},{textContent:'External link'}]
 }));
 vm.runInContext(segment('var readerKey=', '// Local TV remote state;')+
  segment('function epubPrepNeighbor(', 'function epubNotesAllowed(')+
  segment('function remoteRun(', 'function resetRemote('),c);
 return c;
}

test('TV accepts only current page, current group and local Bible buttons',()=>{
 const tv=readerTV(),snap=()=>readerState(tv.readerSnapshot());
 const first=snap(),send=(s,op,index)=>tv.remoteRun(readerCommand({session:s.session,op,index}));
 assert.deepEqual(first.refs,['João 3:16']);
 assert.equal(first.last,2);
 const cmd=readerCommand({session:first.session,op:'next'});
 tv.remoteRun(cmd,true);assert.equal(tv.epubStudyIndex,0);
 tv.houseReaderConsent=true;
 send(first,'pageNext');assert.equal(tv.epubFitIndex,1);
 send(first,'next');assert.equal(tv.epubStudyIndex,0);
 tv.remoteRun(readerCommand({session:snap().session,op:'next'}),true);
 const second=snap();assert.equal(second.position,2);
 assert.deepEqual(second.refs,['Salmos 1:1-2']);
 send(second,'verse',4);assert.equal(tv.epubBibleRef,undefined);
 send(second,'verse',0);assert.equal(snap().verse,'Salmos 1:1-2');
 send(snap(),'previous');assert.equal(tv.epubStudyIndex,1);
 send(snap(),'back');assert.equal(snap().position,2);
 send(second,'previous');assert.equal(tv.epubStudyIndex,1);
 tv.$('epub-jewels-dialog').hidden=false;assert.equal(snap(),null);
 tv.$('epub-jewels-dialog').hidden=true;tv.$('epub-reader').hidden=true;assert.equal(snap(),null);
});

test('official daily audio pause and resume keep the clip and position without a music player',()=>{
 const tv=readerTV();
 tv.epubDailyMode=()=>true;tv.epubStudy=null;
 const run={phase:'playing',kind:'bible',dailyCombined:true,index:2};
 tv.epubAudioRun=run;
 const send=op=>tv.readerRun({session:tv.readerSnapshot().session,op});
 send('pause');assert.equal(run.phase,'ready');assert.equal(tv.epubAudio.paused,true);
 send('play');assert.equal(run.phase,'playing');assert.equal(tv.epubAudio.currentTime,31);assert.equal(run.index,2);
 tv.document.hidden=true;send('pause');assert.equal(run.phase,'playing');
});

test('mobile panel submits only a scoped reference index, ignores stale buttons and works with no playing media',()=>{
 const c=client('reader-remote.js'),calls=[],box={nodes:[],appendChild(n){this.nodes.push(n);},
  set textContent(t){this.nodes=[];},querySelectorAll(){return this.nodes.filter(n=>n.tag==='button');}};
 Object.assign(c,{document:{createElement:tag=>({tag}),hidden:false},houseId:'phone',miniEnabled:()=>true,miniFresh:true,theater:false});
 vm.runInContext(segment('function houseCan(', 'function houseDeviceRow(')+segment('function miniHasMedia(', 'function miniFamilyChanged('),c);
 const s=readerState(readerTV().readerSnapshot()),render=blocked=>c.FamilyReaderRemote.render(box,s,(...a)=>calls.push(a),blocked);
 assert.equal(c.miniVisible({id:'tv',online:true,allowed:true,state:{reader:s}}),true);
 render(false);
 const ref=box.nodes.find(b=>b.textContent==='João 3:16');ref.onclick();
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['reader',{session:s.session,op:'verse',index:0}]]);
 render(true);ref.onclick();assert.equal(calls.length,1);
 s.session='a'.repeat(48);render(false);ref.onclick();assert.equal(calls.length,1);
 c.FamilyReaderRemote.render(box,null);assert.equal(box.hidden,true);
});

test('QR and family endpoints deliver once, reject broadcasts and strip private content',async t=>{
 const {DatabaseSync}=await import('node:sqlite'),db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`CREATE TABLE remote_sessions(id TEXT PRIMARY KEY,pair_hash TEXT,tv_hash TEXT,remote_hash TEXT,pair_until INTEGER,expires INTEGER,created INTEGER,state TEXT,state_at INTEGER,command TEXT,command_id TEXT,command_at INTEGER);
 CREATE TABLE family_profiles(key_hash TEXT PRIMARY KEY,revision INTEGER,state TEXT,updated INTEGER);
 CREATE TABLE family_devices(family_hash TEXT,device_hash TEXT,name TEXT,kind TEXT,allowed INTEGER,state TEXT,seen INTEGER,command TEXT,command_id TEXT,command_at INTEGER,PRIMARY KEY(family_hash,device_hash));`);
 const env={REMOTE_DB:{batch:rows=>Promise.all(rows.map(r=>r.run())),prepare:sql=>({bind:(...params)=>({
  first:async()=>db.prepare(sql).get(...params),all:async()=>({results:db.prepare(sql).all(...params)}),
  run:async()=>({meta:db.prepare(sql).run(...params)})
 })})}};
 const send=async(fn,body)=>{
  const res=await fn({env,request:new Request('https://example.org/api/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  return {status:res.status,...await res.json()};
 };
 const reader=readerTV().readerSnapshot(),state={reader:{...reader,notes:'personal',url:'private',text:'article'}};
 const command={action:'reader',value:{session:reader.session,op:'verse',index:0,url:'https://example.org'}};
 const tv=await send(qrApi,{action:'create',state}),phone=await send(qrApi,{action:'join',code:tv.code});
 assert.equal(phone.status,200);assert.deepEqual(phone.state.reader,readerState(reader));
 const qr=value=>send(qrApi,{action:'command',token:phone.token,command:{action:'reader',value}});
 assert.equal((await qr({...command.value,index:-1})).status,400);
 assert.equal((await qr({...command.value,op:'openUrl'})).status,400);
 assert.equal((await qr(command.value)).status,200);
 const poll=()=>send(qrApi,{action:'tvPoll',token:tv.token});
 assert.deepEqual((await poll()).command,readerCommand(command.value));assert.equal((await poll()).command,null);
 const {key}=await send(familySync,{action:'create',state:{}});
 const device='c'.repeat(48),receive=()=>send(deviceApi,{action:'poll',name:'TV',kind:'tv',allowed:true,key,device,state});
 const {id}=await receive();
 const list=await send(deviceApi,{action:'list',key});
 assert.deepEqual(list.devices[0].state.reader,readerState(reader));
 const push=target=>send(deviceApi,{action:'command',key,command,target});
 assert.equal((await push('all')).status,400);
 assert.equal((await push(id)).status,200);
 assert.deepEqual((await receive()).command,readerCommand(command.value));
 assert.equal((await receive()).command,null);
 await send(deviceApi,{action:'disable',key,device});
 assert.equal((await push(id)).status,409);
});

test('26 Dec 2026: read paragraphs 18 and 19 from the MP3 even without EPUB, skipping the question',async t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-12-26T12:00:00Z'));
 const env={STUDY_CLOUD_AUTHORIZED:'true',REMOTE_DB:{prepare:()=>({bind:()=>({first:async()=>({ok:1})})})}};
 const doc=2024486,markers=[
  {mepsParagraphId:27,startTime:'00:16:56.811',duration:'00:00:46.545'},
  {mepsParagraphId:77,startTime:'00:17:43.357',duration:'00:00:06.695'},
  {mepsParagraphId:28,startTime:'00:17:50.053',duration:'00:00:23.205'}
 ];
 const track={file:{url:clip.url},docid:doc,duration:1245.490667,markers:{documentId:doc,markers}};
 const calls=[];
 t.mock.method(globalThis,'fetch',async url=>{
  calls.push(url);
  return Response.json({pub:'w',issue:'202407',files:{T:{MP3:[track]}}});
 });
 const c=client('study-audio.js'),reader=c.FamilyStudyAudio;
 const plan=reader.plan(book,{...part,blocks:part.blocks.slice(0,2).concat({text:sample+' w24.07 25 §§ 18-19'})});
 c.fetch=async (url,options)=>resolve({request:new Request('https://example.org'+url,options),env});
 const run=()=>reader.loadDaily(plan,new Date(2026,11,26),'a'.repeat(48),true);
 const result=await run();
 assert.equal(calls.length,1);
 assert.match(calls[0],/fileformat=MP3&docid=2024486$/);
 assert.deepEqual(Array.from(result.clips,x=>[x.paragraph,x.id,Math.round(x.start*1000),Math.round(x.end*1000)]),
  [[18,27,1016811,1063356],[19,28,1070053,1093258]]);
 markers.pop();
 await assert.rejects(run,/AUDIO_MARKERS/);
});

test('absent EPUB: match a unique official issue, page and text before trusting the MP3',async t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-12-28T12:00:00Z'));
 const env={STUDY_CLOUD_AUTHORIZED:'true',REMOTE_DB:{prepare:()=>({bind:()=>({first:async()=>({ok:1})})})}};
 const folder='/pt/biblioteca/revistas/sentinela-estudo-julho-2024/';
 const docs=[2024486],requests=[];
 let page=25;
 t.mock.method(globalThis,'fetch',async url=>{
  requests.push(url);
  if(url.includes('fileformat=EPUB'))return new Response('',{status:404});
  if(url==='https://www.jw.org'+folder)return new Response(docs.map(id=>
   '<div class="synopsis pub-w iss-202407 docId-'+id+' docClass-40"><div class="syn-img"><a href="'+folder+'item-'+id+'/" data-page-id="mid'+id+'"></a></div></div>'
  ).join(''));
  if(url.includes('/item-')){
   const id=url.match(/item-(\d+)/)[1];
   return new Response('<article class="docId-'+id+' iss-202407 pub-w ml-T"><span class="pageNum" data-no="'+page+'"></span>'+
    '<p data-pid="7"><span class="parNum" data-pnum="1"></span>'+sample+'</p>'+
    '<p data-pid="8"><span class="parNum" data-pnum="2"></span>'+second+'</p></article>');
  }
  return Response.json({pub:'w',issue:'202407',files:{T:{MP3:[{file:{url:clip.url},docid:2024486,duration:12,markers:{documentId:2024486,markers:
    [7,8].map((id,i)=>({mepsParagraphId:id,startTime:'00:00:0'+i*4,duration:'00:00:03'}))}}]}}});
 });
 const run=async()=>resolve({env,request:new Request('https://example.org/api/daily-commentary?date=2026-12-28&citation='+encodeURIComponent('w24.07 25 §§ 1-2'),
  {method:'POST',headers:{Authorization:'Bearer '+'a'.repeat(48)},body:sample+' '+second})});
 const d=await (await run()).json();
 assert.equal(d.sourceFormat,'HTML');assert.equal(d.doc,2024486);
 assert.deepEqual(d.clips.map(x=>x.id),[7,8]);
 page=26;assert.equal((await run()).status,422);
 page=25;docs.push(2024487);assert.equal((await run()).status,422);
 assert.equal(requests.filter(url=>url.includes('fileformat=MP3')).length,1);
});

import {article, documents, weekPath, onRequestGet as media} from '../functions/api/meeting-media.js';

test('Meeting preparation keeps weekly reading, videos, study and paragraph pictures together',()=>{
 const c=client('study-audio.js','meeting-weeks.js','meeting-prep.js');
 const route=c.FamilyMeetingPrep.route,weeks=c.FamilyMeetingWeeks;
 for(const [key,w] of Object.entries(weeks)){
  assert.equal(key,w.week);
  const mid=route('midweek',w.midweek),wt=route('watchtower',w.watchtower);
  assert.ok(mid[0].title,key);
  assert.deepEqual(Array.from(mid.filter(r=>r.part),r=>r.number),Array.from(w.midweek.parts,p=>p.number));
  assert.equal(mid.at(-1).closing,true);
  assert.equal(mid.flatMap(r=>r.videos||[]).length,w.midweek.parts.flatMap(p=>p.videos).length);
  assert.equal(mid.some(r=>r.bookStudy),w.midweek.parts.some(p=>/estudo bíblico de congregação/i.test(p.title)));
  assert.equal(wt.flatMap(r=>r.pictures).length,w.watchtower.images.length);
  assert.equal(wt.at(-1).icon,'review');
 }
 if(weeks['2026-W52']){
 const w=weeks['2026-W52'],mid=route('midweek',w.midweek);
 assert.deepEqual([mid[0].range.first,mid[0].range.last],[7,8]);
 assert.deepEqual(Array.from(mid.slice(4,7),r=>r.part.minutes),[3,4,5]);
 assert.equal(mid[7].videos[0].key,'pub-osg_16_VIDEO');
 assert.match(mid[8].part.ref,/cap\. 22/);
 assert.equal(mid[8].part.links.length,3);
 const rows=route('watchtower',w.watchtower);
 assert.deepEqual(Array.from(rows.slice(0,-1),r=>r.number),Array.from({length:20},(_,i)=>i+1));
 assert.deepEqual(Array.from(rows.filter(r=>r.pictures.length),r=>r.number),[11,14,18]);
 }
 if(weeks['2026-W53'])assert.equal(weeks['2026-W53'].watchtower.doc,2026605);
 if(weeks['2027-W01'])assert.equal(weeks['2027-W01'].midweek.doc,202027001);
 assert.equal(route('midweek',{})[0].range,null);
});
test('Public schedule only accepts unambiguous document IDs, media paths and caption references',()=>{
 const now=new Date('2026-12-26T12:00Z');
 assert.equal(weekPath('2026-W53',now),'2026/53');
 assert.equal(weekPath('2025-W53',new Date('2025-12-28')),'');
 assert.equal(weekPath('2027-W01',now),'2027/1');
 assert.equal(weekPath('2027-W12',now),'');
 const anchor=n=>'<a href="/pt/wol/d/r5/lp-t/'+n+'" class="pub-w docId-'+n+' docClass-40">x</a>';
 assert.deepEqual(documents(anchor(2026605)),{watchtower:2026605});
 assert.deepEqual(documents(anchor(2026605)+anchor(2026604)),{});
 const study=nums=>article('watchtower',2026604,'<article>'+nums.map(n=>'<span data-pnum="'+n+'"></span>').join('')+'</article>');
 assert.equal(study([1,2,3]).paragraphs,3);
 assert.equal(study([1,3]).paragraphs,0);
 const fig=src=>'<figure><img src="'+src+'"><figcaption>(Veja os parágrafos 11 e 12.)</figcaption></figure>';
 const path='/pt/wol/mp/r5/lp-t/w26/2026/618';
 const wt=article('watchtower',2026604,'<article><h1>Amigos</h1>'+fig('https://example.org/1')+fig(path)+fig(path)+'</article>');
 assert.deepEqual(wt.images,[{url:'https://wol.jw.org'+path,paragraph:11,last:12,label:'Imagem'}]);
 const mw=article('midweek',202026409,'<article><h2>EZEQUIEL 9-10</h2><h2>Nossa Vida Cristã</h2><h3>7. Tema</h3><p><a data-video="a" href="https://www.jw.org/finder?lank=pub-jwb-115_7_VIDEO&amp;wtlocale=T">VÍDEO</a> <em>Filmes.</em> Depois, pergunte</p></article>');
 assert.equal(mw.reading,'EZEQUIEL 9–10');
 assert.equal(mw.parts[0].area,'life');
 assert.deepEqual(mw.parts[0].videos,[{key:'pub-jwb-115_7_VIDEO',title:'Filmes'}]);
});
test('Video player rejects unrelated media and untrusted download hosts',async t=>{
 const now=new Date(),d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
 d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));
 const year=d.getUTCFullYear(),key=year+'-W'+String(Math.ceil(((d-Date.UTC(year,0,1))/86400000+1)/7)).padStart(2,'0');
 const request=k=>media({request:new Request('https://example.org/api/meeting-media?week='+key+'&video='+k)});
 let url='https://example.org/track.mp4';
 t.mock.method(globalThis,'fetch',async()=>Response.json({media:[{type:'video',languageAgnosticNaturalKey:'pub-jwb-115_7_VIDEO',files:[{label:'720p',mimetype:'video/mp4',progressiveDownloadURL:url}]}]}));
 assert.equal((await request('pub-osg_16_VIDEO')).status,400);
 assert.equal((await request('pub-jwb-115_7_VIDEO')).status,503);
 url='https://cfp2.jw-cdn.org/a/track.mp4';
 assert.deepEqual(await (await request('pub-jwb-115_7_VIDEO')).json(),{url});
});
test('Whole chapter audio tolerates a missing cue without inventing verse times',async t=>{
 const markers=[1,2,4,5,7].map(n=>({verseNumber:n,startTime:'00:00:0'+n,duration:'00:00:00.8'}));
 const track={file:{url:'https://cfp2.jw-cdn.org/a/bible.mp3'},booknum:26,track:7,duration:9,markers:{bibleBookNumber:26,bibleBookChapter:7,markers}};
 const c=client('study-audio.js'),a=c.FamilyStudyAudio;
 t.mock.method(globalThis,'fetch',async()=>Response.json({files:{T:{MP3:[track]}}}));
 c.fetch=path=>audio({request:new Request('https://example.org'+path)});
 const d=await a.loadChapter(26,7);
 assert.equal(d.count,7);
 assert.equal(d.verses.length,5);
 assert.equal(a.chapterVerseAt(d.verses,3),0);
 assert.equal(a.chapterVerseAt(d.verses,4.25),4);
 assert.equal(a.chapterPageStart(d.verses,1),5);
 assert.equal((await c.fetch('/?kind=bible&book=26&chapter=7&first=3')).status,422);
 markers.push(markers[4]);
 await assert.rejects(()=>a.loadChapter(26,7));
});

import {assignedBook, bookBlocks, catalogBook} from '../functions/_shared/congregation-rtf.js';
import {onRequestPost as bookReading} from '../functions/api/congregation-study.js';

test('Default mix surfaces launches early without duplicating or losing entries',()=>{
 const c=client('music-order.js');
 const arrange=c.FamilyMusicOrder.withRecent;
 const mixed=Array.from({length:80},(_,i)=>({id:i,date:i<8?'2026-11-01':i===8?'':'2024-01-01'}));
 const unchanged=mixed.slice(),now=Date.parse('2026-12-26'),identity=a=>a.slice();
 for(let i=0;i<40;i++){
  const queue=arrange(mixed,identity,now);
  const indexes=Array.from(queue,(t,j)=>t.id<8?j:-1).filter(n=>n>=0);
  assert.ok(indexes[0]<=2);
  assert.ok(indexes.slice(1).every((n,k)=>n-indexes[k]>=4));
  assert.equal(new Set(queue).size,mixed.length);
 }
 assert.deepEqual(mixed,unchanged);
 assert.deepEqual(arrange(mixed.slice(8),identity,now),mixed.slice(8));
 assert.match(html,/<select id="order"><option value="fresh">/);
});

test('Book study keeps assigned questions and boxes in the shared reader',()=>{
 const c=client('congregation-study.js');
 const january=assignedBook({doc:202027001,parts:[{title:'Estudo bíblico de congregação',ref:'gwt livro 26 §§ 1-6, quadro 26-A'}]});
 assert.equal(january.pub,'gwt');
 assert.equal(january.last,6);
 const passage={...january,first:1,last:3,boxes:['26-A']};
 const rows=['Livro Bíblico Número 26: Exemplo','Um trecho anterior','Pergunta 1 a 2. Pergunta de teste?',
  '1 Primeiro parágrafo.','2 Segundo parágrafo.','[Quadro] 26-A','Título do quadro','Linha do quadro. [Fim do quadro.]',
  'Pergunta 3. Outra pergunta?','3 Terceiro parágrafo.','Pergunta 4. Fora da semana?','4 Fora da semana.'].map(text=>({kind:'p',text}));
 const blocks=bookBlocks(rows,passage);
 assert.ok(blocks.length);
 assert.equal(blocks.some(b=>b.text.includes('Fora da semana')),false);
 const plan=c.FamilyCongregationStudy.plan(blocks);
 assert.deepEqual(Array.from(plan.groups,x=>x.label),['§ 1–2','Quadro 26-A','§ 3']);
 assert.equal(plan.roles[0].type,'question');
 assert.deepEqual(bookBlocks(rows,{...passage,first:2}),[]);
});

test('Official chapter fallback verifies the chapter heading instead of matching its file track',async t=>{
 const study={pub:'wcg',number:22};
 const sample=String.raw`{\rtf1\ansi Cap\'edtulo 22: Exemplo\par Para considerar:\par Que li\'e7\'e3o aprendemos?\par}`;
 const expected='https://cfp2.jw-cdn.org/example/wcg_T_28.rtf';
 const audioURL='https://cfp2.jw-cdn.org/example/wcg_T_28.mp3';
 t.mock.method(globalThis,'fetch',async url=>{
  if(String(url)===expected)return new Response(sample);
  assert.match(String(url),/pub=wcg$/);
  const row=(title,url)=>({title,file:{url}});
  return Response.json({files:{T:{RTF:[row('Capítulo 18: Introdução','https://cfp2.jw-cdn.org/example/wcg_T_22.rtf'),
   row('Capítulo 22: Exemplo',expected)],MP3:[{...row('CAPÍTULO 22: EXEMPLO',audioURL),docid:1102025922,duration:120}]}}});
 });
 const result=await catalogBook(study,AbortSignal.timeout(3000));
 assert.equal(result.doc,1102025922);
 assert.equal(result.audio.url,audioURL);
 assert.equal(result.blocks[0].text,'Para considerar:');
 const denied=await bookReading({request:new Request('https://example.org/api/congregation-study',{method:'POST'}),env:{STUDY_CLOUD_AUTHORIZED:'true'}});
 assert.equal(denied.status,401);
});

test('Explorar retains discontinuous verses and splits long readings into playable ranges',()=>{
 const {FamilyExplore}=client('daily-reader.js','study-audio.js','study-explore.js');
 const guide=FamilyExplore.explore('Primeiro Samuel capítulo 13 versículos 2,19 a 23; Capítulo 14 versículos 1 a 15.');
 assert.deepEqual(Array.from(guide.refs,r=>[r.book,r.chapter,r.first,r.last]),[[9,13,2,2],[9,13,19,23],[9,14,1,10],[9,14,11,15]]);
 const point=FamilyExplore.explore('Daniel explicou o sonho. Daniel 2:18.');
 assert.equal(point.refs[0].first,18);
 assert.equal(point.extra.first,17);
 assert.match(point.prompt,/amigos/);
});

test('Explorar requires matching recording length and a known paragraph',()=>{
 const {FamilyStudyCues:c}=client('study-cues.js');
 const blocks=[{text:'1 Um exemplo para o estudo.'},{text:'Outro trecho da publicação.'}];
 const track={url:'https://example.org/article.mp3',end:90};
 const mapping={22:{duration:90,cues:{[c.signature('Um exemplo para o estudo.')]:[15,32]}}};
 const clips=c.match(22,blocks,track,mapping);
 assert.deepEqual(Array.from(clips,x=>[x.block,x.start,x.end]),[[0,15,32]]);
 for(const end of [80,undefined,NaN])assert.equal(c.match(22,blocks,{...track,end},mapping).length,0);
 assert.equal(c.match(23,blocks,track,mapping).length,0);
});

test('Guided Watchtower remote follows the displayed paragraph inside a shared question',()=>{
 const tv=readerTV(),ui=tv.$;
 ui('explore-panel').hidden=false;
 ui('explore-play').hidden=false;
 ui('explore-refs').children=[{readerRef:'Daniel 2:18'}];
 tv.exploreReader={current:()=>({number:2,position:2,total:3})};
 const actions=[];
 for(const control of ['prev','next','full','play'])ui('explore-'+control).click=()=>actions.push(control);
 const state=readerState(tv.readerSnapshot());
 assert.equal(state.first,2);
 assert.equal(state.last,2);
 assert.deepEqual(state.refs,['Daniel 2:18']);
 for(const op of ['previous','next','full','play'])tv.readerRun({session:state.session,op});
 assert.deepEqual(actions,['prev','next','full','play']);
});

test('Inline study works with the separate reader closed and keeps phone commands scoped',()=>{
 const tv=readerTV(),ui=tv.$,commands=[];
 tv.inlineStudy={};tv.epubBook=null;tv.epubStudy=null;
 ui('epub-reader').hidden=true;
 ui('explore-panel').hidden=false;
 ui('explore-play').hidden=false;
 ui('explore-refs').children=[];
 tv.exploreReader={current:()=>({number:6,position:6,total:20})};
 ui('explore-next').click=()=>commands.push('next');
 ui('explore-play').click=()=>commands.push('play');
 const state=readerState(tv.readerSnapshot());
 assert.equal(state.first,6);
 assert.equal(state.total,20);
 assert.ok(!state.ops.includes('full'));
 for(const op of ['next','play'])tv.readerRun({session:state.session,op});
 assert.deepEqual(commands,['next','play']);
 tv.inlineStudy=null;
 assert.equal(tv.readerSnapshot(),null);
});

test('Workbook lesson follows the assigned point and rejects another lesson or mismatched source',async()=>{
 const {lessonRows,lessonKind}=await import('../functions/_shared/meeting-lessons.js');
 const html='<article class="pub-lmd"><p data-pid="15">3. Antes</p><p data-pid="16">4. Observe</p><p data-pid="17">Pergunta?</p><p data-pid="18">5. Depois</p></article>';
 const label='lmd lição 1 ponto 4';
 assert.equal(lessonKind(label),'lmd');
 assert.equal(lessonKind('Cântico 23'),'');
 assert.equal(lessonKind('cap. 22'),'');
 assert.deepEqual(lessonRows(html,'lmd','#h=16:0-18:0',label).map(x=>x.text),['4. Observe','Pergunta?']);
 assert.deepEqual(lessonRows(html,'lmd','',label),[]);
 assert.deepEqual(lessonRows(html,'lmd','#h=15:0-18:0',label),[]);
 assert.deepEqual(lessonRows(html,'wcg','',label),[]);
});

test('Bible text and offline index survive a missing audio cue at Ezekiel 7:18',async t=>{
 const {onRequestPost:reading}=await import('../functions/api/bible-reading.js');
 const {onRequestPost:library}=await import('../functions/api/essential-library.js');
 const env={STUDY_CLOUD_AUTHORIZED:'true',STUDY_OFFLINE_RELAY_AUTHORIZED:'true',
  REMOTE_DB:{prepare:()=>({bind:()=>({first:async()=>({ok:1})})})}};
 const request=query=>new Request('https://example.org/?'+query,{method:'POST',headers:{Authorization:'Bearer '+'1'.repeat(48)}});
 const counts=[2,2,2,2,2,2,27,18];
 const tracks=counts.map((count,i)=>({booknum:26,track:i+1,markers:{bibleBookNumber:26,bibleBookChapter:i+1,
  markers:Array.from({length:count},(_,v)=>({verseNumber:v+1})).filter(x=>i!==6||x.verseNumber!==18)}}));
 const chapters=counts.map((n,i)=>'Cap\\u237?tulo '+(i+1)+'\\par '+Array.from({length:n},(_,j)=>'{\\cf10 '+(j+1)+'} Texto '+(j===16?'com 18 exemplos ':'')).join(' ')+'\\par ');
 const bytes=Buffer.from('{\\rtf1\\ansi\\uc1 '+chapters.join('')+'}');
 const url='https://cfp2.jw-cdn.org/a/test/1/o/nwt_26_Eze_T.rtf';
 let audioRequests=0;
 t.mock.method(globalThis,'fetch',async path=>{
  if(path===url)return new Response(bytes);
  if(path.includes('fileformat=RTF'))return Response.json({files:{T:{RTF:[{booknum:26,file:{url},filesize:bytes.length}]}}});
  if(path.includes('fileformat=MP3')){audioRequests++;return Response.json({files:{T:{MP3:tracks}}});}
  return new Response(null,{status:403});
 });
 const c=client('bible-text.js','epub-reader.js');
 const rows=c.FamilyEpub.rtfRows(bytes,false,true);
 for(const [ch,first,last] of [[7,1,5],[7,16,20],[7,26,27],[8,16,18]]){
  const r=await reading({env,request:request('book=26&chapter='+ch+'&first='+first+'&last='+last)});
  assert.equal(r.status,200);
  const d=await r.json();
  const local=c.FamilyBibleText.structured(rows,ch);
  assert.equal(local.verses.length,counts[ch-1]);
  assert.deepEqual(d.verses,JSON.parse(JSON.stringify(local.verses.slice(first-1,last))));
  if(first===16&&ch===7){
   assert.equal(d.verses[1].text,'Texto com 18 exemplos');
   assert.deepEqual(d.verses[2],{number:18,text:'Texto'});
  }
 }
 assert.equal(audioRequests,0);
 const layout=await library({env,request:request('action=layout&book=26')});
 assert.deepEqual((await layout.json()).counts,counts);
 assert.equal(c.FamilyBibleText.count([{verseNumber:1},{verseNumber:3},{verseNumber:3}]),0);
 assert.equal(c.FamilyBibleText.structured([{text:'Capítulo 1'},{text:'\ue0001 Um \ue0003 Três'}],1),null);
});
