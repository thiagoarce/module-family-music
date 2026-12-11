// Publication download metadata only. No proxy, scraping, or publication bytes returned.
const allowed=new Set(["mwb:202611","w:202609","w:202610"]);
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=PDF,EPUB,JWPUB,RTF,TXT&langwritten=T&output=html&";
function rtfRow(f){try{const u=new URL(f.file?.url),filename=u.pathname.split("/").pop();if(u.protocol!=="https:"||u.port||u.username||u.password||!(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))||!/^[a-z0-9_.-]{1,150}\.rtf$/i.test(filename))return null;return {filename,url:u.href,title:String(f.title||"").slice(0,180),label:String(f.label||"").slice(0,100),track:f.track??null,docid:f.docid??null,filesize:f.filesize??null,pub:f.pub??null};}catch{return null;}}
function official(raw,pub,issue,format){try{const u=new URL(raw),filename=u.pathname.split("/").pop(),expected=pub+"_T_"+issue+"."+format.toLowerCase();return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&filename.toLowerCase()===expected.toLowerCase()?{url:u.href,filename}:null;}catch{return null;}}
export async function onRequestGet({request}){
 const q=new URL(request.url).searchParams,pub=q.get("pub"),issue=q.get("issue"),diagnostic=q.get("diagnostic")==="1";
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":status===200&&!diagnostic?"public, max-age=3600":"no-store","X-Content-Type-Options":"nosniff"}});
 if(!allowed.has(pub+":"+issue))return reply({error:"Edição ainda não identificada."},400);
 try{const r=await fetch(BASE+"pub="+pub+"&issue="+issue+"&txtCMSLang=T",{redirect:"manual",headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});if(!r.ok)return reply({error:"Catálogo oficial indisponível.",status:r.status},502);
 const d=await r.json(),formats=d?.files?.T||{},links={};for(const format of ["EPUB","RTF","PDF","JWPUB","TXT"]){const rows=Array.isArray(formats[format])?formats[format]:[],valid=rows.map(f=>official(f.file?.url,pub,issue,format)).filter(Boolean);if(valid.length===1)links[format]=valid[0];}
 const rtf=(Array.isArray(formats.RTF)?formats.RTF:[]).map(rtfRow).filter(x=>x&&new RegExp("^"+pub+"_T_"+issue+"_[0-9]{2}\\.rtf$","i").test(x.filename)&&Number.isInteger(Number(x.track))&&Number(x.track)===Number(x.filename.slice(-6,-4))&&Number(x.filesize)>0&&Number(x.filesize)<=2097152);
 const result={probeVersion:3,pub,issue,formats:Object.keys(formats),links,rtfFiles:rtf};
 if(diagnostic){
 const rows=Array.isArray(formats.RTF)?formats.RTF:[];result.rtf={count:rows.length,valid:rows.map(rtfRow).filter(Boolean).slice(0,80),rejected:rows.filter(f=>!rtfRow(f)).slice(0,20).map(f=>({fields:Object.keys(f||{}),filename:String(f?.file?.url||"").split("/").pop().split("?")[0].slice(0,150),track:f?.track??null,docid:f?.docid??null}))};
 const relevant=pub==="w"?[2026601,2026602,2026566]:[202026405,202026406,202026407];
 const candidates=result.rtf.valid.filter(x=>relevant.includes(Number(x.docid)));
 const sample=(candidates.length?candidates:result.rtf.valid).slice(0,3);
 result.rtf.head=await Promise.all(sample.map(async x=>{try{const h=await fetch(x.url,{method:"HEAD",redirect:"manual",headers:{Origin:new URL(request.url).origin}});return {filename:x.filename,status:h.status,cors:h.headers.get("Access-Control-Allow-Origin"),length:h.headers.get("Content-Length"),type:h.headers.get("Content-Type")};}catch{return {filename:x.filename,error:"HEAD indisponível"};}}));
 }if(diagnostic&&links.EPUB){try{const head=await fetch(links.EPUB.url,{method:"HEAD",redirect:"manual",headers:{Origin:new URL(request.url).origin}});result.epubHead={status:head.status,cors:head.headers.get("Access-Control-Allow-Origin"),length:head.headers.get("Content-Length"),type:head.headers.get("Content-Type")};}catch{result.epubHead={error:"HEAD indisponível"};}}
 if(!rtf.length&&!links.EPUB&&!diagnostic)return reply({...result,error:"Nenhum RTF individual ou EPUB encontrado no catálogo."},404);return reply(result);
 }catch{return reply({error:"Não foi possível consultar o catálogo oficial."},502);}
}