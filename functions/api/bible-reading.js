// Private lookup, requires applicable permission for automated source access.
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"}});
export async function onRequestPost({request,env}){
 if(env.STUDY_CLOUD_AUTHORIZED!=="true")return reply({error:"Leitura integrada indisponível."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem inválida."},403);
 const token=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!token||!env.REMOTE_DB)return reply({error:"Conecte a biblioteca familiar."},401);
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token[1]))),b=>b.toString(16).padStart(2,"0")).join("");if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca não encontrada."},403);}catch{return reply({error:"Autenticação indisponível."},503);}
 const q=new URL(request.url).searchParams,[book,chapter,first,last]=["book","chapter","first","last"].map(k=>Number(q.get(k)));if(![book,chapter,first,last].every(Number.isInteger)||book<1||book>66||chapter<1||chapter>150||first<1||last<first||last>176||last-first>9)return reply({error:"Referência inválida."},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
 try{const r=await fetch("https://wol.jw.org/pt/wol/b/r5/lp-t/nwt/"+book+"/"+chapter,{redirect:"manual",signal:ctrl.signal});if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>1500000){if(r.body)await r.body.cancel();throw Error("Fonte indisponível.");}
 const verses=new Map(),rewriter=new HTMLRewriter();for(let n=first;n<=last;n++){const id="v"+String(book)+String(chapter).padStart(3,"0")+String(n).padStart(3,"0");let count=0,content="";rewriter.on('[id="'+id+'"]',{element(){count++;},text(t){content+=t.text;if(content.length>4000)throw Error("Versículo muito extenso.");}});verses.set(n,()=>({count,content}));}
 const reader=rewriter.transform(r).body.getReader();let bytes=0;try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1500000)throw Error("Limite de resposta.");}}finally{await reader.cancel().catch(()=>{});}
 const rows=[];for(const [n,get] of verses){const v=get(),text=v.content.replace(/\s+/g," ").trim();if(v.count!==1||text.length<12||text.length>3500)return reply({error:"Texto do versículo não identificado com segurança."},422);rows.push({number:n,text});}return reply({book,chapter,first,last,verses:rows});
 }catch{return reply({error:"Não foi possível carregar o texto oficial."},502);}finally{clearTimeout(timer);}
}