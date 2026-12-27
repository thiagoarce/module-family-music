// Run with Node 22+. Refresh a single ISO week, or run --sync to maintain the rolling calendar.
import {writeFile} from 'node:fs/promises';
import weeks from '../meeting-weeks.js';
import {documents,article} from '../functions/api/meeting-media.js';
import {get} from '../functions/_shared/meeting-sync.js';

const isoWeek=/^(20\d\d)-W(0[1-9]|[1-4]\d|5[0-3])$/;
const day=86400000;
function keyOf(date){
 const thursday=new Date(+date+(4-(date.getUTCDay()||7))*day);
 const year=thursday.getUTCFullYear();
 const week=Math.ceil(((thursday-Date.UTC(year,0,1))/day+1)/7);
 return year+'-W'+String(week).padStart(2,'0');
}
async function readWeek(week){
 const m=isoWeek.exec(week),base='https://wol.jw.org/pt/wol/';
 const read=path=>get(base+path,AbortSignal.timeout(12000));
 const ids=documents(await read('meetings/r5/lp-t/'+m[1]+'/'+Number(m[2])));
 const row={week};
 await Promise.all(['midweek','watchtower'].map(async kind=>{
  if(!ids[kind])throw Error('Publicação não identificada. '+kind);
  row[kind]=article(kind,ids[kind],await read('d/r5/lp-t/'+ids[kind]));
 }));
 if(!row.midweek.reading||!row.watchtower.title||!row.midweek.parts.every((part,i)=>part.number===i+1)){
  throw Error('A semana não passou pela validação.');
 }
 // Keep output stable when both requests finish in a different order.
 return {week,midweek:row.midweek,watchtower:row.watchtower};
}

const choice=process.argv[2];
if(choice!=='--sync'&&!isoWeek.test(choice))throw Error('Informe uma semana ISO ou --sync.');
const now=new Date(Date.now()-3*3600000);
now.setUTCHours(0,0,0,0);
const nearby=offset=>keyOf(new Date(+now+offset*7*day));
const wanted=choice==='--sync'?Array.from({length:13},(_,i)=>nearby(i-1)): [choice];
for(const week of wanted){
 if(choice==='--sync'&&weeks[week]&&week>nearby(1))continue;
 try{
  const fresh=await readWeek(week);
  const old=weeks[week];
  if(old?.midweek.doc===fresh.midweek.doc){
   for(const part of fresh.midweek.parts){
    const prior=old.midweek.parts.find(p=>p.number===part.number&&p.title===part.title);
    if(prior?.minutes&&!part.minutes)part.minutes=prior.minutes;
    if(prior?.links?.length&&!part.links?.length)part.links=prior.links;
   }
  }
  if(!fresh.watchtower.paragraphs&&old?.watchtower.doc===fresh.watchtower.doc){
   fresh.watchtower.paragraphs=old.watchtower.paragraphs||0;
  }
  if(old&&old.watchtower.doc===fresh.watchtower.doc&&old.watchtower.images.length&&!fresh.watchtower.images.length){
   throw Error('A fonte omitiu as imagens que já estavam associadas ao estudo.');
  }
  weeks[week]=fresh;
  console.log(week,fresh.midweek.reading,fresh.watchtower.title);
 }catch(error){
  if(choice!=='--sync')throw error;
  console.warn(week,error.message,'Mantida a última programação confirmada.');
 }
}
if(choice==='--sync'){
 if(!weeks[nearby(0)]||!weeks[nearby(1)])throw Error('Programação da semana atual ou da próxima indisponível.');
 for(const week of Object.keys(weeks))if(week<nearby(-13))delete weeks[week];
}
const entries=Object.keys(weeks).sort().map(key=>'  '+JSON.stringify(key)+':'+JSON.stringify(weeks[key]));
const source='// Public schedule references only. Rebuild with scripts/meeting-weeks.mjs.\nvar FamilyMeetingWeeks={\n'+entries.join(',\n')+'\n};\nif(typeof module!=="undefined")module.exports=FamilyMeetingWeeks;\n';
await writeFile(new URL('../meeting-weeks.js',import.meta.url),source);
