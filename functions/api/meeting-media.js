// Only public meeting references. No reader credentials, article bodies or media proxy.
import weeks from "../../meeting-weeks.js";
import {get, attr, plain, images, safe} from "../_shared/meeting-sync.js";
const base="https://wol.jw.org/pt/wol/";
export function weekPath(key,now=new Date()){
 const m=/^(20\d\d)-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(key);
 if(!m)return "";
 const jan4=new Date(Date.UTC(+m[1],0,4));
 const thu=new Date(+jan4+(4-(jan4.getUTCDay()||7)+7*(+m[2]-1))*86400000);
 if(thu.getUTCFullYear()!==+m[1]||Math.abs(+thu-now)>61*86400000)return "";
 return m[1]+"/"+Number(m[2]);
}
export function documents(html){
 const ids={midweek:new Set(),watchtower:new Set()};
 for(const a of html.matchAll(/<a\b([^>]*)>/gi)){
  const m=/^\/pt\/wol\/d\/r5\/lp-t\/(\d{7,9})(?:#[\w-]+)?$/.exec(attr(a[1],"href"));
  if(!m)continue;
  const c=attr(a[1],"class").split(/\s+/);
  if(!c.includes("docId-"+m[1]))continue;
  if(c.includes("pub-mwb")&&c.includes("docClass-106"))ids.midweek.add(+m[1]);
  if(c.includes("pub-w")&&c.includes("docClass-40"))ids.watchtower.add(+m[1]);
 }
 return Object.fromEntries(Object.entries(ids).filter(([,s])=>s.size===1).map(([k,s])=>[k,[...s][0]]));
}
function title(s){return plain(s||"").replace(/\s+([.!?,])/g,"$1").replace(/&amp;/g,"&").slice(0,154);}
export function article(kind,doc,html){
 const body=/<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(html)?.[1]||"";
 if(!body)throw Error("Publicação indisponível");
 if(kind==="watchtower"){
  const numbers=Array.from(body.matchAll(/\bdata-pnum=["'](\d{1,2})["']/gi),m=>Number(m[1]));
  const paragraphs=numbers.length&&numbers.every((n,i)=>n===i+1)?numbers.length:0;
  return {doc,paragraphs,title:title(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(body)?.[1]),images:images(body)};
 }
 const reading=title(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(body)?.[1]).replace(/-/g,"–");
 const parts=[];
 let area="treasures";
 const ministry=body.search(/faça seu melhor no ministério/i),life=body.search(/nossa vida cristã/i);
 for(const section of body.split(/<h3\b/i).slice(1)){
  const [heading,content]=section.split(/<\/h3>/i);
  const h=/^(\d{1,2})\.\s*(.+)/.exec(title(heading.slice(heading.indexOf(">")+1)));
  if(!h||!content)continue;
  const offset=body.indexOf(section);
  if(ministry>=0&&offset>ministry)area="ministry";
  if(life>=0&&offset>life)area="life";
  const p={area,number:+h[1],title:h[2],images:[],videos:[]};
  const duration=/\((\d{1,2}) min\.?\)/i.exec(plain(content));
  if(duration)p.minutes=+duration[1];
  for(const img of content.matchAll(/<img\b([^>]*)>/gi)){
   const path=attr(img[1],"src");
   if(/^\/pt\/wol\/mp\/r5\/lp-t\/mwb\d{2}\/20\d{2}\/\d{1,6}$/.test(path))p.images.push("https://wol.jw.org"+path);
  }
  for(const link of content.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)){
   const path=attr(link[1],"href"),labelText=title(link[2]);
   if(path.startsWith("/pt/wol/pc/r5/lp-t/"+doc+"/")&&/\/\d{1,4}\/\d{1,4}$/.test(path)&&labelText&&!/^cântico/i.test(labelText)){
    (p.links||=[]).push({label:labelText.slice(0,90),url:"https://wol.jw.org"+path});
   }
   if(!attr(link[1],"data-video"))continue;
   const key=/[?&]lank=([a-zA-Z0-9_-]{3,90}_VIDEO)(?:&|$)/.exec(attr(link[1],"href").replace(/&amp;/g,"&"))?.[1];
   if(!key||p.videos.some(v=>v.key===key))continue;
   const tail=content.slice(link.index+link[0].length).split("</p>")[0];
   const label=title(/<em\b[^>]*>([\s\S]*?)<\/em>/i.exec(tail)?.[1]||link[2]).replace(/\.$/,"");
   p.videos.push({key,title:!label||/^mostre o vídeo$/i.test(label)?p.title:label});
  }
  if(/joias espirituais|leitura da bíblia/i.test(p.title)){
   const ref=Array.from(content.split("</p>").find(p=>p.includes("data-bid="))?.matchAll(/<a\b[^>]*data-bid=[^>]*>([\s\S]*?)<\/a>/gi)||[],a=>title(a[1])).join(" ");
   if(ref&&ref.length<45)p.ref=ref;
  }
  if(/estudo bíblico de congregação/i.test(p.title)){
   const cite=plain(content.split("</p>")[0]).replace(/^\(\d+ min\)\s*/,"").replace(/\s+,/g,",");
   if(cite.length<115)p.ref=cite;
  }
  parts.push(p);
 }
 if(!parts.length)throw Error("Programa indisponível");
 // A lead illustration can precede the first numbered heading.
 const lead=body.split(/<h3\b[^>]*>\s*(?:<strong>)?1\./i)[0];
 if(lead!==body)for(const img of lead.matchAll(/<img\b([^>]*)>/gi)){
  const path=attr(img[1],"src");
  if(/^\/pt\/wol\/mp\/r5\/lp-t\/mwb\d{2}\/20\d{2}\/\d{1,6}$/.test(path))parts[0].images.unshift("https://wol.jw.org"+path);
 }
 return {doc,reading,parts};
}
export async function onRequestGet({request}){
 const q=new URL(request.url).searchParams,week=q.get("week"),path=weekPath(week);
 if(!path)return Response.json({error:"Semana inválida"},{status:400});
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
 try{
  // Resolve only spoken Bible introductions and teaching videos on demand.
  const key=q.get("video");
  if(key){
   if(!/^pub-(?:jwb(?:-\d{1,4})?|nwtsv|mwbv|jwbai|jwbcov\d{2})_(?:\d{6}_)?\d{1,4}_VIDEO$/.test(key))return Response.json({error:"Use o link oficial"},{status:400});
   const {media}=JSON.parse(await get("https://b.jw-cdn.org/apis/mediator/v1/media-items/T/"+key,ctrl.signal));
   const item=media?.find(v=>v.languageAgnosticNaturalKey===key&&v.type==="video"&&!/music/i.test(v.primaryCategory));
   const files=(item?.files||[]).filter(f=>f.mimetype==="video/mp4"&&safe(f.progressiveDownloadURL,".mp4"));
   const file=["720p","480p","360p","240p"].map(size=>files.find(f=>f.label===size)).find(Boolean);
   if(!file)throw Error();
   return Response.json({url:file.progressiveDownloadURL},{headers:{"Cache-Control":"public, max-age=900"}});
  }
  if(weeks[week])return Response.json(weeks[week],{headers:{"Cache-Control":"public, max-age=3600"}});
  const ids=documents(await get(base+"meetings/r5/lp-t/"+path,ctrl.signal));
  const result={week};
  await Promise.all(Object.entries(ids).map(async ([kind,id])=>{
   try{result[kind]=article(kind,id,await get(base+"d/r5/lp-t/"+id,ctrl.signal));}catch{/* Allow the other publication to be used independently. */}
  }));
  if(!result.midweek&&!result.watchtower)throw Error();
  return Response.json(result,{headers:{"Cache-Control":"public, max-age=3600"}});
 }catch{return Response.json({error:"Programação indisponível"},{status:503});}
 finally{clearTimeout(timer);}
}
