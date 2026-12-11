// Publication download metadata only. No proxy, scraping, or publication bytes returned.
const allowed=new Set(["mwb:202611","w:202609","w:202610"]);
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=PDF,EPUB,JWPUB,RTF,TXT&langwritten=T&output=html&";
function official(raw,pub,issue,format){try{const u=new URL(raw),filename=u.pathname.split("/").pop(),expected=pub+"_T_"+issue+"."+format.toLowerCase();return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&filename.toLowerCase()===expected.toLowerCase()?{url:u.href,filename}:null;}catch{return null;}}
export async function onRequestGet({request}){
 const q=new URL(request.url).searchParams,pub=q.get("pub"),issue=q.get("issue"),diagnostic=q.get("diagnostic")==="1";
 const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":status===200&&!diagnostic?"public, max-age=3600":"no-store","X-Content-Type-Options":"nosniff"}});
 if(!allowed.has(pub+":"+issue))return reply({error:"Edição ainda não identificada."},400);
 try{const r=await fetch(BASE+"pub="+pub+"&issue="+issue+"&txtCMSLang=T",{redirect:"manual",headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});if(!r.ok)return reply({error:"Catálogo oficial indisponível.",status:r.status},502);
 const d=await r.json(),formats=d?.files?.T||{},links={};for(const format of ["EPUB","RTF","PDF","JWPUB","TXT"]){const rows=Array.isArray(formats[format])?formats[format]:[],valid=rows.map(f=>official(f.file?.url,pub,issue,format)).filter(Boolean);if(valid.length===1)links[format]=valid[0];}
 const result={pub,issue,formats:Object.keys(formats),links};if(diagnostic&&links.EPUB){try{const head=await fetch(links.EPUB.url,{method:"HEAD",redirect:"manual",headers:{Origin:new URL(request.url).origin}});result.epubHead={status:head.status,cors:head.headers.get("Access-Control-Allow-Origin"),length:head.headers.get("Content-Length"),type:head.headers.get("Content-Type")};}catch{result.epubHead={error:"HEAD indisponível"};}}
 if(!links.EPUB&&!diagnostic)return reply({...result,error:"EPUB não encontrado no catálogo."},404);return reply(result);
 }catch{return reply({error:"Não foi possível consultar o catálogo oficial."},502);}
}