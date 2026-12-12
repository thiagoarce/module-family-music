import {readTranslationNotes} from "./bible-reading.js";
// Single verse, private metadata only. Requires permission for automated access.
const WOL="https://wol.jw.org",MAX=1500000;
function attr(s,k){const m=new RegExp("(?:^|\\s)"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i").exec(s);return m?(m[1]??m[2]):"";}
function plain(s){return s.replace(/<[^>]*>/g," ").replace(/&(?:nbsp|#160|#x[aA]0);/gi," ").replace(/&amp;/gi,"&").replace(/&(?:ndash|#8211);/gi,"–").replace(/&(?:mdash|#8212);/gi,"—").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();}
function norm(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function safePath(s){return /^\/pt\/wol\/(?:d\/r5\/lp-t\/\d{7,10}|pc\/r5\/lp-t\/\d{7,10}\/\d{1,4}\/\d{1,4})(?:#[\w=-]+)?$/.test(s)?WOL+s:"";}
function extract(html,chapter,verse){const heads=[...html.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi)],matches=heads.filter(h=>new RegExp("\\s"+chapter+"\\s*:\\s*"+verse+"\\s*$").test(plain(h[1])));if(matches.length!==1)return null;const h=matches[0],i=heads.indexOf(h),segment=html.slice(h.index+h[0].length,i+1<heads.length?heads[i+1].index:html.length);if(segment.length>120000)return null;
 const sections=[...segment.matchAll(/<h4\b[^>]*>([\s\S]*?)<\/h4\s*>/gi)],cross=[],guide=[],index=[],seen=new Map();let confirmed=0;for(let j=0;j<sections.length;j++){const a=sections[j],title=norm(plain(a[1])),body=segment.slice(a.index+a[0].length,j+1<sections.length?sections[j+1].index:segment.length);
 if(title==="referencias cruzadas"){confirmed++;for(const li of body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)){const t=plain(li[1]).replace(/^\+\s*/,"");if(t&&t.length<=220&&/\d{1,3}\s*:\s*\d{1,3}/.test(t)&&!cross.includes(t))cross.push(t);}continue;}
 if(title!=="indices"&&title!=="guia de pesquisa"&&title!=="indice das publicacoes")continue;confirmed++;
 let category=title==="indice das publicacoes"?"index":"guide";const tokens=/<a\b([^>]*)>([\s\S]*?)<\/a\s*>|<(?:h5|h6|strong|span|div|p|li)\b[^>]*>\s*(Guia de Pesquisa|Índice das Publicações)\s*</gi;for(const x of body.matchAll(tokens)){if(x[3]){category=norm(x[3])==="guia de pesquisa"?"guide":"index";continue;}const url=safePath(attr(x[1],"href")),label=plain(x[2]);if(!url||!label||label.length>180)continue;const key=category+":"+url,existing=seen.get(key);if(existing){if(!existing.label.includes(label))existing.label=(existing.label+" "+label).slice(0,200);continue;}const row={url,label};seen.set(key,row);(category==="guide"?guide:index).push(row);}
 }return {cross:cross.slice(0,20),guide:guide.slice(0,20),index:index.slice(0,30),confirmed:confirmed>0};}
async function bounded(r){if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>MAX){if(r.body)await r.body.cancel();throw Error("Fonte indisponível.");}const rd=r.body.getReader(),d=new TextDecoder(),parts=[];let n=0;try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>MAX)throw Error("Limite de resposta.");parts.push(d.decode(value,{stream:true}));}parts.push(d.decode());return parts.join("");}catch(e){await rd.cancel();throw e;}}
export async function onRequestPost({request,env}){
 const reply=(d,status=200)=>Response.json(d,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"}});
 if(env.STUDY_CLOUD_AUTHORIZED!=="true")return reply({error:"Pesquisa integrada indisponível."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem inválida."},403);
 const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token||!env.REMOTE_DB)return reply({error:"Conecte a biblioteca familiar."},401);
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca não encontrada."},403);}catch{return reply({error:"Autenticação indisponível."},503);}
 const q=new URL(request.url).searchParams,[book,chapter,verse]=["book","chapter","verse"].map(k=>Number(q.get(k)));if(![book,chapter,verse].every(Number.isInteger)||book<1||book>66||chapter<1||chapter>150||verse<1||verse>176)return reply({error:"Referência inválida."},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000);
 try{
 const [noteResult,wolResult]=await Promise.allSettled([
 readTranslationNotes(book,chapter,verse,ctrl.signal),
 (async()=>{const url=WOL+"/pt/wol/b/r5/lp-t/nwt/"+book+"/"+chapter,html=await bounded(await fetch(url,{redirect:"manual",signal:ctrl.signal})),data=extract(html,chapter,verse);if(!data||!data.confirmed)throw Error("Pesquisa não confirmada");return data;})()
 ]);
 const notesAvailable=noteResult.status==="fulfilled",researchAvailable=wolResult.status==="fulfilled";
 if(!notesAvailable&&!researchAvailable)return reply({error:"Fontes indisponíveis ou notas sem alinhamento seguro.",notesAvailable,researchAvailable},502);
 const data=researchAvailable?wolResult.value:{cross:[],guide:[],index:[],confirmed:false};
 return reply({book,chapter,verse,...data,notes:notesAvailable?noteResult.value:[],notesAvailable,researchAvailable});
 }finally{clearTimeout(timer);}
}
