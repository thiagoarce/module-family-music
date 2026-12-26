import {resolveDailyEpub} from "../_shared/daily-epub-audio.js";
// Private, single-day metadata resolver. No publication text or audio is returned.
// Enable only with applicable permission for automated access to the official source.
function citation(s){const m=/^w(\d{2})\.(0[1-9]|1[0-2])\s+(?:(?:p[áa]g(?:ina)?s?|p{1,2})\.?\s*)?(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?\s*(?:§{1,2}|par[áa]grafos?\.?|par[áa]g?\.?)\s*(\d{1,2})(?:\s*(?:[-–—]|a)\s*(\d{1,2}))?\.?$/i.exec(s.trim());if(!m)return null;const a=+m[5],b=+(m[6]||m[5]),end=+(m[4]||m[3]);return +m[3]>0&&end>=+m[3]&&end<=64&&a>0&&b>=a&&b<=60&&b-a<=8?[m[1],m[2],+m[3],a,b].join(":"):null;}
export async function onRequestPost({request,env}){
 const reply=(d,status=200)=>Response.json(d,{status,headers:{"Cache-Control":"private, no-store","Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff","Vary":"Authorization"}});
 if(env.STUDY_CLOUD_AUTHORIZED!=="true")return reply({error:"Consulta privada não habilitada."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem inválida."},403);
 const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token||!env.REMOTE_DB)return reply({error:"Conecte a biblioteca familiar."},401);
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca não encontrada."},403);}catch{return reply({error:"Autenticação indisponível."},503);}
 const q=new URL(request.url).searchParams,key=citation(q.get("citation")||""),d=new Date(Date.now()-3*3600000),date=[d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()].join("-");
 if(!key||q.get("date")!==date)return reply({error:"Referência ou data não identificada; consulta limitada a hoje."},400);
 const [yy,mm,page,a,b]=key.split(":").map(Number),issue=String(2000+yy)+String(mm).padStart(2,"0"),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000);
 let sample="";try{const len=Number(request.headers.get("Content-Length"));if(len<=18000){const body=await request.text();if(body.length<=12000)sample=body;}}catch{}
 // Values are [article ID, ...MEPS paragraph IDs], checked against each day's source.
 const known={
  "2026-12-12":{"24:04:18:13:14":[2024360],"24:04:16:13:14":[2024360]},
  "2026-12-25":{"24:04:24:18:19":[2024361,26,28]},
  "2026-12-26":{"24:07:25:18:19":[2024486,27,28]},
  "2026-12-27":{"24:05:29:10:11":[2024401,19,20]},
  "2026-12-28":{"24:06:30:14:15":[2024442,22,23]},
  "2026-12-29":{"24:12:24:17:18":[2024681,26,27]},
  "2026-12-30":{"24:08:28:8:9":[2024534,16,17]},
  "2026-12-31":{"24:09:29:14:16":[2024567,22,23,24]},
  "2027-1-1":{"25:04:3:8:8":[2025360,16]}
 };
 const [doc=0,...ids]=known[date]?.[key]||[];
 try{
  const result=await resolveDailyEpub({issue,page,doc,ids:ids.length?ids:null,first:a,last:b,sample,signal:ctrl.signal});
  return reply({kind:"daily-commentary",date,doc:result.doc,first:a,last:b,clips:result.clips,images:result.images,sourceFormat:result.sourceFormat,parserVersion:4});
 }catch(e){
  const code=ctrl.signal.aborted?"TIMEOUT":String(e.message||"SOURCE_ERROR");
  const error=code==="AUDIO_MARKERS"?"O áudio foi encontrado, mas os tempos dos parágrafos não foram confirmados.":
   /^(ARTICLE|EPUB|ISSUE)/.test(code)?"Não foi possível confirmar os parágrafos na edição de A Sentinela.":
   "Não foi possível consultar a gravação de A Sentinela. Tente novamente.";
  return reply({error,code:/^[A-Z0-9_]{1,48}$/.test(code)?code:"SOURCE_ERROR",doc:doc||null},422);
 }finally{clearTimeout(timer);}
}
