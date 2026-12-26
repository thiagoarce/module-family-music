// Private capability-based family library. No media files, no account identifiers.
const MAX_BODY=500000;
const LANGS=["pt-BR","en","es","it","fr","ja","ko","de","bzs","und"];
const CATS=["clips","children","vocals","instrumental","soundtrack","conventions","international","other"];
const GROUPS=["morning","broadcast","movies","experiences"];
function official(u){try{const p=new URL(u);return p.protocol==="https:"&&(p.hostname==="jw-cdn.org"||p.hostname.endsWith(".jw-cdn.org"))&&p.href.length<=1200?p.href:"";}catch{return "";}}
function short(x,n=200){return typeof x==="string"?x.slice(0,n):"";}
function ident(x){return typeof x==="string"&&/^(?:jw:|program:)[^|\x00-\x1f]{1,220}\|(?:pt-BR|en|es|it|fr|ja|ko|de|bzs|und)$/.test(x);}
function num(x,max=100000){return Number.isFinite(x)?Math.max(0,Math.min(max,x)):0;}
// Whitelist only calendar keys, completion flags and numeric reader positions.
function cleanStudy(input){
 const rows=new Map(),limit=Date.now()+300000;
 for(const item of (Array.isArray(input)?input:[]).slice(0,500)){
  const {key,value,updated}=item||{};
  if(typeof key!=="string"||!Number.isSafeInteger(updated)||updated<1||updated>limit||!Number.isInteger(value))continue;
  const day=/^day:20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(key);
  const m=/^(week|point):20\d\d-W(0[1-9]|[1-4]\d|5[0-3]):(midweek|watchtower|congregation)$/.exec(key);
  if(!day&&!m)continue;
  const position=m?.[1]==="point",max=position?({midweek:15,watchtower:99,congregation:200})[m[3]]:1;
  if(value<(position?1:0)||value>max)continue;
  const previous=rows.get(key);
  if(!previous||previous.updated<updated||previous.updated===updated&&previous.value<value)rows.set(key,{key,value,updated});
 }
 return [...rows.values()];
}
function visibleState(raw,shared){
 const state=JSON.parse(raw);
 if(!shared)delete state.study;
 return state;
}
function cleanState(s){
 if(!s||typeof s!=="object")return null;
 const favorites=[...new Set((Array.isArray(s.favorites)?s.favorites:[]).filter(ident))].slice(0,2000).sort();
 const playlists=[];
 for(const p of (Array.isArray(s.playlists)?s.playlists:[]).slice(0,100)){if(!p||typeof p.name!=="string"||!p.name.trim()||!p.config)continue;const c=p.config,mode=["mixed","audio","video"].includes(c.mode)?c.mode:"mixed",order=["fresh","shuffle","language","title","recent"].includes(c.order)?c.order:"shuffle",descriptionFilter=["include","exclude","only"].includes(c.descriptionFilter)?c.descriptionFilter:"exclude";
 playlists.push({name:short(p.name.trim(),80),config:{descriptionFilter,mode,order,repeat:c.repeat===true,languages:Array.isArray(c.languages)?[...new Set(c.languages.filter(l=>LANGS.includes(l)))]:null,categories:Array.isArray(c.categories)?[...new Set(c.categories.filter(l=>CATS.includes(l)))]:null}});}
 const history=[];
 for(const r of (Array.isArray(s.history)?s.history:[]).slice(0,300)){const t=r?.track;if(!t||t.category!=="programs"||!GROUPS.includes(t.group)||!ident(t.id+"|"+t.language)||!t.id.startsWith("program:")||!official(t.videoUrl))continue;
 const track={id:t.id,title:short(t.title),originalTitle:short(t.originalTitle),category:"programs",group:t.group,language:t.language,videoUrl:official(t.videoUrl),imageUrl:official(t.imageUrl),duration:num(t.duration),videoHeight:num(t.videoHeight,2160),subtitleUrl:official(t.subtitleUrl),subtitleLanguage:LANGS.includes(t.subtitleLanguage)?t.subtitleLanguage:"",date:short(t.date,10)};
 history.push({track,position:r.watched?0:num(r.position),duration:num(r.duration),watched:r.watched===true,updated:num(r.updated,Date.now()+86400000)});}
 return {favorites,playlists,history};
}
function response(data,status=200){return Response.json(data,{status,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});}
function randomKey(){return Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");}
async function hash(s){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");}
export async function onRequestPost({request,env}){
 if(!env.REMOTE_DB)return response({error:"Banco D1 não configurado."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return response({error:"Origem não autorizada."},403);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))return response({error:"JSON necessário."},415);
 let b;try{const raw=await request.text();if(raw.length>MAX_BODY)return response({error:"Biblioteca excede o limite de sincronização."},413);b=JSON.parse(raw);}catch{return response({error:"JSON inválido."},400);}
 if(!b||typeof b!=="object")return response({error:"Pedido inválido."},400);
 const shared=b.shareStudy===true,db=env.REMOTE_DB,now=Date.now(),q=(sql,...args)=>db.prepare(sql).bind(...args);
 try{
 if(b.action==="create"){const state=cleanState(b.state);if(!state)return response({error:"Biblioteca inválida."},400);const key=randomKey();await q("INSERT INTO family_profiles (key_hash,revision,state,updated) VALUES (?,1,?,?)",await hash(key),JSON.stringify(state),now).run();return response({key,revision:1,state,updated:now});}
 const key=String(b.key||"");if(!/^[0-9a-f]{48}$/.test(key))return response({error:"Chave inválida."},401);const h=await hash(key);
 if(b.action==="read"){const row=await q("SELECT revision,state,updated FROM family_profiles WHERE key_hash=?",h).first();return row?response({revision:row.revision,state:visibleState(row.state,shared),updated:row.updated}):response({error:"Biblioteca não encontrada."},404);}
 if(b.action==="write"){const state=cleanState(b.state);if(!state||!Number.isSafeInteger(b.revision)||b.revision<1)return response({error:"Biblioteca ou revisão inválida."},400);
 // Preserve separately consented study data when an older or opted-out device updates media.
 if(shared&&!Array.isArray(b.state.study))return response({error:"Progresso inválido."},400);
 if(shared)state.study=cleanStudy(b.state.study);
 const next=shared?"?":"json_set(?, '$.study', json(COALESCE(json_extract(state, '$.study'), '[]')))";
 const row=await q("UPDATE family_profiles SET state="+next+",revision=revision+1,updated=? WHERE key_hash=? AND revision=? RETURNING revision",JSON.stringify(state),now,h,b.revision).first();
 if(row)return response({revision:row.revision,state,updated:now});
 const current=await q("SELECT revision,state,updated FROM family_profiles WHERE key_hash=?",h).first();
 return current?response({revision:current.revision,state:visibleState(current.state,shared),updated:current.updated},409):response({error:"Biblioteca não encontrada."},404);}
 if(b.action==="delete"){await q("DELETE FROM family_profiles WHERE key_hash=?",h).run();try{await q("DELETE FROM family_devices WHERE family_hash=?",h).run();}catch{}return response({deleted:true});}
 return response({error:"Ação inválida."},400);
 }catch(e){console.error("Family sync D1:",String(e?.message||e));return response({error:"Sincronização indisponível. Confira se a tabela family_profiles foi criada no D1."},503);}
}
