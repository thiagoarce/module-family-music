import {writeFile} from 'node:fs/promises';
import weeks from '../meeting-weeks.js';
import mapping from '../study-timings.js';
import cues from '../study-cues.js';
import {get,plain,attr} from '../functions/_shared/meeting-sync.js';
const catalog='https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&langwritten=T&output=json&fileformat=MP3&';
const read=url=>get(url,AbortSignal.timeout(14000));
const tracks=async query=>JSON.parse(await read(catalog+query+'&txtCMSLang=T')).files.T.MP3;
const seconds=t=>t.split(':').reduce((a,v)=>a*60+Number(v),0);
async function collect(doc,track){
 const html=await read('https://wol.jw.org/pt/wol/d/r5/lp-t/'+doc);
 if(!track)track=(await tracks('docid='+doc)).find(t=>Number(t.docid)===doc);
 if(Number(track?.markers?.documentId)!==doc)return;
 const markers=track.markers.markers,table={},seen=new Set();
 for(const m of html.matchAll(/<(p|h[1-4])\b([^>]*)>([\s\S]*?)<\/\1>/gi)){
  const pid=Number(attr(m[2],'data-pid')),key=cues.signature(plain(m[3]));
  const hits=markers.filter(x=>Number(x.mepsParagraphId)===pid);
  if(!key||hits.length!==1)continue;
  if(seen.has(key)){delete table[key];continue;}
  seen.add(key);
  const start=seconds(hits[0].startTime),end=+(start+seconds(hits[0].duration)).toFixed(3);
  if(start>=0&&end>start&&end<=track.duration+.1)table[key]=[start,end];
 }
 if(Object.keys(table).length>=5)mapping[doc]={duration:track.duration,cues:table};
}
const books=await tracks('pub=wcg').catch(()=>[]);
const pending=new Map();
for(const week of Object.values(weeks)){
 pending.set(week.watchtower.doc,null);
 const ref=week.midweek.parts.find(p=>/estudo bíblico de congregação/i.test(p.title))?.ref||'';
 const chapter=/^wcg .*?cap\. (\d+)$/.exec(ref);
 const book=chapter&&books.find(t=>Number(/^capítulo (\d+):/i.exec(t.title)?.[1])===+chapter[1]);
 if(book)pending.set(book.docid,book);
}
const missing=[...pending].filter(([doc])=>!mapping[doc]);
for(let i=0;i<missing.length;i+=3){
 await Promise.all(missing.slice(i,i+3).map(async ([doc,track])=>{
  try{await collect(doc,track);}catch(e){console.warn(doc,e.message);}
 }));
}
console.log(Object.keys(mapping).length,'publicações com marcações');
const output='var FamilyStudyTimings='+JSON.stringify(mapping)+';\nif(typeof module!=="undefined")module.exports=FamilyStudyTimings;\n';
await writeFile(new URL('../study-timings.js',import.meta.url),output);
