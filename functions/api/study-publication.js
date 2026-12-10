// Official public download metadata only. No proxy or publication storage.
export async function onRequestGet({request}){return await lookup(request,null);}
async function lookup(request,privateDay){
 const q=new URL(request.url).searchParams,year=Number(q.get("year")),month=Number(q.get("month")),now=new Date().getUTCFullYear();
 const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":!privateDay&&q.get("diagnostic")!=="1"&&status===200?"public, max-age=3600":"no-store","X-Content-Type-Options":"nosniff"}});
 if(!Number.isInteger(year)||year<now-2||year>now+1||!Number.isInteger(month)||month<1||month>12)return reply({error:"Ano ou mês inválido."},400);
 const pub="es"+String(year).slice(-2),filename=pub+"_T_"+String(month).padStart(2,"0")+".rtf";
 try{
 const url="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=PDF,EPUB,JWPUB,RTF,TXT,BRL,BES,DAISY,UPDATEPKG&langwritten=T&output=html&pub="+pub+"&txtCMSLang=T";
 const r=await fetch(url,{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});
 if(!r.ok)return reply({error:"Catálogo oficial: HTTP "+r.status},502);
 const d=await r.json(),rows=d.files?.T?.RTF;
 for(const f of Array.isArray(rows)?rows:[]){try{const u=new URL(f.file?.url);if(Number(f.track)===month&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&u.pathname.split("/").pop().toLowerCase()===filename.toLowerCase()){if(privateDay!==null)return await probeRtf(u,filename,year,month,privateDay);if(q.get("diagnostic")==="1")return await probeRtf(u,filename,year,month);return reply({year,month,format:"RTF",url:u.href,filename});}}catch{}}
 return reply({error:"O catálogo oficial não oferece RTF para este mês."},404);
 }catch{return reply({error:"Não foi possível consultar o catálogo oficial."},502);}
}
// Bounded personal-reader processing; no publication persisted. Public GET returns metadata/diagnostics only.
const MAXTEXT=4*1024*1024;
function clean(t){return String(t||"").replace(/[\t\r\n ]+/g," ").trim();}
function dateHeading(t){var m=/^(?:(?:segunda|terça|quarta|quinta|sexta)(?:[-‐‑– ]feira)?|sábado|domingo)?\s*,?\s*(\d{1,2})\s+de\s+(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+\d{4})?\.?$/i.exec(clean(t));if(!m)return "";var months=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"],d=Number(m[1]),mo=months.indexOf(m[2].toLowerCase())+1;if(d<1||d>31)return "";return ("0"+mo).slice(-2)+"-"+("0"+d).slice(-2);}
function sectionsFor(rows,label){var sections=[],current=null;rows.forEach(function(b){var date=b.text.length<=100?dateHeading(b.text):"";if(!current||date||b.kind==="h"&&!current.date&&current.blocks.length>0){current={title:date||b.kind==="h"?b.text:label,date:date,blocks:[]};sections.push(current);}current.blocks.push(b);});return sections;}
function rtfRows(buffer){
 var bytes=new Uint8Array(buffer);if(!bytes.length||bytes.length>2*1024*1024)throw Error("RTF inválido ou acima de 2 MiB.");
 var raw="";for(var k=0;k<bytes.length;k+=8192)raw+=String.fromCharCode.apply(null,bytes.subarray(k,k+8192));
 if(!/^\s*\{\\rtf1(?:\D|$)/.test(raw))throw Error("A fonte não retornou um RTF.");
 var cp="€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ",stack=[],state={skip:false,uc:1},fallback=0,parts=[],line="",total=0;
 var destinations=/^(fonttbl|colortbl|stylesheet|info|pict|object|objdata|header[lr f]?|footer[lr f]?|generator|filetbl|listtable|listoverridetable|listtext|pntext|pn|fldinst|annotation|footnote|datastore|themedata|colorschememapping|latentstyles|rsidtbl|userprops|private|nonshppict|shppict|shp|shpinst|shprslt)$/;
 function char(n){return n>=128&&n<=159?cp.charAt(n-128):String.fromCharCode(n);}
 function emit(t){if(!state.skip){if(fallback){fallback--;return;}line+=t;total+=t.length;if(total>MAXTEXT)throw Error("RTF muito extenso.");}}
 function paragraph(){if(state.skip)return;var t=clean(line.replace(/\u00a0/g," "));if(t)parts.push({kind:dateHeading(t)?"h":"p",text:t});line="";fallback=0;}
 for(var i=0;i<raw.length;){var c=raw.charAt(i++);if(c==="{"){if(stack.length>100)throw Error("RTF muito aninhado.");stack.push(state);state={skip:state.skip,uc:state.uc};continue;}
 if(c==="}"){if(!stack.length)throw Error("RTF malformado.");state=stack.pop();continue;}if(c==="\r"||c==="\n")continue;if(c!=="\\"){emit(char(c.charCodeAt(0)));continue;}
 c=raw.charAt(i++);if(c==="*"){state.skip=true;continue;}if(c==="'"){var hex=raw.slice(i,i+2);if(!/^[0-9a-f]{2}$/i.test(hex))throw Error("Escape RTF inválido.");i+=2;emit(char(parseInt(hex,16)));continue;}
 if(c==="{"||c==="}"||c==="\\"){emit(c);continue;}if(c==="~"){emit(" ");continue;}if(c==="_"){emit("-");continue;}if(c==="-")continue;
 if(!/[a-z]/i.test(c))continue;var start=i-1;while(i<raw.length&&/[a-z]/i.test(raw.charAt(i)))i++;var word=raw.slice(start,i),ns=i;if(raw.charAt(i)==="-")i++;while(i<raw.length&&/\d/.test(raw.charAt(i)))i++;var n=i>ns?Number(raw.slice(ns,i)):NaN;if(raw.charAt(i)===" ")i++;
 if(word==="bin"){if(!Number.isInteger(n)||n<0||i+n>raw.length)throw Error("Binário RTF inválido.");i+=n;continue;}if(destinations.test(word)){state.skip=true;continue;}if(state.skip)continue;
 if(word==="uc"){state.uc=Math.max(0,Math.min(10,n||0));continue;}if(word==="u"&&Number.isFinite(n)){fallback=0;emit(String.fromCharCode(n&65535));fallback=state.uc;continue;}
 if(word==="par"||word==="line"||word==="page"||word==="sect"||word==="row"){paragraph();continue;}if(word==="tab"||word==="cell"){emit(" ");continue;}
 var special={emdash:"—",endash:"–",bullet:"•",lquote:"‘",rquote:"’",ldblquote:"“",rdblquote:"”",enspace:" ",emspace:" "};if(Object.prototype.hasOwnProperty.call(special,word))emit(special[word]);
 }if(stack.length)throw Error("RTF incompleto.");paragraph();if(!parts.length)throw Error("Nenhum texto encontrado no RTF.");return parts;
}
function parseRtf(buffer,name,year,month){
 var m=/^es(\d{2})_T_(\d{2})\.rtf$/i.exec(String(name||""));year=Number(year)||(m?2000+Number(m[1]):0);month=Number(month)||(m?Number(m[2]):0);
 var names=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"],dated=year&&month>=1&&month<=12,label=dated?"Texto diário · "+names[month-1]+" de "+year:String(name||"Publicação RTF"),sections=sectionsFor(rtfRows(buffer),label);
 if(dated){var prefix=("0"+month).slice(-2)+"-";sections.forEach(function(s){if(s.date&&s.date.indexOf(prefix)!==0)s.date="";});}
 return {id:dated?"daily-rtf-"+year+"-"+month:"rtf-"+Date.now()+"-"+Math.random().toString(36).slice(2,10),title:label,year:year,month:month,name:String(name||"").slice(0,150),sections:sections,position:0,scroll:0,saved:Date.now()};
}


async function probeRtf(u,filename,year,month,privateDay){
 const output={year,month,filename,stage:"fetch",status:null,bytes:0,sections:0,dates:0,todayFound:false,cors:null};
 const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Authorization"}});
 try{
  const r=await fetch(u.href,{redirect:"manual",headers:{Origin:"https://module-family-music.pages.dev",Accept:"application/rtf, text/rtf, */*"}});
  output.status=r.status;output.cors=r.headers.get("Access-Control-Allow-Origin");output.contentType=r.headers.get("Content-Type");output.redirected=r.status>=300&&r.status<400;
  if(!r.ok){if(r.body)await r.body.cancel();return reply({...output,error:"Fonte retornou HTTP "+r.status},502);}
  if(Number(r.headers.get("Content-Length"))>2097152){if(r.body)await r.body.cancel();return reply({...output,error:"RTF acima de 2 MiB."},413);}
  if(!r.body)return reply({...output,error:"Resposta sem corpo."},502);
  const reader=r.body.getReader(),parts=[];let count=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>2097152)throw Error("RTF acima de 2 MiB.");parts.push(value);}}catch(e){await reader.cancel();throw e;}
  output.bytes=count;output.stage="parse";
  const bytes=new Uint8Array(count);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
  const book=parseRtf(bytes.buffer,filename,year,month),dates=book.sections.filter(s=>s.date).map(s=>s.date),unique=new Set(dates);
  const now=new Date(Date.now()-3*3600000),today=("0"+(now.getUTCMonth()+1)).slice(-2)+"-"+("0"+now.getUTCDate()).slice(-2);
  output.sections=book.sections.length;output.dates=unique.size;output.todayFound=year===now.getUTCFullYear()&&month===now.getUTCMonth()+1&&dates.filter(d=>d===today).length===1;output.stage="complete";
  const days=new Date(Date.UTC(year,month,0)).getUTCDate(),prefix=("0"+month).slice(-2)+"-";
  output.missingDays=[];output.duplicateDays=[];for(let day=1;day<=days;day++){const k=prefix+("0"+day).slice(-2),n=dates.filter(d=>d===k).length;if(!n)output.missingDays.push(day);else if(n>1)output.duplicateDays.push(day);}
  if(privateDay!==undefined&&privateDay!==null){
   const key=prefix+("0"+privateDay).slice(-2),matches=book.sections.filter(s=>s.date===key);
   if(matches.length!==1||matches[0].blocks.length<2)return reply({error:"A data não foi identificada com segurança. Use a publicação oficial."},422);
   const section=matches[0];if(section.blocks.length>100||section.blocks.reduce((n,b)=>n+b.text.length,0)>20000)return reply({error:"Seção fora dos limites do leitor."},422);
   return reply({id:"cloud-daily-"+year+"-"+month+"-"+privateDay,title:"Texto diário",year,month,day:privateDay,sections:[section],source:"https://wol.jw.org/pt/wol/h/r5/lp-t",privateReading:true});
  }
  return reply(output);
 }catch(e){return reply(privateDay?{error:"Não foi possível processar a leitura oficial."}:{...output,error:String(e.message||"Falha na consulta").slice(0,200)},502);}
}

// Disabled unless the project owner explicitly configures an authorized family fingerprint.
export async function onRequestPost({request,env}){
 const reply=(data,status)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Authorization"}});
 const configured=String(env.STUDY_PRIVATE_FAMILY_SHA256||"").trim().toLowerCase();
 if(!/^[0-9a-f]{64}$/.test(configured))return reply({error:"Leitura privada no servidor ainda não habilitada.",code:"PRIVATE_DISABLED"},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return reply({error:"Origem não autorizada."},403);
 const m=/^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("Authorization")||"");if(!m)return reply({error:"Conecte sua biblioteca familiar."},401);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(m[1]))),b=>b.toString(16).padStart(2,"0")).join("");let diff=0;for(let i=0;i<64;i++)diff|=hash.charCodeAt(i)^configured.charCodeAt(i);if(diff)return reply({error:"Biblioteca não autorizada para leitura privada."},403);
 if(!env.REMOTE_DB)return reply({error:"Biblioteca familiar indisponível."},503);
 try{if(!await env.REMOTE_DB.prepare("SELECT 1 AS ok FROM family_profiles WHERE key_hash=?").bind(hash).first())return reply({error:"Biblioteca familiar não encontrada."},403);}catch{return reply({error:"Não foi possível validar a biblioteca familiar."},503);}
 // Only the current local day in Brazil, not a bulk publication endpoint.
 const q=new URL(request.url).searchParams,year=Number(q.get("year")),month=Number(q.get("month")),day=Number(q.get("day")),now=new Date(Date.now()-3*3600000);
 if(year!==now.getUTCFullYear()||month!==now.getUTCMonth()+1||day!==now.getUTCDate())return reply({error:"A leitura privada está limitada ao texto de hoje (horário de Brasília)."},400);
 return await lookup(request,day);
}
