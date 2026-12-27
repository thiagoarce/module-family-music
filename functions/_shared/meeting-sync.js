// Current-week metadata only; called behind the private reader authorization.
const WOL="https://wol.jw.org",BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&langwritten=T&output=json&";
function attr(s,k){const m=new RegExp("(?:^|\\s)"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i").exec(s);return m?(m[1]??m[2]):"";}
function plain(s){return s.replace(/<[^>]*>/g," ").replace(/&(?:nbsp|#160|#x[aA]0);/gi," ").replace(/&(?:ndash|#8211);/gi,"–").replace(/&(?:mdash|#8212);/gi,"—").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();}
function schedule(html){const months="janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" "),hits=new Map();for(const a of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){const m=/^\/pt\/wol\/d\/r5\/lp-t\/(\d{7,9})(?:#[\w-]+)?$/.exec(attr(a[1],"href")),i=/a sentinela\s*\(estudo\)\s*[-–—]\s*(20\d{2})\s*\|\s*([a-zçã]+)\s*$/i.exec(plain(a[2]));if(!m||!i)continue;const month=months.indexOf(i[2].toLowerCase())+1;if(month)hits.set(+m[1],{doc:+m[1],issue:i[1]+String(month).padStart(2,"0")});}return hits.size===1?[...hits.values()][0]:null;}
function safe(raw,ext){try{const u=new URL(raw);return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&u.pathname.toLowerCase().endsWith(ext)?u.href:"";}catch{return "";}}
async function get(url,signal){const r=await fetch(url,{redirect:"manual",signal});if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>2000000){if(r.body)await r.body.cancel();throw Error("Fonte indisponível.");}const reader=r.body.getReader(),d=new TextDecoder(),parts=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2000000)throw Error("Resposta extensa.");parts.push(d.decode(value,{stream:true}));}parts.push(d.decode());return parts.join("");}catch(e){await reader.cancel();throw e;}}
export async function discoverWatchtower(week,signal){const m=/^(20\d{2})-W(\d{2})$/.exec(week);if(!m)throw Error("Semana inválida.");const x=schedule(await get(WOL+"/pt/wol/meetings/r5/lp-t/"+m[1]+"/"+Number(m[2]),signal));if(!x)throw Error("Artigo semanal não identificado.");const d=JSON.parse(await get(BASE+"fileformat=RTF&pub=w&issue="+x.issue+"&txtCMSLang=T",signal)),rows=(d?.files?.T?.RTF||[]).filter(t=>Number(t.docid)===x.doc&&safe(t.file?.url,".rtf")&&new RegExp("/w_T_"+x.issue+"_[0-9]{2}\\.rtf$","i").test(new URL(t.file.url).pathname));if(rows.length!==1)throw Error("RTF não confirmado.");const t=rows[0];let title=String(t.title||"");try{if(/[ÃÂ]/.test(title))title=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(title,c=>c.charCodeAt(0)));}catch{}title=title.replace(/^.*?:\s*/,"").trim();if(!title||title.length>200)throw Error("Título não confirmado.");return {...x,title,file:new URL(t.file.url).pathname.split("/").pop(),url:t.file.url};}
function structure(html){const groups=[];let g=null;for(const m of html.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p\s*>/gi)){const a=m[1],inner=m[2],id=Number(attr(a,"data-pid")||(/^p(\d+)$/.exec(attr(a,"id"))||[])[1]),cls=attr(a,"class");if(!Number.isInteger(id)||id<1)continue;if(/\bqu\b/.test(cls)){const q=/^(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?\s*[.)]/.exec(plain(inner));if(!q){if(g)break;continue;}const first=+q[1],last=+(q[2]||q[1]);if(first!==(g?g.last+1:1)||last<first||last>60||last-first>8)return [];g={first,last,qid:id,pids:[],segments:[]};groups.push(g);continue;}if(!g)continue;let n=Number(attr(a,"data-pnum"));for(const t of inner.matchAll(/<(?:span|sup)\b([^>]*)>([\s\S]*?)<\/(?:span|sup)\s*>/gi))if(/\bparNum\b/.test(attr(t[1],"class")))n=Number(attr(t[1],"data-pnum")||plain(t[2]));if(!n&&g.first===1&&!g.pids.length&&/\bsb\b/.test(cls)&&plain(inner).length>50)n=1;if(!n){if(g.pids.length&&/\bsb\b/.test(cls)&&plain(inner).length>20)g.segments.push(id);continue;}if(n!==g.first+g.pids.length||n>g.last)return [];g.pids.push(id);g.segments.push(id);}return groups.every(g=>g.pids.length===g.last-g.first+1)?groups:[];}
function images(html){const out=[],seen=new Set();for(const f of html.matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure\s*>/gi)){const body=f[1],c=/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption\s*>/i.exec(body),m=c&&/\bveja\s+(?:o|os)\s+par[áa]grafos?\s+(\d{1,2})(?:\s*(?:[-–—]|e|a)\s*(\d{1,2}))?/i.exec(plain(c[1]));if(!m)continue;const first=+m[1],last=+(m[2]||m[1]);if(first<1||last<first||last>60)continue;for(const a of body.matchAll(/<(a|img)\b([^>]*)>/gi)){const path=attr(a[2],a[1].toLowerCase()==="img"?"src":"href");if(/^\/pt\/wol\/mp\/r5\/lp-t\/w\d{2}\/20\d{2}\/\d{1,6}$/.test(path)&&!seen.has(path)){seen.add(path);out.push({url:WOL+path,paragraph:first,last,label:"Imagem"});break;}}}return out.slice(0,30);}
function sec(s){if(typeof s!=="string"||!/^\d{2,}:[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(s))return null;const a=s.split(":").map(Number);return a[0]*3600+a[1]*60+a[2];}
function synchronize(doc,t,groups){const url=safe(t.file?.url,".mp3"),total=Number(t.duration),rows=t.markers?.markers;if(!url||Number(t.docid)!==doc||Number(t.markers?.documentId)!==doc||!Number.isFinite(total)||total<=0||total>3600||!Array.isArray(rows)||rows.length>500||!groups.length)return null;const map=new Map(),dups=new Set();for(const r of rows){const id=Number(r.mepsParagraphId),start=sec(r.startTime),len=sec(r.duration);if(!Number.isInteger(id)||start===null||len===null||len<=0||start+len>total+.1)continue;if(map.has(id))dups.add(id);map.set(id,{id,start,end:Number((start+len).toFixed(3))});}let prev=-1;const result=[];for(const g of groups){const ids=[g.qid,...g.segments];if(new Set(ids).size!==ids.length||ids.some(id=>dups.has(id)||!map.has(id)))return null;const marks=ids.map(id=>map.get(id));for(const x of marks){if(x.start<prev-.01)return null;prev=x.end;}result.push({first:g.first,last:g.last,start:marks[0].start,end:marks[marks.length-1].end,question:marks[0],paragraphs:g.pids.map(id=>map.get(id))});}return {doc,track:{url,start:0,end:total,id:doc,label:"Gravação oficial de A Sentinela"},groups:result};}
export async function meetingSync(doc,signal){
 // The recording remains usable even if the question structure is unavailable.
 const [html,catalog]=await Promise.all([
  get(WOL+"/pt/wol/d/r5/lp-t/"+doc,signal).catch(()=>""),
  get(BASE+"fileformat=MP3&docid="+doc+"&txtCMSLang=T",signal).then(JSON.parse).catch(()=>null)
 ]);
 const groups=structure(html),photos=images(html);
 const tracks=(catalog?.files?.T?.MP3||[]).filter(x=>Number(x.docid)===doc);
 let audio=null;
 if(tracks.length===1){
  const t=tracks[0],url=safe(t.file?.url,".mp3"),end=Number(t.duration);
  audio=synchronize(doc,t,groups);
  if(!audio&&url&&end>=1&&end<=3600&&(t.markers?.documentId==null||Number(t.markers.documentId)===doc)){
   audio={doc,track:{url,start:0,end,id:doc,label:"Gravação oficial de A Sentinela"},groups:[]};
  }
 }
 return {doc,images:photos,audio,diagnostic:{questions:groups.length,images:photos.length,audio:!!audio}};
}
// Match only the server's current Monday–Sunday range within the corresponding issue.
function weekRange(now){
 const date=new Date(now-3*3600000);
 const monday=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()-(date.getUTCDay()+6)%7));
 const sunday=new Date(+monday+6*86400000);
 const month=monday.getUTCMonth(),year=monday.getUTCFullYear();
 const issue=year+String(month-month%2+1).padStart(2,"0");
 const names="janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
 const first=monday.getUTCDate(),last=sunday.getUTCDate(),endYear=sunday.getUTCFullYear();
 const startMonth=names[month],endMonth=names[sunday.getUTCMonth()];
 const start=first+(month===sunday.getUTCMonth()?"(?: de "+startMonth+")?":" de "+startMonth)+(year!==endYear?"(?: de "+year+")?":"");
 const pattern=new RegExp("^"+start+"\\s*(?:[-–—]|a)\\s*"+last+" de "+endMonth+"(?: de "+endYear+")?(?=$|\\s*[:|—–-])","i");
 return {monday,pattern,issue};
}
export async function discoverMidweek(now,signal){
 const {pattern,issue}=weekRange(now);
 const d=JSON.parse(await get(BASE+"fileformat=RTF&pub=mwb&issue="+issue+"&txtCMSLang=T",signal));
 const found=[];
 for(const row of d?.files?.T?.RTF||[]){
  const url=safe(row.file?.url,".rtf");
  if(!url)continue;
  const file=new URL(url).pathname.split("/").pop();
  if(!new RegExp("^mwb_T_"+issue+"_[0-9]{2}\\.rtf$","i").test(file)||Number(row.track)!==Number(file.slice(-6,-4)))continue;
  let title=plain(String(row.title||"")).replace(/[\u200b-\u200f\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();
  try{if(/[ÃÂ]/.test(title))title=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(title,c=>c.charCodeAt(0)));}catch{}
  const match=pattern.exec(title);
  if(!match||title.length>220)continue;
  found.push({title:title.slice(match[0].length).replace(/^[\s:|—–-]+/,"")||title,url,file});
 }
 return found.length===1?found[0]:null;
}

// Only use dated RTF metadata when it singles out one article for the whole week.
export async function watchtowerByDate(now,signal,expected){
 const {monday,pattern}=weekRange(now);
 const candidates=[];
 const issues=[1,2,3,4].map(offset=>{
  const d=new Date(Date.UTC(monday.getUTCFullYear(),monday.getUTCMonth()-offset,1));
  return d.getUTCFullYear()+String(d.getUTCMonth()+1).padStart(2,"0");
 });
 await Promise.all(issues.map(async issue=>{
  const d=JSON.parse(await get(BASE+"fileformat=RTF&pub=w&issue="+issue+"&txtCMSLang=T",signal).catch(()=>"{}"));
  for(const row of d?.files?.T?.RTF||[]){
   const url=safe(row.file?.url,".rtf"),doc=Number(row.docid)||expected?.doc;
   if(!url||!Number.isInteger(doc)||doc<1000000||doc>999999999)continue;
   const file=new URL(url).pathname.split("/").pop();
   if(!new RegExp("^w_T_"+issue+"_[0-9]{2}\\.rtf$","i").test(file))continue;
   const text=plain(String(row.title||"")).replace(/[\u200b-\u200f\u2060\ufeff]/g,"").replace(/\s+/g," ").trim().replace(/^(?:estudo para |semana de )/i,"");
   const date=pattern.exec(text);
   if(!date||text.length>240)continue;
   const title=text.slice(date[0].length).replace(/^[\s:|—–-]+/,"")||text;
   if(expected&&doc!==expected.doc)continue;
   if(!Number(row.docid)){
    const normalize=s=>s.toLowerCase().replace(/[^a-zà-ÿ0-9]/g,"");
    if(!expected?.title||normalize(title)!==normalize(expected.title))continue;
   }
   candidates.push({file,url,doc,title});
  }
 }));
 return candidates.length===1?candidates[0]:null;
}

export {attr,plain,get,images,safe};
