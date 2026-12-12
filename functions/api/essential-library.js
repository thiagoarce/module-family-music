// Essential library: metadata only unless the operator has specific permission for private file relay.
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&langwritten=T&output=json&txtCMSLang=T&";
const MAX=20*1024*1024;
const headers={"Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"};
const reply=(d,status=200)=>Response.json(d,{status,headers});
function dateSpecs(now){const y=now.getUTCFullYear(),m=now.getUTCMonth(),issue=(offset)=>{const d=new Date(Date.UTC(y,m+offset,1));return String(d.getUTCFullYear())+String(d.getUTCMonth()+1).padStart(2,"0");};
 const specs=[{id:"bible",pub:"nwt",format:"RTF",filename:"nwt_T.rtf.zip"},{id:"bible-notes",pub:"nwt",format:"RTF",filename:"nwt_s-ftn_T.rtf.zip"},{id:"th",pub:"th",format:"EPUB",filename:"th_T.epub"},{id:"wcg",pub:"wcg",format:"EPUB",filename:"wcg_T.epub"}];
 for(const offset of [-1,0,1,2,3]){const i=issue(offset);if(Number(i.slice(4))%2===1)specs.push({id:"mwb-"+i,pub:"mwb",issue:i,format:"EPUB",filename:"mwb_T_"+i+".epub"});}
 for(const offset of [-4,-3,-2,-1,0,1,2,3]){const i=issue(offset);specs.push({id:"w-"+i,pub:"w",issue:i,format:"EPUB",filename:"w_T_"+i+".epub"});}
 for(const year of [y,y+1]){const pub="es"+String(year).slice(-2);specs.push({id:"daily-"+year,pub,format:"EPUB",filename:pub+"_T.epub",year});}
 return specs;
}
async function bounded(r,max){if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>max){if(r.body)await r.body.cancel();throw Error("SOURCE");}const reader=r.body.getReader(),chunks=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max)throw Error("LIMIT");chunks.push(value);}const bytes=new Uint8Array(n);let p=0;for(const c of chunks){bytes.set(c,p);p+=c.length;}return bytes;}finally{await reader.cancel().catch(()=>{});}}
async function catalog(spec,signal){const r=await fetch(BASE+"fileformat="+spec.format+"&pub="+spec.pub+(spec.issue?"&issue="+spec.issue:""),{redirect:"manual",signal});if(r.status===404){if(r.body)await r.body.cancel();return null;}const d=JSON.parse(new TextDecoder().decode(await bounded(r,4000000))),rows=d?.files?.T?.[spec.format];const hits=(Array.isArray(rows)?rows:[]).filter(x=>{try{const u=new URL(x.file?.url);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&u.pathname.split("/").pop()===spec.filename&&Number(x.filesize)>0&&Number(x.filesize)<=MAX;}catch{return false;}});
 if(hits.length!==1)return null;const x=hits[0];return {...spec,url:x.file.url,bytes:Number(x.filesize),revision:x.file.url+"|"+x.filesize};}
async function authorized(request,env){const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return false;const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token||!env.REMOTE_DB)return false;const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");return !!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first();}
export async function onRequestPost({request,env}){
 try{if(!await authorized(request,env))return reply({error:"Conecte a biblioteca familiar."},401);}catch{return reply({error:"Autenticação indisponível."},503);}
 const q=new URL(request.url).searchParams,action=q.get("action")||"manifest",specs=dateSpecs(new Date()),relay=env.STUDY_CLOUD_AUTHORIZED==="true"&&env.STUDY_OFFLINE_RELAY_AUTHORIZED==="true",c=new AbortController(),timer=setTimeout(()=>c.abort(),45000);
 try{
 if(action==="manifest"){const items=[],unavailable=[];for(let i=0;i<specs.length;i+=3){await Promise.all(specs.slice(i,i+3).map(async s=>{try{const f=await catalog(s,c.signal);if(f)items.push(f);else unavailable.push(s.id);}catch{unavailable.push(s.id);}}));}return reply({items,unavailable,relay});}
 if(!relay)return reply({error:"Transferência de arquivos offline requer autorização específica."},403);
 if(action==="layout"){const book=Number(q.get("book"));if(!Number.isInteger(book)||book<1||book>66)return reply({error:"Livro inválido."},400);
 const d=JSON.parse(new TextDecoder().decode(await bounded(await fetch(BASE+"fileformat=MP3&pub=nwt&booknum="+book,{redirect:"manual",signal:c.signal}),4000000)));
 const rows=(d?.files?.T?.MP3||[]).filter(x=>Number(x.booknum)===book&&Number(x.track)>0).sort((a,b)=>Number(a.track)-Number(b.track));const counts=rows.map((t,i)=>{const m=t.markers,n=(m?.markers||[]).map(x=>x.verseNumber).filter(x=>Number.isInteger(x)&&x>0);return Number(t.track)===i+1&&Number(m?.bibleBookNumber)===book&&Number(m?.bibleBookChapter)===i+1&&n.length>0&&n.length<=176&&n.every((v,j)=>v===j+1)?n.length:0;});if(!counts.length||counts.length>150||counts.some(n=>!n))return reply({error:"Numeração não confirmada."},422);return reply({book,counts});}
 if(action!=="file")return reply({error:"Operação inválida."},400);const spec=specs.find(x=>x.id===q.get("id"));if(!spec)return reply({error:"Arquivo fora da biblioteca essencial."},400);const f=await catalog(spec,c.signal);if(!f||q.get("revision")!==f.revision)return reply({error:"Catálogo mudou."},409);
 const bytes=await bounded(await fetch(f.url,{redirect:"manual",signal:c.signal}),MAX);if(bytes.length!==f.bytes||bytes[0]!==80||bytes[1]!==75)return reply({error:"Arquivo inválido."},422);
 return new Response(bytes,{headers:{...headers,"Content-Type":"application/zip","Content-Length":String(bytes.length)}});
 }catch{return reply({error:"Fonte oficial indisponível."},502);}finally{clearTimeout(timer);}
}
