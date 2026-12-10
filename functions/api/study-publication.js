// Official public download metadata only. No proxy or publication storage.
export async function onRequestGet({request}){
 const q=new URL(request.url).searchParams,year=Number(q.get("year")),month=Number(q.get("month")),now=new Date().getUTCFullYear();
 const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":status===200?"public, max-age=3600":"no-store"}});
 if(!Number.isInteger(year)||year<now-2||year>now+1||!Number.isInteger(month)||month<1||month>12)return reply({error:"Ano ou mês inválido."},400);
 const pub="es"+String(year).slice(-2),filename=pub+"_T_"+String(month).padStart(2,"0")+".rtf";
 try{
 const url="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=PDF,EPUB,JWPUB,RTF,TXT,BRL,BES,DAISY,UPDATEPKG&langwritten=T&output=html&pub="+pub+"&txtCMSLang=T";
 const r=await fetch(url,{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});
 if(!r.ok)return reply({error:"Catálogo oficial: HTTP "+r.status},502);
 const d=await r.json(),rows=d.files?.T?.RTF;
 for(const f of Array.isArray(rows)?rows:[]){try{const u=new URL(f.file?.url);if(Number(f.track)===month&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&u.pathname.split("/").pop().toLowerCase()===filename.toLowerCase())return reply({year,month,format:"RTF",url:u.href,filename});}catch{}}
 return reply({error:"O catálogo oficial não oferece RTF para este mês."},404);
 }catch{return reply({error:"Não foi possível consultar o catálogo oficial."},502);}
}