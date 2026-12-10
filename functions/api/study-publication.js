// Return only the official public EPUB download link; never proxy or store the publication.
export async function onRequestGet({request}){
 const year=Number(new URL(request.url).searchParams.get("year")),current=new Date().getUTCFullYear();
 if(!Number.isInteger(year)||year<current-2||year>current+1)return Response.json({error:"Ano não suportado."},{status:400});
 try{
  const endpoint=new URL("https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS");
  endpoint.search=new URLSearchParams({alllangs:"0",fileformat:"EPUB",langwritten:"T",output:"html",pub:"es"+String(year).slice(-2),txtCMSLang:"T"});
  const r=await fetch(endpoint,{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});
  if(!r.ok)throw Error("upstream");
  const d=await r.json(),rows=d.files?.T?.EPUB;
  for(const f of Array.isArray(rows)?rows:[]){try{const u=new URL(f.file?.url);if(u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&/\.epub$/i.test(u.pathname))return Response.json({year,url:u.href},{headers:{"Cache-Control":"public, max-age=3600"}});}catch{}}
  return Response.json({error:"EPUB indisponível."},{status:404});
 }catch{return Response.json({error:"Não foi possível consultar o catálogo oficial."},{status:502});}
}
