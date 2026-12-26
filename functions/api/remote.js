import {readerCommand,readerState} from "../_shared/reader-control.js";
// Family Media: short-lived private remote sessions. Only metadata, never media URLs.
const ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TTL=4*60*60*1000, PAIR_TTL=10*60*1000;
const PLAYLISTS=new Set(["all","clips","signclips","conventions","signconventions","children","audio","multi","sleep","hymns","favorites","recent","video","international","soundtrack"]);
const SIMPLE=new Set(["play","pause","next","previous","stop","fullscreen","exitFullscreen","back10","forward10","captions","favorite"]);
function randomHex(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,"0")).join("");}
function pairCode(){return Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>ALPHABET[x&31]).join("");}
async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");}
function answer(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});}
function cleanCommand(c){if(!c||typeof c!=="object")return null;const action=String(c.action||"");if(action==="reader")return readerCommand(c.value);if(SIMPLE.has(action))return {action};
 if(action==="playlist"&&PLAYLISTS.has(c.value))return {action,value:c.value};
 if(action==="seek"&&Number.isFinite(c.value)&&c.value>=0&&c.value<=1)return {action,value:c.value};
 if(action==="volume"&&Number.isFinite(c.value)&&c.value>=0&&c.value<=1)return {action,value:c.value};
 if(action==="quality"&&["auto","240","360","480","720","1080","1440","2160"].includes(String(c.value)))return {action,value:String(c.value)};
 if(action==="programAudio"&&["pt-BR","en","es","it","fr","de"].includes(c.value))return {action,value:c.value};
 if(action==="programCaption"&&["off","pt-BR","en","es","it","fr","de"].includes(c.value))return {action,value:c.value};
 if(action==="queuePage"&&Number.isInteger(c.value)&&c.value>=0&&c.value<=10000)return {action,value:c.value};
 if(["queuePlay","queueNext","queueRemove","queueUp","queueDown"].includes(action)&&c.value&&Number.isSafeInteger(c.value.rev)&&c.value.rev>=0&&Number.isInteger(c.value.index)&&c.value.index>=0&&c.value.index<10000)return {action,value:{rev:c.value.rev,index:c.value.index}};
 if(action==="search"&&c.value&&typeof c.value.query==="string"&&c.value.query.trim().length>=2&&c.value.query.length<=100&&["all","pt-BR","en","es","it","fr","ja","ko","de","bzs"].includes(c.value.lang))return {action,value:{query:c.value.query.trim(),lang:c.value.lang}};
 if(["searchPlay","searchNext","searchAdd"].includes(action)&&c.value&&Number.isSafeInteger(c.value.rev)&&c.value.rev>=0&&Number.isInteger(c.value.index)&&c.value.index>=0&&c.value.index<12)return {action,value:{rev:c.value.rev,index:c.value.index}};
 return null;}
function cleanState(s){if(!s||typeof s!=="object")return null;const str=x=>typeof x==="string"?x.slice(0,220):"";const num=x=>Number.isFinite(x)?Math.max(0,Math.min(100000,x)):0;
 const short=x=>typeof x==="string"?x.slice(0,120):"", integer=x=>Number.isSafeInteger(x)&&x>=0?x:0;
 const rows=(a,max)=>Array.isArray(a)?a.slice(0,max).filter(r=>r&&Number.isInteger(r.index)&&r.index>=0&&r.index<10000).map(r=>({index:r.index,title:short(r.title),meta:short(r.meta).slice(0,55),compatible:r.compatible===true})):[]; 
 return {reader:readerState(s.reader),programAudio:short(s.programAudio).slice(0,16),programCaption:short(s.programCaption).slice(0,16),programCaptionStatus:short(s.programCaptionStatus).slice(0,24),queueRev:integer(s.queueRev),queueTotal:integer(s.queueTotal),queueStart:integer(s.queueStart),queueCurrent:Number.isInteger(s.queueCurrent)?Math.max(-1,Math.min(10000,s.queueCurrent)):-1,queue:rows(s.queue,20),searchRev:integer(s.searchRev),searchQuery:short(s.searchQuery),searchStatus:short(s.searchStatus),searchResults:rows(s.searchResults,12),queueNotice:short(s.queueNotice),title:str(s.title),next:str(s.next),meta:str(s.meta),status:str(s.status),position:num(s.position),duration:num(s.duration),playing:s.playing===true,loaded:s.loaded===true,program:s.program===true,video:s.video===true,fullscreen:s.fullscreen===true,captions:s.captions===true,volume:Math.min(1,num(s.volume))};}
function parseState(s){try{return JSON.parse(s);}catch{return {};}}
export async function onRequestPost({request,env}){
 if(!env.REMOTE_DB)return answer({error:"Controle remoto ainda não configurado. Adicione o binding D1 REMOTE_DB no Cloudflare."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return answer({error:"Origem não autorizada."},403);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))return answer({error:"JSON necessário."},415);
 let body;try{const raw=await request.text();if(raw.length>12000)return answer({error:"Requisição muito grande."},413);body=JSON.parse(raw);}catch{return answer({error:"JSON inválido."},400);}
 if(!body||typeof body!=="object")return answer({error:"Requisição inválida."},400);
 const db=env.REMOTE_DB,now=Date.now(),q=(sql,...args)=>db.prepare(sql).bind(...args),a=body.action;
 try{
 if(a==="create"){
  const code=pairCode(),token=randomHex(24),id=randomHex(16),initial=cleanState(body.state)||{};
  await db.batch([q("DELETE FROM remote_sessions WHERE expires < ?",now),q("INSERT INTO remote_sessions (id,pair_hash,tv_hash,pair_until,expires,created,state,state_at) VALUES (?,?,?,?,?,?,?,?)",id,await hash(code),await hash(token),now+PAIR_TTL,now+TTL,now,JSON.stringify(initial),now)]);
  return answer({code,token,expires:now+TTL,pairUntil:now+PAIR_TTL});
 }
 if(a==="join"){
  const code=String(body.code||"").toUpperCase().replace(/[\s-]/g,"");
  if(!/^[A-HJ-NP-Z2-9]{12}$/.test(code))return answer({error:"Confira o código de 12 caracteres."},400);
  const token=randomHex(24);
  const row=await q("UPDATE remote_sessions SET remote_hash=? WHERE pair_hash=? AND remote_hash IS NULL AND pair_until>? AND expires>? RETURNING expires,state,state_at",await hash(token),await hash(code),now,now).first();
  if(!row)return answer({error:"Código inválido, expirado ou já utilizado. Gere outro na TV."},404);
  return answer({token,expires:row.expires,state:parseState(row.state),stateAt:row.state_at});
 }
 const token=String(body.token||"");if(!/^[0-9a-f]{48}$/.test(token))return answer({error:"Sessão inválida."},401);
 const h=await hash(token);
 if(a==="tvPoll"){
  let row=await q("SELECT id,remote_hash,state_at,command,command_id,command_at,expires FROM remote_sessions WHERE tv_hash=? AND expires>?",h,now).first();
  if(!row)return answer({error:"Sessão encerrada ou expirada."},401);
  let stateSaved=false;
  if(body.state&&now-row.state_at>=750){const state=cleanState(body.state);if(state){await q("UPDATE remote_sessions SET state=?,state_at=? WHERE id=? AND expires>?",JSON.stringify(state),now,row.id,now).run();stateSaved=true;}}
  let command=null;
  if(row.command&&row.command_id){
   const result=await q("UPDATE remote_sessions SET command=NULL,command_id=NULL,command_at=NULL WHERE id=? AND command_id=? AND expires>?",row.id,row.command_id,now).run();
   if(result.meta?.changes===1&&now-row.command_at<20000){try{command=JSON.parse(row.command);}catch{}}
  }
  return answer({stateSaved,connected:!!row.remote_hash,command,expires:row.expires});
 }
 if(a==="remotePoll"){
  const row=await q("SELECT state,state_at,expires FROM remote_sessions WHERE remote_hash=? AND expires>?",h,now).first();
  if(!row)return answer({error:"Sessão encerrada ou expirada."},401);
  return answer({state:parseState(row.state),stateAt:row.state_at,expires:row.expires});
 }
 if(a==="command"){
  const command=cleanCommand(body.command);if(!command)return answer({error:"Comando inválido."},400);
  const row=await q("UPDATE remote_sessions SET command=?,command_id=?,command_at=? WHERE remote_hash=? AND expires>? AND (command IS NULL OR command_at<?) RETURNING id",JSON.stringify(command),randomHex(12),now,h,now,now-20000).first();
  if(!row){const exists=await q("SELECT id FROM remote_sessions WHERE remote_hash=? AND expires>?",h,now).first();return answer({error:exists?"Aguarde a TV receber o comando anterior.":"Sessão encerrada ou expirada."},exists?409:401);}
  return answer({queued:true});
 }
 if(a==="close"){await q("DELETE FROM remote_sessions WHERE tv_hash=? OR remote_hash=?",h,h).run();return answer({closed:true});}
 return answer({error:"Ação inválida."},400);
 }catch(e){console.error("Family Media remote DB:",String(e?.message||e));return answer({error:"Controle remoto indisponível. Verifique o banco D1 e a tabela remote_sessions."},503);}
}
