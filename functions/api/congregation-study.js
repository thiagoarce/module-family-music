// Private current-week reading only. Enable only with applicable source permission.
const WOL="https://wol.jw.org",BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&langwritten=T&output=json&";
function attr(s,k){const m=new RegExp("(?:^|\\s)"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i").exec(s);return m?(m[1]??m[2]):"";}
function plain(s){return s.replace(/<[^>]*>/g," ").replace(/&(?:nbsp|#160|#x[aA]0);/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&(?:ndash|#8211);/gi,"–").replace(/&(?:mdash|#8212);/gi,"—").replace(/&(?:sect|#167);/gi,"§").replace(/&#(\d+);/g,(_,n)=>+n>0&&+n<65536?String.fromCharCode(+n):"").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();}
function norm(s){return plain(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function weekAt(now){const d=new Date(now-3*3600000),thu=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+3-((d.getUTCDay()+6)%7))),y=thu.getUTCFullYear(),w=Math.ceil(((thu-Date.UTC(y,0,1))/86400000+1)/7);return y+"-W"+String(w).padStart(2,"0");}
async function bounded(r){if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>2000000){if(r.body)await r.body.cancel();throw Error("Fonte indisponível.");}const rd=r.body.getReader(),d=new TextDecoder(),parts=[];let n=0;try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>2000000)throw Error("Resposta extensa.");parts.push(d.decode(value,{stream:true}));}parts.push(d.decode());return parts.join("");}catch(e){await rd.cancel();throw e;}}
const get=(url,signal)=>fetch(url,{redirect:"manual",signal});
function citationLinks(html){
 const out=new Map();
 let current="";
 for(const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){
  const text=plain(m[2]),path=attr(m[1],"href").split("#")[0];
  if(!/^\/pt\/wol\/(?:pc\/r5\/lp-t\/\d{7,10}\/\d{1,4}\/\d{1,4}|d\/r5\/lp-t\/\d{7,10})$/.test(path))continue;
  const prefix=/^([a-z][a-z0-9]{1,8})\s+(?:introdução da seção|cap[.]?|lição|história)\s+\d/i.exec(text);
  if(prefix)current=prefix[1].toLowerCase();
  const a=/^(?:([a-z][a-z0-9]{1,8})\s+)?(?:cap[.]?|lição|história)\s+(\d{1,3})[.,]?$/i.exec(text);
  if(!a||!current||!Number(a[2]))continue;
  out.set(path,{citation:a[1]?text:current+" "+text,pub:current,chapter:+a[2],path});
 }
 return [...out.values()];
}
function workbookPath(html){
 const choices=new Set();
 for(const a of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){
  const href=attr(a[1],"href");
  if(/^\/pt\/wol\/d\/r5\/lp-t\/\d{7,10}$/.test(href)&&/\bapostila vida e ministerio\b/.test(norm(a[2])))choices.add(href);
 }
 return choices.size===1?[...choices][0]:null;
}
function weeklyCitation(html){const headings=[...html.matchAll(/<h[234]\b[^>]*>([\s\S]*?)<\/h[234]\s*>/gi)],h=headings.filter(x=>/^\d{1,2}\.\s*estudo biblico de congregacao$/.test(norm(x[1])));if(h.length!==1)return null;const at=headings.indexOf(h[0]),start=h[0].index+h[0][0].length,end=at+1<headings.length?headings[at+1].index:Math.min(html.length,start+10000),links=citationLinks(html.slice(start,end));return links.length===1?links[0]:null;}
function safeImage(p){return /^\/pt\/wol\/mp\/r5\/lp-t\/[a-z0-9]{2,10}\/20\d{2}\/\d{1,6}$/.test(p)?WOL+p:"";}
function parseArticle(html){const titleMatch=/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(html);if(!titleMatch)return null;const title=plain(titleMatch[1]);if(!title||title.length>220)return null;
 // WOL chapter body identified by publication paragraph IDs. Do not include page chrome.
 const blocks=[],images=[],used=new Set();let state="reading",lastQuestion=-1;
 const tail=html.slice(titleMatch.index+titleMatch[0].length),tokens=/<figure\b[^>]*>([\s\S]*?)<\/figure\s*>|<(p|h[234])\b([^>]*)>([\s\S]*?)<\/\2\s*>/gi;
 for(const m of tail.matchAll(tokens)){if(m[1]!==undefined){for(const a of m[1].matchAll(/<(img|a)\b([^>]*)>/gi)){const url=safeImage(attr(a[2],a[1]==="img"?"src":"href"));if(url&&!images.some(x=>x.url===url)){images.push({url,label:"Imagem",block:Math.max(0,blocks.length-1)});break;}}continue;}
 const tag=m[2],a=m[3],inner=m[4],id=attr(a,"data-pid")||(/^p(\d+)$/.exec(attr(a,"id"))||[])[1];if(!id||!/^\d{1,4}$/.test(id)||used.has(id))continue;const t=plain(inner),n=norm(t);if(!t||t.length>8000)continue;used.add(id);
 if(/^(?:edicao impressa|sua resposta|a sua resposta)$/.test(n))continue;
 if(/^(?:leia o relato na biblia|para considerar|analise mais a fundo|medite no que aprendeu|pense no quadro completo|aprenda mais)\s*[:.]?$/.test(n))state="questions";
 const links=[];for(const x of inner.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){const p=attr(x[1],"href"),label=plain(x[2]);if(label&&label.length<=150&&/^\/pt\/wol\/(?:pc\/r5\/lp-t\/\d{7,10}\/\d{1,4}\/\d{1,4}|d\/r5\/lp-t\/\d{7,10})(?:#[\w=-]+)?$/.test(p)&&!links.some(y=>y.url===WOL+p))links.push({url:WOL+p,label});}
 blocks.push({kind:tag==="p"?"p":"h",text:t,links:links.slice(0,10),pid:+id});if(blocks.length>200)return null;
 }
 if(blocks.length<5||blocks.reduce((n,b)=>n+b.text.length,0)>60000||state!=="questions")return null;return {title,blocks,images:images.slice(0,20)};}
function trackFor(rows,doc){const matches=(Array.isArray(rows)?rows:[]).filter(t=>Number(t.docid)===doc);if(matches.length!==1)return null;const t=matches[0];try{const u=new URL(t.file?.url),end=Number(t.duration);if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))||!u.pathname.endsWith(".mp3")||!Number.isFinite(end)||end<=0||end>3600)return null;return {url:u.href,start:0,end,label:"Gravação oficial do capítulo"};}catch{return null;}}
export async function onRequestPost({request,env}){
 const reply=(d,status=200)=>Response.json(d,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
 if(env.STUDY_CLOUD_AUTHORIZED!=="true")return reply({error:"Leitura privada não habilitada."},503);const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem inválida."},403);
 const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token||!env.REMOTE_DB)return reply({error:"Conecte a biblioteca familiar."},401);
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca não encontrada."},403);}catch{return reply({error:"Autenticação indisponível."},503);}
 const week=new URL(request.url).searchParams.get("week");if(week!==weekAt(Date.now()))return reply({error:"Estudo online limitado à semana atual."},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);let source="",stage="workbook";
 try{
 const {default:weeks}=await import("../../meeting-weeks.js");
 const {assignedBook,catalogBook}=await import("../_shared/congregation-rtf.js");
 const guide=weeks[week]?.midweek;
 const assignment=assignedBook(guide);
 if(assignment){
  const result=await catalogBook(assignment,ctrl.signal).catch(()=>null);
  if(result)return reply({week,citation:assignment.ref,...result});
 }
 const [year,w]=week.split("-W");
 const known={"2026-W50":202026406,"2026-W51":202026407,"2026-W52":202026408};
 const workbookDoc=guide?.doc||known[week];
 const workbook=workbookDoc?WOL+"/pt/wol/d/r5/lp-t/"+workbookDoc:WOL+"/pt/wol/meetings/r5/lp-t/"+year+"/"+Number(w);
 const page=await bounded(await get(workbook,ctrl.signal));
 let cite=weeklyCitation(page);
 if(!cite&&!workbookDoc){
  const path=workbookPath(page);
  if(path)cite=weeklyCitation(await bounded(await get(WOL+path,ctrl.signal)));
 }
 if(!cite)return reply({error:"Publicação da semana não identificada com segurança.",stage},422);
 stage="chapter";let r=await get(WOL+cite.path,ctrl.signal),path=cite.path;if(r.status>=300&&r.status<400){const dest=new URL(r.headers.get("Location"),WOL);if(r.body)await r.body.cancel();if(dest.origin!==WOL||!/^\/pt\/wol\/d\/r5\/lp-t\/\d{7,10}$/.test(dest.pathname))throw Error("Destino inválido.");path=dest.pathname;r=await get(WOL+path,ctrl.signal);}const m=/^\/pt\/wol\/d\/r5\/lp-t\/(\d{7,10})$/.exec(path);if(!m){if(r.body)await r.body.cancel();throw Error("Capítulo não confirmado.");}const doc=+m[1];source=WOL+path;
 const data=parseArticle(await bounded(r));if(!data)return reply({error:"Estrutura do capítulo não reconhecida.",source,stage},422);
 stage="audio";let audio=null;try{const d=JSON.parse(await bounded(await get(BASE+"fileformat=MP3&docid="+doc+"&txtCMSLang=T",ctrl.signal)));audio=trackFor(d?.files?.T?.MP3,doc);if(!audio){const p=JSON.parse(await bounded(await get(BASE+"fileformat=MP3&pub="+cite.pub+"&txtCMSLang=T",ctrl.signal)));audio=trackFor(p?.files?.T?.MP3,doc);}}catch{}
 return reply({week,doc,citation:cite.citation,source,title:data.title,blocks:data.blocks,images:data.images,audio});
 }catch{return reply({error:"Não foi possível consultar o material oficial.",source,stage},502);}finally{clearTimeout(timer);}
}