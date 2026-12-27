// Official audio metadata only; no media relay or publication text.
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=MP3&langwritten=T&output=json&";
import weeks from "../../meeting-weeks.js";
const meetingDocs=new Set([...Object.values(weeks).map(w=>w.watchtower.doc),2026601,2026602,2026566,2026604,2026605,2026642]);
const mapped={2025241:{ids:[20,21],labels:["Parágrafo 12","Parágrafo 13"]},2025291:{ids:[7,8,39,9],labels:["Parágrafo 1","Parágrafo 2","Trecho complementar do parágrafo 2","Parágrafo 3"],bounds:[[44.230,83.184],[88.283,112.695],[112.697,162.484],[167.722,211.105]]}};
function sec(s){if(typeof s!=="string"||!/^\d{2,}:[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(s))return null;const a=s.split(":").map(Number);return a[0]*3600+a[1]*60+a[2];}
function audio(s){try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&/\.mp3$/i.test(u.pathname)?u.href:"";}catch{return "";}}
function marker(t,id,bible){const rows=t.markers?.markers;if(!Array.isArray(rows))return null;const found=rows.filter(x=>Number(bible?x.verseNumber:x.mepsParagraphId)===id);if(found.length!==1)return null;const start=sec(found[0].startTime),len=sec(found[0].duration),total=Number(t.duration),url=audio(t.file?.url);if(!url||!Number.isFinite(total)||start===null||len===null||len<=0||start+len>total+.1)return null;return {url,start,end:Number((start+len).toFixed(3)),id};}
export async function onRequestGet({request}){
 const answer=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":status===200?"public, max-age=3600":"no-store","X-Content-Type-Options":"nosniff"}});
 const q=new URL(request.url).searchParams,kind=q.get("kind"),book=Number(q.get("book")),chapter=Number(q.get("chapter")),first=Number(q.get("first")),last=Number(q.get("last")||first),doc=Number(q.get("doc")),bible=kind==="bible",meeting=kind==="meeting";
 const whole=bible&&q.get("whole")==="1",ints=[book,chapter,first,last].every(Number.isInteger);
 if(bible?(!ints||book<1||book>66||chapter<1||chapter>150||(!whole&&(first<1||last>176||last<first||last-first>9))):(meeting?!meetingDocs.has(doc):kind!=="article"||!Object.prototype.hasOwnProperty.call(mapped,doc)))return answer({error:"Referência não disponível."},400);
 try{
 const query=bible?"pub=nwt&booknum="+book:"docid="+doc;
 const r=await fetch(BASE+query+"&txtCMSLang=T",{redirect:"manual",headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});if(!r.ok)return answer({error:"Catálogo oficial indisponível."},502);
 const d=await r.json(),rows=d?.files?.T?.MP3;if(!Array.isArray(rows))return answer({error:"Áudio não encontrado."},404);
 const matches=rows.filter(t=>bible?Number(t.booknum)===book&&Number(t.track)===chapter:Number(t.docid)===doc);if(matches.length!==1)return answer({error:"Faixa não identificada."},404);
 const t=matches[0],meta=t.markers;
 if(meeting){const url=audio(t.file?.url),total=Number(t.duration);if(!url||!Number.isFinite(total)||total<1||total>3600||meta?.documentId!=null&&Number(meta.documentId)!==doc)return answer({error:"Gravação incompatível com o artigo."},422);
 const rows=Array.isArray(meta?.markers)?meta.markers:[],intervals=rows.slice(0,500).map(x=>{const id=Number(x.mepsParagraphId),start=sec(x.startTime),len=sec(x.duration);return x.mepsParagraphId!=null&&Number.isInteger(id)&&id>=0&&start!==null&&len!==null&&len>0&&start+len<=total+.1?{id,start,end:Number((start+len).toFixed(3))}:null;}).filter(Boolean);
 return answer({kind,doc,clips:[{url,start:0,end:total,id:doc,label:"Gravação oficial de A Sentinela"}],timing:{count:rows.length,valid:intervals.length,intervals}});}
 if(bible?(Number(meta?.bibleBookNumber)!==book||Number(meta?.bibleBookChapter)!==chapter):Number(meta?.documentId)!==doc)return answer({error:"Marcadores incompatíveis."},422);
 if(whole){const numbers=(Array.isArray(meta?.markers)?meta.markers:[]).map(x=>x.verseNumber).filter(x=>Number.isInteger(x)&&x>0);// A missing verse cue must not invalidate the continuous recording (e.g. Ezequiel 7:18).
 const count=numbers[numbers.length-1];
 if(numbers[0]!==1||count>176||numbers.some((n,i)=>i&&n<=numbers[i-1]))return answer({error:"Versículos do capítulo não confirmados."},422);const verses=numbers.map(n=>marker(t,n,true)),url=audio(t.file?.url),total=Number(t.duration);if(!url||!Number.isFinite(total)||total<=0||total>3600||verses.some((v,i)=>!v||i&&v.start<verses[i-1].end-.05))return answer({error:"Marcadores do capítulo incompatíveis."},422);return answer({kind:"chapter",book,chapter,count,clip:{url,start:0,end:total,label:"Capítulo "+chapter},verses:verses.map(v=>({number:v.id,start:v.start,end:v.end}))});}
 const ids=bible?Array.from({length:last-first+1},(_,i)=>first+i):mapped[doc].ids,clips=ids.map((id,i)=>{const m=marker(t,id,bible);return m?{...m,label:bible?"Versículo "+id:mapped[doc].labels[i]}:null;});
 if(clips.some(x=>!x)||clips.some((x,i)=>i>0&&x.start<clips[i-1].end-.05)||!bible&&mapped[doc].bounds&&clips.some((c,i)=>Math.abs(c.start-mapped[doc].bounds[i][0])>.1||Math.abs(c.end-mapped[doc].bounds[i][1])>.1))return answer({error:"Intervalos não identificados com segurança."},422);
 return answer({kind,clips});
 }catch{return answer({error:"Não foi possível consultar o áudio oficial."},502);}
}
