import {readerCommand,readerState} from "../_shared/reader-control.js";
// Shared-library members may control only locally opted-in, online devices.
const ONLINE=30000, STALE=7*86400000, CMD_TTL=20000;
const KINDS=["tv","projector","phone","computer","other"];
const LANGS=["pt-BR","en","es","it","fr","ja","ko","de","bzs"];
const GROUPS=["morning","broadcast","movies","experiences"];
const PLAYLISTS=["all","clips","signclips","conventions","signconventions","children","audio","multi","sleep","hymns","favorites","recent","video","international","soundtrack"];
const SUBS=["off","pt-BR","en","es","it","fr","de"],MUSIC_SUBS=["off","original",...LANGS.filter(l=>l!=="bzs")];
function mediaSession(x){return typeof x==="string"&&/^[0-9a-f]{48}$/.test(x)?x:"";}
function captionOptions(v){if(!v||!mediaSession(v.session)||!MUSIC_SUBS.includes(v.primary)||!MUSIC_SUBS.includes(v.secondary)||!["small","normal","large"].includes(v.size)||!["split","stack"].includes(v.layout))return null;return {session:v.session,primary:v.primary,secondary:v.secondary,size:v.size,layout:v.layout};}
function cueOptions(v){if(!v||!mediaSession(v.session)||!["once","loop","off"].includes(v.mode))return null;if(v.mode==="off")return {session:v.session,mode:"off"};if(!Number.isFinite(v.start)||!Number.isFinite(v.end)||v.start<0||v.end>100000||v.end-v.start<.15||v.end-v.start>60)return null;return {session:v.session,mode:v.mode,start:v.start,end:v.end};}
const SIMPLE=["play","pause","next","previous","stop","fullscreen","exitFullscreen","back10","forward10","captions","favorite"];
const COLLECTIVE=["play","pause","stop","playlist","volume","routine"];
function short(x,n){return typeof x==="string"?x.slice(0,n):"";}
function number(x,max){return Number.isFinite(x)?Math.max(0,Math.min(max,x)):0;}
function ref(s){if(!s||typeof s.id!=="string"||! /^(?:jw:|program:)[^|\x00-\x1f]{1,220}$/.test(s.id)||!LANGS.includes(s.language))return null;
 const program=s.id.startsWith("program:");if(program&&(!GROUPS.includes(s.group)||!["pt-BR","en","es","it","fr","de"].includes(s.language)))return null;
 return {id:s.id,language:s.language,group:program?s.group:"",position:number(s.position,100000),duration:number(s.duration,100000),mode:program?"video":["audio","video","mixed"].includes(s.mode)?s.mode:"mixed",paused:s.paused===true};}
function cleanState(s){if(!s||typeof s!=="object")return {};return {reader:readerState(s.reader),title:short(s.title,180),meta:short(s.meta,100),next:short(s.next,180),playing:s.playing===true,loaded:s.loaded===true,program:s.program===true,video:s.video===true,position:number(s.position,100000),duration:number(s.duration,100000),volume:number(s.volume,1),programAudio:short(s.programAudio,16),programCaption:short(s.programCaption,16),mediaSession:mediaSession(s.mediaSession),captionControl:s.captionControl===true,captionPrimary:MUSIC_SUBS.includes(s.captionPrimary)?s.captionPrimary:"off",captionSecond:MUSIC_SUBS.includes(s.captionSecond)?s.captionSecond:"off",captionSize:["small","normal","large"].includes(s.captionSize)?s.captionSize:"normal",captionLayout:["split","stack"].includes(s.captionLayout)?s.captionLayout:"split",rate:Number.isFinite(s.rate)?Math.max(.25,Math.min(2,s.rate)):1,studyMode:["once","loop"].includes(s.studyMode)?s.studyMode:"off",ref:ref(s.ref),castReceipt:/^[0-9a-f]{48}$/.test(String(s.castReceipt||""))?s.castReceipt:"",castResumed:s.castResumed===true};}
function cleanRoutine(v){
 if(!v||typeof v!=="object")return null;
 const kind=v.kind,source=v.source,langs=["pt-BR","en","es","it","fr","de"];
 if(kind==="music"&&!PLAYLISTS.includes(source)||kind==="program"&&!GROUPS.includes(source)||!["music","program"].includes(kind))return null;
 if(!Number.isInteger(v.minutes)||![0,15,30,45,60,90,120].includes(v.minutes)||!Number.isInteger(v.volume)||v.volume<0||v.volume>100)return null;
 if(kind==="program"&&(!langs.includes(v.audio)||!["off",...langs].includes(v.caption)))return null;
 return {name:short(v.name,60),kind,source,minutes:v.minutes,volume:v.volume,replace:v.replace===true,audio:kind==="program"?v.audio:"pt-BR",caption:kind==="program"?v.caption:"off"};
}
function command(c,all){if(!c||typeof c!=="object")return null;const a=c.action,v=c.value;if(all&&!COLLECTIVE.includes(a))return null;
 if(a==="reader")return readerCommand(v);
 if(a==="cast"){const r=ref(v);if(!r||! /^[0-9a-f]{48}$/.test(String(v.castId||"")))return null;return {action:"familyContinue",value:{...r,castId:v.castId,caption:["off","pt-BR","en","es","it","fr","de"].includes(v.caption)?v.caption:"",captionSecond:["off","pt-BR","en","es","it","fr","de"].includes(v.captionSecond)?v.captionSecond:"off",musicCC:v.musicCC===true,musicCaptionPrimary:["original","pt-BR","en","es","it","fr","de","ja","ko"].includes(v.musicCaptionPrimary)?v.musicCaptionPrimary:"original",musicCaptionSecond:["off","original","pt-BR","en","es","it","fr","de","ja","ko"].includes(v.musicCaptionSecond)?v.musicCaptionSecond:"off"}};}
 if(a==="mediaCaptions"||a==="studyCue"){const value=a==="mediaCaptions"?captionOptions(v):cueOptions(v);return value?{action:a,value}:null;}
 if(a==="routine"){const value=cleanRoutine(v);return value?{action:a,value}:null;}
 if(SIMPLE.includes(a))return {action:a};
 if(a==="playlist"&&PLAYLISTS.includes(v))return {action:a,value:v};
 if((a==="volume"||a==="seek")&&Number.isFinite(v)&&v>=0&&v<=1)return {action:a,value:v};
 if(a==="quality"&&["auto","240","360","480","720","1080","1440","2160"].includes(v))return {action:a,value:v};
 if(a==="programAudio"&&["pt-BR","en","es","it","fr","de"].includes(v))return {action:a,value:v};
 if(a==="programCaption"&&["off","pt-BR","en","es","it","fr","de"].includes(v))return {action:a,value:v};
 return null;}
function parse(s){try{return JSON.parse(s);}catch{return {};}}
function hex(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,"0")).join("");}
async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");}
function answer(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});}
export async function onRequestPost({request,env}){
 if(!env.REMOTE_DB)return answer({error:"Banco D1 não configurado."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return answer({error:"Origem não autorizada."},403);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))return answer({error:"JSON necessário."},415);
 let b;try{const raw=await request.text();if(raw.length>8000)return answer({error:"Pedido muito grande."},413);b=JSON.parse(raw);}catch{return answer({error:"JSON inválido."},400);}
 if(!b||typeof b!=="object"||! /^[0-9a-f]{48}$/.test(String(b.key||"")))return answer({error:"Biblioteca inválida."},401);
 const now=Date.now(),db=env.REMOTE_DB,q=(sql,...args)=>db.prepare(sql).bind(...args),h=await hash(b.key),a=b.action;
 try{
 if(!await q("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?",h).first())return answer({error:"Biblioteca não encontrada."},404);
 if(a==="list"){
 const {results}=await q("SELECT device_hash,name,kind,allowed,state,seen,command_id,command_at FROM family_devices WHERE family_hash=? AND seen>? ORDER BY seen DESC LIMIT 30",h,now-STALE).all();
 return answer({devices:results.map(r=>({id:r.device_hash,name:r.name,kind:r.kind,allowed:r.allowed===1,online:r.seen>now-ONLINE,seen:r.seen,state:r.seen>now-ONLINE&&r.allowed===1?parse(r.state):{},pending:!!r.command_id&&r.command_at>now-CMD_TTL})),serverTime:now});
 }
 if(a==="poll"||a==="disable"||a==="forget"){
 if(!/^[0-9a-f]{48}$/.test(String(b.device||"")))return answer({error:"Credencial do aparelho inválida."},401);
 const id=await hash(b.device);
 if(a==="forget"){await q("DELETE FROM family_devices WHERE family_hash=? AND device_hash=?",h,id).run();return answer({forgotten:true});}
 if(a==="disable"){await q("UPDATE family_devices SET allowed=0,state='{}',command=NULL,command_id=NULL,command_at=NULL,seen=? WHERE family_hash=? AND device_hash=?",now,h,id).run();return answer({disabled:true});}
 const name=short(b.name,45).trim(),kind=KINDS.includes(b.kind)?b.kind:"other",allow=b.allowed===true;if(!name)return answer({error:"Nome obrigatório."},400);
 const existing=await q("SELECT device_hash FROM family_devices WHERE family_hash=? AND device_hash=?",h,id).first();
 if(!existing){await q("DELETE FROM family_devices WHERE family_hash=? AND seen<?",h,now-STALE).run();const row=await q("SELECT COUNT(*) AS n FROM family_devices WHERE family_hash=?",h).first();if(row.n>=30)return answer({error:"Limite de aparelhos atingido."},409);}
 await q("INSERT INTO family_devices (family_hash,device_hash,name,kind,allowed,state,seen) VALUES (?,?,?,?,?,?,?) ON CONFLICT(family_hash,device_hash) DO UPDATE SET name=excluded.name,kind=excluded.kind,allowed=excluded.allowed,state=excluded.state,seen=excluded.seen,command=CASE WHEN excluded.allowed=0 THEN NULL ELSE family_devices.command END,command_id=CASE WHEN excluded.allowed=0 THEN NULL ELSE family_devices.command_id END,command_at=CASE WHEN excluded.allowed=0 THEN NULL ELSE family_devices.command_at END",h,id,name,kind,allow?1:0,JSON.stringify(allow?cleanState(b.state):{}),now).run();
 let cmd=null;if(allow){const row=await q("SELECT command,command_id,command_at FROM family_devices WHERE family_hash=? AND device_hash=? AND allowed=1",h,id).first();if(row?.command_id){const result=await q("UPDATE family_devices SET command=NULL,command_id=NULL,command_at=NULL WHERE family_hash=? AND device_hash=? AND command_id=? AND allowed=1",h,id,row.command_id).run();if(result.meta?.changes===1&&row.command_at>now-CMD_TTL)cmd=parse(row.command);}}
 return answer({id,command:cmd});
 }
 if(a==="command"||a==="transfer"){
 const all=b.target==="all";if(!all&&!/^[0-9a-f]{64}$/.test(String(b.target||"")))return answer({error:"Destino inválido."},400);
 let c;
 if(a==="transfer"){if(all||b.source===b.target||! /^[0-9a-f]{64}$/.test(String(b.source||"")))return answer({error:"Escolha dois aparelhos diferentes."},400);
 const source=await q("SELECT state FROM family_devices WHERE family_hash=? AND device_hash=? AND allowed=1 AND seen>?",h,b.source,now-ONLINE).first();const r=source&&ref(parse(source.state).ref);if(!r)return answer({error:"A mídia não pode ser transferida. Use conteúdo oficial em um aparelho online."},409);c={action:"familyContinue",value:r};}
 else c=command(b.command,all);
 if(!c)return answer({error:"Comando inválido para o destino."},400);
 const data=JSON.stringify(c),cid=hex(12);
 const targetClause=all?"":" AND device_hash=?",args=[data,cid,now,h,now-ONLINE,now-CMD_TTL].concat(all?[]:[b.target]);
 const result=await q("UPDATE family_devices SET command=?,command_id=?,command_at=? WHERE family_hash=? AND allowed=1 AND seen>? AND (command IS NULL OR command_at<?)"+targetClause,...args).run();
 const count=result.meta?.changes||0;if(!count)return answer({error:"Nenhum aparelho disponível ou o comando anterior ainda está pendente."},409);
 return answer({queued:count});
 }
 return answer({error:"Ação inválida."},400);
 }catch(e){console.error("Family devices D1:",String(e?.message||e));return answer({error:"Central indisponível. Confira a tabela family_devices no D1."},503);}
}
