// Private lookup, requires applicable permission for automated source access.
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"}});
const MAX=2000000;
// WOL uses verse spans with IDs v{book}-{chapter}-{verse}-{instance}.
// Match the exact reference, not merely a numeric prefix.
function verseId(id,book,chapter,verse){const m=/^v(\d+)-(\d+)-(\d+)(?:-(\d+))?$/.exec(id||"");return !!m&&+m[1]===book&&+m[2]===chapter&&+m[3]===verse;}
function cleanParts(parts,chapter,verse){return parts.map((part,i)=>{let t=part.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();if(i===0){const num=verse===1?chapter:verse;t=t.replace(new RegExp("^"+num+"(?:\\s+|(?=[\\u201c\\u2018]))"),"");}return t;}).filter(Boolean).join(" ").replace(/\s+/g," ").trim();}
async function extract(response,book,chapter,first,last){
 const rewriter=new HTMLRewriter(),verses=new Map();
 for(let n=first;n<=last;n++){const prefix="v"+book+"-"+chapter+"-"+n,legacy="v"+String(book).padStart(2,"0")+String(chapter).padStart(3,"0")+String(n).padStart(3,"0"),parts=[],ids=new Set();let current=null,ambiguous=false,size=0,format="";
 rewriter.on('span.v[id^="'+prefix+'-"],span.v[id="'+prefix+'"],span.v[id="'+legacy+'"]',{element(e){const id=e.getAttribute("id"),type=verseId(id,book,chapter,n)?"hyphen":id===legacy?"legacy":"";if(!type||current!==null||ids.has(id)||format&&format!==type){ambiguous=true;return;}format=type;ids.add(id);const part={text:""};parts.push(part);current=part;e.onEndTag(()=>{if(current===part)current=null;});},text(t){if(current!==null){size+=t.text.length;if(size>5000)throw Error("Versículo acima do limite.");current.text+=t.text;}}});verses.set(n,()=>({parts,ambiguous,format}));}
 const reader=rewriter.transform(response).body.getReader();let bytes=0;try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX)throw Error("Limite de resposta.");}}finally{await reader.cancel().catch(()=>{});}
 const rows=[],missing=[];let formats=new Set();for(const [n,get] of verses){const v=get(),text=cleanParts(v.parts.map(x=>x.text),chapter,n);if(v.ambiguous||!v.parts.length||!text||text.length>3500||!/\p{L}/u.test(text)){missing.push(n);continue;}formats.add(v.format);rows.push({number:n,text});}
 return {rows,missing,format:[...formats].join(",")||"none"};
}
export async function onRequestPost({request,env}){
 if(env.STUDY_CLOUD_AUTHORIZED!=="true")return reply({error:"Leitura integrada indisponível."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem inválida."},403);
 const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token||!env.REMOTE_DB)return reply({error:"Conecte a biblioteca familiar."},401);
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca não encontrada."},403);}catch{return reply({error:"Autenticação indisponível."},503);}
 const q=new URL(request.url).searchParams,[book,chapter,first,last]=["book","chapter","first","last"].map(k=>Number(q.get(k)));if(![book,chapter,first,last].every(Number.isInteger)||book<1||book>66||chapter<1||chapter>150||first<1||last<first||last>176||last-first>9)return reply({error:"Referência inválida."},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000),attempts=[];
 try{for(const edition of ["nwtsty","nwt"]){try{const r=await fetch("https://wol.jw.org/pt/wol/b/r5/lp-t/"+edition+"/"+book+"/"+chapter,{redirect:"manual",signal:ctrl.signal,headers:{Accept:"text/html"}});
 if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>MAX){if(r.body)await r.body.cancel();attempts.push({edition,status:r.status,stage:"source"});continue;}
 const result=await extract(r,book,chapter,first,last);attempts.push({edition,status:r.status,stage:"parse",found:result.rows.length,missing:result.missing,format:result.format});if(!result.missing.length)return reply({book,chapter,first,last,verses:result.rows,edition,parserVersion:2});}
 catch(e){attempts.push({edition,stage:ctrl.signal.aborted?"timeout":"parse-error"});if(ctrl.signal.aborted)break;}}
 return reply({error:"Não foi possível identificar todos os versículos oficiais. Tente novamente.",code:"VERSE_LOOKUP",parserVersion:2,attempts},422);
 }finally{clearTimeout(timer);}
}
