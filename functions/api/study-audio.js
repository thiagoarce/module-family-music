// Official audio metadata only; no media relay or publication text.
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=MP3&langwritten=T&output=json&";
const mapped={2025241:{ids:[20,21],labels:["Parágrafo 12","Parágrafo 13"]}};
function sec(s){if(typeof s!=="string"||!/^\d{2,}:[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(s))return null;const a=s.split(":").map(Number);return a[0]*3600+a[1]*60+a[2];}
function audio(s){try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&/\.mp3$/i.test(u.pathname)?u.href:"";}catch{return "";}}
function marker(t,id,bible){const rows=t.markers?.markers;if(!Array.isArray(rows))return null;const found=rows.filter(x=>(bible?x.verseNumber:x.mepsParagraphId)===id);if(found.length!==1)return null;const start=sec(found[0].startTime),len=sec(found[0].duration),total=Number(t.duration),url=audio(t.file?.url);if(!url||!Number.isFinite(total)||start===null||len===null||len<=0||start+len>total+.1)return null;return {url,start,end:Number((start+len).toFixed(3)),id};}
export async function onRequestGet({request}){
 const answer=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":status===200?"public, max-age=3600":"no-store","X-Content-Type-Options":"nosniff"}});
 const q=new URL(request.url).searchParams,kind=q.get("kind"),book=Number(q.get("book")),chapter=Number(q.get("chapter")),first=Number(q.get("first")),last=Number(q.get("last")||first),doc=Number(q.get("doc")),bible=kind==="bible";
 const ints=[book,chapter,first,last].every(Number.isInteger);
 if(bible?(!ints||book<1||book>66||chapter<1||chapter>150||first<1||last>176||last<first||last-first>9):(kind!=="article"||!Object.prototype.hasOwnProperty.call(mapped,doc)))return answer({error:"Referência não disponível."},400);
 try{
 const query=bible?"pub=nwt&booknum="+book:"docid="+doc;
 const r=await fetch(BASE+query+"&txtCMSLang=T",{redirect:"manual",headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});if(!r.ok)return answer({error:"Catálogo oficial indisponível."},502);
 const d=await r.json(),rows=d?.files?.T?.MP3;if(!Array.isArray(rows))return answer({error:"Áudio não encontrado."},404);
 const matches=rows.filter(t=>bible?Number(t.booknum)===book&&Number(t.track)===chapter:Number(t.docid)===doc);if(matches.length!==1)return answer({error:"Faixa não identificada."},404);
 const t=matches[0],meta=t.markers;if(bible?(Number(meta?.bibleBookNumber)!==book||Number(meta?.bibleBookChapter)!==chapter):Number(meta?.documentId)!==doc)return answer({error:"Marcadores incompatíveis."},422);
 const ids=bible?Array.from({length:last-first+1},(_,i)=>first+i):mapped[doc].ids,clips=ids.map((id,i)=>{const m=marker(t,id,bible);return m?{...m,label:bible?"Versículo "+id:mapped[doc].labels[i]}:null;});
 if(clips.some(x=>!x)||clips.some((x,i)=>i>0&&x.start<clips[i-1].end-.05))return answer({error:"Intervalos não identificados com segurança."},422);
 return answer({kind,clips});
 }catch{return answer({error:"Não foi possível consultar o áudio oficial."},502);}
}
