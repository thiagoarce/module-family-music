// Run from the repository root with Node 22+. Update just one selected week.
// Example: node scripts/meeting-weeks.mjs 2027-W09
import {writeFile} from 'node:fs/promises';
import weeks from '../meeting-weeks.js';
import {documents,article} from '../functions/api/meeting-media.js';
import {get} from '../functions/_shared/meeting-sync.js';

const week=process.argv[2];
const m=/^(20\d\d)-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(week);
if(!m)throw Error('Informe o ano e a semana ISO, como 2027-W09.');
const base='https://wol.jw.org/pt/wol/';
const read=path=>get(base+path,AbortSignal.timeout(15000));
const ids=documents(await read('meetings/r5/lp-t/'+m[1]+'/'+Number(m[2])));
const row={week};
for(const kind of ['midweek','watchtower']){
 if(!ids[kind])throw Error('Publicação não confirmada. '+kind);
 row[kind]=article(kind,ids[kind],await read('d/r5/lp-t/'+ids[kind]));
}
if(!row.midweek.reading||!row.watchtower.title||!row.midweek.parts.every((p,i)=>p.number===i+1))throw Error('Confira os títulos e a sequência das partes.');
weeks[week]=row;
const entries=Object.keys(weeks).sort().map(key=>'  '+JSON.stringify(key)+':'+JSON.stringify(weeks[key]));
const source='// Public schedule references only. Rebuild with scripts/meeting-weeks.mjs.\nvar FamilyMeetingWeeks={\n'+entries.join(',\n')+'\n};\nif(typeof module!=="undefined")module.exports=FamilyMeetingWeeks;\n';
await writeFile(new URL('../meeting-weeks.js',import.meta.url),source);
console.log(week,row.midweek.reading,row.watchtower.title,row.watchtower.images.map(i=>i.paragraph));
