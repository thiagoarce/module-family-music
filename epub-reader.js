/* Local personal EPUB reader. Text-only rendering, no scripts, external resources or HTML injection. */
(function(root){
"use strict";
var MAX=20*1024*1024,EXPANDED=80*1024*1024,MAXTEXT=4*1024*1024,DB="family-media-publications",dbPromise=null;
function inspect(buffer){var v=new DataView(buffer),n=v.byteLength;if(n<22||n>MAX)throw Error("EPUB inválido ou acima de 20 MiB.");var end=-1;for(var i=n-22;i>=Math.max(0,n-65557);i--){if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===n){end=i;break;}}if(end<0)throw Error("Arquivo ZIP inválido.");var count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),pos=v.getUint32(end+16,true),limit=pos+size,total=0;if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||v.getUint16(end+8,true)!==count||!count||count>5000||limit!==end)throw Error("Formato ZIP não suportado.");for(var k=0;k<count;k++){if(pos+46>limit||v.getUint32(pos,true)!==0x02014b50)throw Error("Índice ZIP inválido.");var flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),expanded=v.getUint32(pos+24,true),compressed=v.getUint32(pos+20,true);if(flags&1||[0,8].indexOf(method)<0||expanded>MAX||compressed>MAX)throw Error("EPUB protegido ou formato não suportado.");total+=expanded;if(total>EXPANDED)throw Error("EPUB descompactado muito grande.");pos+=46+v.getUint16(pos+28,true)+v.getUint16(pos+30,true)+v.getUint16(pos+32,true);}if(pos!==limit)throw Error("Índice ZIP inválido.");}
function path(base,href){if(typeof href!=="string"||href.length>1024||/^[a-z][a-z0-9+.-]*:|^\/|\\|\0/i.test(href))throw Error("Referência EPUB inválida.");var clean=decodeURIComponent(href.split(/[?#]/)[0]);if(/^[a-z][a-z0-9+.-]*:|^\/|\\|\0/i.test(clean))throw Error("Referência EPUB inválida.");var parts=(base?base.split("/").slice(0,-1):[]).concat(clean.split("/")),out=[];parts.forEach(function(x){if(!x||x===".")return;if(x===".."){if(!out.length)throw Error("Referência fora do EPUB.");out.pop();}else out.push(x);});return out.join("/");}
function xml(raw){if(raw.length>MAXTEXT||/<!ENTITY|<!DOCTYPE[^>]*(?:SYSTEM|PUBLIC|\[)/i.test(raw))throw Error("XML externo ou grande demais.");var d=new DOMParser().parseFromString(raw,"application/xml");if(d.getElementsByTagName("parsererror").length||d.getElementsByTagNameNS("*","parsererror").length)throw Error("XML inválido.");return d;}
function tags(d,n){return Array.prototype.slice.call(d.getElementsByTagNameNS("*",n));}
function clean(t){return String(t||"").replace(/[\t\r\n ]+/g," ").trim();}
function dateHeading(t){var m=/^(?:(?:segunda|terça|quarta|quinta|sexta)(?:[-‐‑– ]feira)?|sábado|domingo)?\s*,?\s*(\d{1,2})(?:\.?[º°o])?\s+de\s+(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+\d{4})?\.?$/i.exec(clean(t).replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").trim());if(!m)return "";var months=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"],d=Number(m[1]),mo=months.indexOf(m[2].toLowerCase())+1;if(d<1||d>31)return "";return ("0"+mo).slice(-2)+"-"+("0"+d).slice(-2);}
function blocks(doc){var body=tags(doc,"body")[0],out=[];if(!body)return out;function walk(n){if(n.nodeType===3){var t=clean(n.nodeValue);if(t)out.push({kind:"p",text:t});return;}if(n.nodeType!==1)return;var k=n.localName.toLowerCase();if(/^(script|style|iframe|object|embed|svg|math|audio|video|img|link|meta|head|form|input|button)$/.test(k))return;if(/^(h[1-6]|p|li|blockquote|dt|dd|figcaption|td|th|pre)$/.test(k)){var copy=[];function collect(x){if(x.nodeType===3){copy.push(x.nodeValue);return;}if(x.nodeType!==1||/^(script|style|iframe|object|embed|svg|math|audio|video|img|form)$/i.test(x.localName))return;if(x.localName==="br")copy.push(" ");Array.prototype.forEach.call(x.childNodes,collect);}collect(n);var txt=clean(copy.join(""));if(txt)out.push({kind:/^h[1-6]$/.test(k)?"h":"p",text:txt});return;}Array.prototype.forEach.call(n.childNodes,walk);}Array.prototype.forEach.call(body.childNodes,walk);return out;}
function sectionsFor(rows,label){var sections=[],current=null;rows.forEach(function(b){var date=b.text.length<=100?dateHeading(b.text):"";if(!current||date||b.kind==="h"&&!current.date&&current.blocks.length>0){current={title:date||b.kind==="h"?b.text:label,date:date,blocks:[]};sections.push(current);}current.blocks.push(b);});return sections;}
async function parse(buffer,name,year,meeting){inspect(buffer);if(!root.JSZip)throw Error("Leitor ZIP indisponível.");var zip=await root.JSZip.loadAsync(buffer);async function read(p){var f=zip.file(p);if(!f||f.dir)throw Error("Arquivo interno EPUB ausente: "+p);return new Promise(function(resolve,reject){var chunks=[],size=0,stream=f.internalStream("string"),failed=false;stream.on("data",function(chunk){if(failed)return;size+=chunk.length;if(size>MAXTEXT){failed=true;stream.pause();reject(Error("Capítulo muito grande."));return;}chunks.push(chunk);}).on("error",function(e){if(!failed){failed=true;reject(e);}}).on("end",function(){if(!failed)resolve(chunks.join(""));}).resume();});}
 if((await read("mimetype")).trim()!=="application/epub+zip")throw Error("O arquivo não é um EPUB.");if(zip.file("META-INF/encryption.xml"))throw Error("EPUB com proteção não suportada.");var container=xml(await read("META-INF/container.xml")),rf=tags(container,"rootfile")[0];if(!rf)throw Error("Pacote EPUB ausente.");var opf=path("",rf.getAttribute("full-path")),packageDoc=xml(await read(opf)),title=clean((tags(packageDoc,"title")[0]||{}).textContent)||String(name||"Publicação"),manifest=Object.create(null),sections=[],chars=0;
 tags(packageDoc,"item").forEach(function(el){var id=el.getAttribute("id"),href=el.getAttribute("href"),type=el.getAttribute("media-type");if(id&&href&&type==="application/xhtml+xml")manifest[id]=path(opf,href);});
 var spine=tags(packageDoc,"itemref");if(!spine.length||spine.length>1500)throw Error("Ordem de leitura não suportada.");for(var i=0;i<spine.length;i++){if(spine[i].getAttribute("linear")==="no")continue;var p=manifest[spine[i].getAttribute("idref")];if(!p)continue;var rows=blocks(xml(await read(p)));rows.forEach(function(b){chars+=b.text.length;});if(chars>MAXTEXT)throw Error("Publicação muito extensa para este leitor.");if((meeting||/^(th|wcg)_T\.epub$/i.test(name))&&rows.length){var heading=rows.filter(function(b){return b.kind==="h";})[0];var sourceId=/^(?:doc|article|document|b)?[_-]?(\d{7,10})\.(?:xhtml|html)$/i.exec(p.split("/").pop());sections.push({title:(heading?heading.text:rows[0].text).slice(0,200),date:"",sourceId:sourceId?Number(sourceId[1]):null,blocks:rows});}else sections=sections.concat(sectionsFor(rows,"Seção "+(i+1)));if(sections.length>3000)throw Error("Publicação muito extensa.");}if(!sections.length)throw Error("Nenhum texto legível encontrado.");
 var match=/\b(20\d{2})\b/.exec(title),y=Number(year)||(/examine\s+as\s+escrituras/i.test(title)?Number(match&&match[1])||0:0);return {id:"book-"+Date.now()+"-"+Math.random().toString(36).slice(2,10),title:title.slice(0,250),year:meeting?0:y,meetingImport:!!meeting,name:String(name||"").slice(0,150),sections:sections,position:0,scroll:0,saved:Date.now()};}
function todayIndex(book,d){if(!book||book.year!==d.getFullYear()||!Array.isArray(book.sections))return -1;var k=("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2),hits=[];book.sections.forEach(function(s,i){if(s&&s.date===k)hits.push(i);});if(hits.length!==1)return -1;
 var section=book.sections[hits[0]];
 if(!Array.isArray(section.blocks)||section.blocks.length<2||!section.blocks.every(function(b){return b&&typeof b.text==="string"&&(b.kind==="p"||b.kind==="h");}))return -1;
 return hits[0];}
function open(){if(dbPromise)return dbPromise;dbPromise=new Promise(function(resolve,reject){if(!root.indexedDB){reject(Error("Armazenamento local indisponível."));return;}var r=root.indexedDB.open(DB,1);r.onupgradeneeded=function(){r.result.createObjectStore("books",{keyPath:"id"});};r.onsuccess=function(){resolve(r.result);};r.onerror=function(){reject(r.error);};r.onblocked=function(){reject(Error("Feche outras abas e tente novamente."));};}).catch(function(e){dbPromise=null;throw e;});return dbPromise;}
function tx(mode,work){return open().then(function(db){return new Promise(function(resolve,reject){var t=db.transaction("books",mode),r=work(t.objectStore("books"));t.oncomplete=function(){resolve(r&&r.result);};t.onerror=t.onabort=function(){reject(t.error||Error("Falha no armazenamento."));};});});}
async function installed(id,revision){
 var book=await tx("readonly",function(s){return s.get(id);});
 return !!(book&&(!/^essential-(?:wcg|th)$/.test(id)||book.chapterIndex===1)&&book.essentialRevision===revision&&Array.isArray(book.sections)&&book.sections.length);
}
function list(){return tx("readonly",function(s){return s.getAll();});}function save(b){return tx("readwrite",function(s){return s.put(b);});}function remove(id){return tx("readwrite",function(s){return s.delete(id);});}
function buffer(blob){if(blob.arrayBuffer)return blob.arrayBuffer();return new Promise(function(resolve,reject){var r=new FileReader();r.onload=function(){resolve(r.result);};r.onerror=function(){reject(r.error);};r.readAsArrayBuffer(blob);});}
function officialUrl(u){try{var p=new URL(u);return p.protocol==="https:"&&!p.username&&!p.password&&!p.port&&(p.hostname==="jw-cdn.org"||/\.jw-cdn\.org$/.test(p.hostname))&&/\.epub$/i.test(p.pathname)?p.href:"";}catch(e){return "";}}
// RTF reader: text only, no embedded objects, preserve paragraphs and Unicode.
function rtfRows(buffer,withLinks,verseTags){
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
 if(verseTags&&!state.skip&&word==="cf"&&n===10&&/^[1-9]\d{0,2}\}/.test(raw.slice(i,i+4)))emit("\ue000");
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
function parseMeetingRtf(buffer,name,title){
 var m=/^(w|mwb)_T_(20\d{4})_(\d{2})\.rtf$/i.exec(String(name||""));if(!m)throw Error("Nome do arquivo RTF não reconhecido.");
 var rows=rtfRows(buffer);if(rows.length<2)throw Error("RTF sem conteúdo suficiente.");
 var label=String(title||name).slice(0,250);
 return {id:"meeting-rtf-"+String(name).toLowerCase(),title:label,year:0,meetingImport:true,name:String(name),sections:[{title:label,date:"",blocks:rows}],position:0,scroll:0,saved:Date.now()};
}
function officialRtfUrl(u){try{var p=new URL(u);return p.protocol==="https:"&&!p.username&&!p.password&&!p.port&&(p.hostname==="jw-cdn.org"||/\.jw-cdn\.org$/.test(p.hostname))&&/\.rtf$/i.test(p.pathname)?p.href:"";}catch(e){return "";}}
async function publicationLink(year,month){
 var r;try{r=await fetch("/api/study-publication?year="+encodeURIComponent(year)+"&month="+encodeURIComponent(month),{credentials:"omit",cache:"no-store"});}catch(e){throw Error("Falha de conexão com o catálogo do aplicativo.");}
 var data;try{data=await r.json();}catch(e){throw Error("Resposta inválida do catálogo. Atualize o aplicativo.");}if(!r.ok)throw Error(data.error||"Catálogo: HTTP "+r.status);
 var u=officialRtfUrl(data.url),expected="es"+String(year).slice(-2)+"_T_"+("0"+month).slice(-2)+".rtf";if(!u||data.year!==year||data.month!==month||data.format!=="RTF"||data.filename!==expected||new URL(u).pathname.split("/").pop().toLowerCase()!==expected.toLowerCase())throw Error("Link oficial inválido.");return {url:u,filename:expected,year:year,month:month};
}
async function download(year,month,onStage,onLink){
 function stage(t){if(onStage)onStage(t);}
 stage("Consultando catálogo oficial…");var data=await publicationLink(year,month),u=data.url;if(onLink)onLink(data);
 stage("Baixando arquivo RTF oficial…");var file;try{file=await fetch(u,{mode:"cors",credentials:"omit",redirect:"follow"});}catch(e){var error=Error("O navegador não conseguiu ler o arquivo diretamente. Use o download manual abaixo.");error.code="DIRECT_DOWNLOAD";throw error;}
 if(!officialRtfUrl(file.url||u)||file.status!==200||file.type==="opaque"||Number(file.headers.get("Content-Length"))>2*1024*1024)throw Error("Resposta de download inválida (HTTP "+file.status+").");
 var b=await file.blob();if(b.size>2*1024*1024)throw Error("RTF acima de 2 MiB.");stage("Preparando texto para leitura…");return parseRtf(await buffer(b),data.filename,year,month);
}
async function cloudToday(d,key,signal){
 if(!/^[0-9a-f]{48}$/.test(String(key||"")))throw Error("Conecte a biblioteca familiar em Ajustes.");
 var y=d.getFullYear(),m=d.getMonth()+1,day=d.getDate(),k=("0"+m).slice(-2)+"-"+("0"+day).slice(-2);
 var r;try{r=await fetch("/api/study-publication?year="+y+"&month="+m+"&day="+day,{method:"POST",credentials:"omit",cache:"no-store",signal:signal,headers:{Authorization:"Bearer "+key}});}catch(e){throw Error("Não foi possível consultar a leitura privada.");}
 var data;try{data=await r.json();}catch(e){throw Error("Resposta inválida do servidor.");}
 if(!r.ok){var error=Error(data.error||"Leitura indisponível.");error.code=data.code||"";throw error;}
 if(!data||data.privateReading!==true||data.year!==y||data.month!==m||data.day!==day||!Array.isArray(data.sections)||data.sections.length!==1)throw Error("Resposta incompatível com a data solicitada.");
 var part=data.sections[0];if(!part||part.date!==k||typeof part.title!=="string"||!Array.isArray(part.blocks)||part.blocks.length<2||part.blocks.length>100||part.blocks.some(function(b){return !b||["p","h"].indexOf(b.kind)<0||typeof b.text!=="string";})||part.blocks.reduce(function(n,b){return n+b.text.length;},0)>20000)throw Error("Seção não identificada com segurança.");
 return {id:"cloud-daily-"+y+"-"+m+"-"+day,title:"Texto diário · leitura online",year:y,month:m,sections:[part],position:0,scroll:0,privateReading:true};
}
root.FamilyEpub={installed:installed,cloudToday:cloudToday,parse:parse,parseMeeting:function(buffer,name){return parse(buffer,name,0,true);},parseRtf:parseRtf,parseMeetingRtf:parseMeetingRtf,rtfRows:rtfRows,inspect:inspect,dateHeading:dateHeading,todayIndex:todayIndex,list:list,save:save,remove:remove,buffer:buffer,download:download,publicationLink:publicationLink,maxBytes:MAX};
})(window);
