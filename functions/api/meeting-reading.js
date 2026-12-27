import {lesson} from "../_shared/meeting-lessons.js";
import weeks from "../../meeting-weeks.js";
import {rtfRows} from "../_shared/study-rtf.js";
import {watchtowerByDate,discoverMidweek,discoverWatchtower,meetingSync} from "../_shared/meeting-sync.js";
// Individual public RTF file locations confirmed in official catalog diagnostics.
// No arbitrary URL input, public reading route, bulk downloads, or content persistence.
const refs={
"2026-W50":{midweek:{title:"Ezequiel 3–4",file:"mwb_T_202611_05.rtf",url:"https://cfp2.jw-cdn.org/a/e0d8ba8/1/o/mwb_T_202611_05.rtf"},watchtower:{title:"Mostre que você é grato — Por que e como?",file:"w_T_202610_02.rtf",url:"https://cfp2.jw-cdn.org/a/1088efd/1/o/w_T_202610_02.rtf"}},
"2026-W51":{midweek:{title:"Ezequiel 5–6",file:"mwb_T_202611_06.rtf",url:"https://cfp2.jw-cdn.org/a/069431c/1/o/mwb_T_202611_06.rtf"},watchtower:{title:"É um privilégio poder participar em milagres modernos!",file:"w_T_202610_03.rtf",url:"https://cfp2.jw-cdn.org/a/9a346d4/1/o/w_T_202610_03.rtf"}},
"2026-W52":{midweek:{title:"Ezequiel 7–8",file:"mwb_T_202611_07.rtf",url:"https://cfp2.jw-cdn.org/a/75ab77/1/o/mwb_T_202611_07.rtf"},watchtower:{title:"Com bons amigos ‘podemos resistir’",file:"w_T_202610_04.rtf",url:"https://cfp2.jw-cdn.org/a/a3e881f/1/o/w_T_202610_04.rtf"}},
"2026-W53":{midweek:{title:"Ezequiel 9–10",file:"mwb_T_202611_08.rtf",url:"https://cfp2.jw-cdn.org/a/8f886ce/1/o/mwb_T_202611_08.rtf"},watchtower:{title:"Tire tempo para o texto diário",file:"w_T_202610_05.rtf",url:"https://cfp2.jw-cdn.org/a/cd06cd/1/o/w_T_202610_05.rtf"}}
};
const MAX=2*1024*1024;
function weekAt(now){const d=new Date(now-3*3600000),thu=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+3-((d.getUTCDay()+6)%7))),y=thu.getUTCFullYear(),w=Math.ceil(((thu-Date.UTC(y,0,1))/86400000+1)/7);return y+"-W"+String(w).padStart(2,"0");}
function reply(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Authorization"}});}
async function readBytes(r){if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>MAX){if(r.body)await r.body.cancel();throw Error("Resposta da fonte inválida.");}const reader=r.body.getReader(),parts=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX)throw Error("RTF acima do limite.");parts.push(value);}}catch(e){await reader.cancel();throw e;}const bytes=new Uint8Array(n);let off=0;for(const p of parts){bytes.set(p,off);off+=p.byteLength;}return bytes.buffer;}
function buildSection(buffer,title){const rows=rtfRows(buffer,true);if(rows.length<3||rows.length>800||rows.reduce((n,b)=>n+b.text.length,0)>120000)throw Error("Estrutura da reunião fora dos limites.");return {title,date:"",blocks:rows};}
export async function onRequestPost({request,env}){
 // Existing operator authorization flag is necessary, not proof of publisher permission.
 // Enable only where the operator has permission for private cloud reading of these publications.
 if(env.STUDY_CLOUD_AUTHORIZED!=="true")return reply({error:"Leitura online não habilitada. Abra a fonte oficial.",code:"PRIVATE_DISABLED"},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem não autorizada."},403);
 const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token)return reply({error:"Conecte sua biblioteca familiar em Ajustes.",code:"FAMILY_REQUIRED"},401);
 if(!env.REMOTE_DB)return reply({error:"Biblioteca familiar indisponível."},503);
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca familiar não encontrada."},403);}catch{return reply({error:"Não foi possível validar a biblioteca familiar."},503);}
 const q=new URL(request.url).searchParams,week=q.get("week"),kind=q.get("kind");
 if(kind!=="midweek"&&kind!=="watchtower")return reply({error:"Tipo de reunião inválido."},400);
 const now=Date.now();if(week!==weekAt(now))return reply({error:"Leitura online limitada à semana atual (horário de Brasília).",code:"WEEK_LIMIT"},400);
 if(kind==="midweek"&&q.has("lesson")){
  try{
   const rows=await lesson(weeks[week],Number(q.get("part")),Number(q.get("lesson")));
   if(rows.length)return reply({week,rows});
  }catch{}
  return reply({error:"Referência indisponível."},404);
 }
 let m=refs[week]?.[kind];const knownDocs={"2026-W50":2026601,"2026-W51":2026602,"2026-W52":2026604,"2026-W53":2026605};
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),25000);
 const resolveWatch=()=>discoverWatchtower(week,c.signal).catch(()=>watchtowerByDate(now,c.signal,weeks[week]?.watchtower));
 try{if(!m)m=kind==="watchtower"?await resolveWatch():await discoverMidweek(now,c.signal);if(!m)return reply({error:"Arquivo da semana não confirmado.",code:"NOT_MAPPED"},404);const r=await fetch(m.url,{redirect:"manual",signal:c.signal,headers:{Accept:"application/rtf, text/rtf, */*"}});if(!r.ok){if(r.body)await r.body.cancel();return reply({error:"Fonte oficial retornou HTTP "+r.status,code:"SOURCE_HTTP"},502);}const section=buildSection(await readBytes(r),m.title);let doc=kind==="watchtower"?(m.doc||knownDocs[week]||0):0,sync=null;if(kind==="watchtower"&&!doc){try{const candidate=await resolveWatch();if(candidate?.file===m.file)doc=candidate.doc;}catch{}}if(doc&&doc!==2026601){
  const extra=new AbortController(),deadline=setTimeout(()=>extra.abort(),6500);
  try{sync=await meetingSync(doc,extra.signal);}catch{}finally{clearTimeout(deadline);}
 }return reply({privateReading:true,week,kind,filename:m.file,sections:[section],doc,sync});}
 catch{return reply({error:"Não foi possível processar o RTF da reunião.",code:"RTF_PROCESS"},502);}finally{clearTimeout(timer);}
}
