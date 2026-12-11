(function(root){"use strict";
// Verified public links only. No extraction of the online publication or crawler.
var refs={
"2026-W49":{midweek:{doc:202026405,title:"30 de novembro–6 de dezembro",issue:"202611"},watchtower:{doc:2026566,title:"Proteja-se contra “o espírito do mundo”",issue:"202609"}},
"2026-W50":{midweek:{doc:202026406,title:"Ezequiel 3–4",issue:"202611"},watchtower:{doc:2026601,title:"Mostre que você é grato — Por que e como?",issue:"202610"}},
"2026-W51":{midweek:{doc:202026407,title:"Ezequiel 5–6",issue:"202611"},watchtower:{doc:2026602,title:"É um privilégio poder participar em milagres modernos!",issue:"202610"}},
"2026-W52":{midweek:{title:"Ezequiel 7–8",issue:"202611"},watchtower:{title:"Com bons amigos ‘podemos resistir’",issue:"202610"}},
"2026-W53":{midweek:{title:"Ezequiel 9–10",issue:"202611"},watchtower:{title:"Tire tempo para o texto diário",issue:"202610"}}
};
var months=["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function norm(s){s=String(s||"").toLowerCase();try{s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"");}catch(e){}return s.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/[^a-z0-9]+/g," ").trim();}
function meta(w,k){var m=refs[w.key]&&refs[w.key][k];if(!m)return null;return {doc:m.doc,title:m.title,issue:m.issue,url:m.doc?"https://wol.jw.org/pt/wol/d/r5/lp-t/"+m.doc:w.url,edition:k==="midweek"?"https://www.jw.org/pt/biblioteca/jw-apostila-do-mes/":m.issue==="202610"?"https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-outubro-2026/":"https://www.jw.org/pt/biblioteca/revistas/"};}
function kind(b){var t=norm(b.title),n=String(b.name||"").toLowerCase();if(/(?:^| )apostila(?: |$)|vida e ministerio/.test(t)||/^mwb_t_\d{6}(?:[^0-9]|$)/.test(n))return "midweek";if(/sentinela/.test(t)||/^w_t_\d{6}(?:[^0-9]|$)/.test(n))return "watchtower";return "";}
function issue(b){var m=/^(?:w|mwb)_t_(20\d{4})(?:[^0-9]|$)/i.exec(String(b.name||""));return m?m[1]:"";}
function datePatterns(w){var a=w.start,b=w.end,first=a.getDate(),last=b.getDate(),m1=months[a.getMonth()],m2=months[b.getMonth()];var same=a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear();return same?[first+" "+last+" de "+m2,first+" a "+last+" de "+m2,first+" de "+m1+" a "+last+" de "+m2,first+" de "+m1+" "+last+" de "+m2]:[first+" de "+m1+" "+last+" de "+m2,first+" de "+m1+" a "+last+" de "+m2];}
function dateMatch(t,w){var x=norm(t).replace(/^(?:estudo para |semana de |programacao da reuniao vida e ministerio para )/,"");return datePatterns(w).some(function(p){return x===p||x===p+" "+w.end.getFullYear()||x===p+" de "+w.end.getFullYear();});}
// Tracks verified against the supplied official catalog for these weeks.
var tracks={"2026-W49":{midweek:4},"2026-W50":{midweek:5,watchtower:2},"2026-W51":{midweek:6,watchtower:3},"2026-W52":{midweek:7,watchtower:4},"2026-W53":{midweek:8,watchtower:5}};
function expectedFile(w,k){var m=meta(w,k),t=tracks[w.key]&&tracks[w.key][k];return m&&Number.isInteger(t)?(k==="midweek"?"mwb":"w")+"_T_"+m.issue+"_"+("0"+t).slice(-2)+".rtf":"";}
function repair(s){s=String(s||"");if(!/[ÃÂâ]/.test(s)||typeof TextDecoder==="undefined")return s;try{var cp="€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ",a=[];for(var i=0;i<s.length;i++){var n=s.charCodeAt(i);if(n>255){var x=cp.indexOf(s.charAt(i));if(x<0)return s;n=128+x;}a.push(n);}return new TextDecoder("utf-8",{fatal:true}).decode(new Uint8Array(a));}catch(e){return s;}}
function catalogDate(t,w){var x=norm(repair(t));var a=w.start,b=w.end,first=a.getDate(),last=b.getDate(),m1=months[a.getMonth()],m2=months[b.getMonth()],patterns=datePatterns(w);if(a.getMonth()!==b.getMonth()||a.getFullYear()!==b.getFullYear())patterns.push(first+" de "+m1+" de "+a.getFullYear()+" a "+last+" de "+m2+" de "+b.getFullYear());return patterns.some(function(p){return x===p||x.indexOf(p+" ")===0;});}
function selectRtf(rows,w,k){var m=meta(w,k),expected=expectedFile(w,k);if(!m)return null;var candidates=(rows||[]).filter(function(x){return x&&typeof x.filename==="string"&&new RegExp("^(?:"+(k==="midweek"?"mwb":"w")+")_T_"+m.issue+"_[0-9]{2}\\.rtf$","i").test(x.filename)&&catalogDate(x.title,w)&&(!expected||x.filename.toLowerCase()===expected.toLowerCase());});return candidates.length===1?candidates[0]:null;}
function importRtf(buffer,name,store,w,k){var expected=expectedFile(w,k),m=meta(w,k);if(!expected||!m||String(name).toLowerCase()!==expected.toLowerCase())throw Error("O nome do RTF não corresponde ao arquivo verificado desta reunião. Baixe o arquivo indicado.");var b=store.parseMeetingRtf(buffer,name,m.title);b.meetingWeek=w.key;b.meetingKind=k;return b;}
function find(books,w,k){var m=meta(w,k),matches=[];(books||[]).forEach(function(b){if(!b||b.meetingImport!==true||kind(b)!==k||!Array.isArray(b.sections))return;b.sections.forEach(function(p,i){if(!p||!Array.isArray(p.blocks)||!p.blocks.length)return;var lines=[p.title].concat(p.blocks.slice(0,10).map(function(x){return x.text;}));var exact=b.meetingWeek===w.key&&b.meetingKind===k&&!!expectedFile(w,k)&&String(b.name).toLowerCase()===expectedFile(w,k).toLowerCase(),doc=!!(m&&m.doc&&Number(p.sourceId)===m.doc),title=!!(m&&k==="watchtower"&&lines.some(function(t){return norm(t)===norm(m.title);})&&issue(b)===m.issue),date=lines.some(function(t){return dateMatch(t,w);});
// A heading/date alone may recur annually. Require issue filename year or the explicit year in the date heading.
var yearOK=issue(b).slice(0,4)===String(w.start.getFullYear())||issue(b).slice(0,4)===String(w.end.getFullYear())||lines.some(function(t){return dateMatch(t,w)&&new RegExp("\\b"+w.end.getFullYear()+"\\b").test(String(t));});
if(exact||doc||title||date&&yearOK)matches.push({book:b,index:i,score:exact?4:doc?3:title?2:1});});});if(!matches.length)return null;var best=Math.max.apply(null,matches.map(function(x){return x.score;})),top=matches.filter(function(x){return x.score===best;});return top.length===1?top[0]:null;}
async function download(w,k,store,onStage){
 var m=meta(w,k);if(!m)throw Error("Edição da semana ainda não identificada.");var pub=k==="midweek"?"mwb":"w";
 if(onStage)onStage("Consultando catálogo oficial…");
 var r=await fetch("/api/meeting-catalog?pub="+pub+"&issue="+m.issue+"&v=3",{credentials:"omit",cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error||"Catálogo indisponível.");
 if(d.pub!==pub||d.issue!==m.issue)throw Error("Catálogo incompatível.");
 var link=selectRtf(d.rtfFiles,w,k),format=link?"rtf":"epub";if(!link)link=d.links&&d.links.EPUB;if(!link)throw Error("Não foi possível identificar um RTF único para a semana.");
 function safe(s){try{var u=new URL(s);return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&(u.hostname==="jw-cdn.org"||/\.jw-cdn\.org$/.test(u.hostname))&&u.pathname.split("/").pop().toLowerCase()===String(link.filename).toLowerCase()&&(format==="rtf"?new RegExp("^"+pub+"_T_"+m.issue+"_[0-9]{2}\\.rtf$","i").test(link.filename):String(link.filename).toLowerCase()===(pub+"_T_"+m.issue+".epub").toLowerCase());}catch(e){return false;}}
 if(!safe(link.url))throw Error("Link oficial inválido.");
 if(onStage)onStage("Baixando "+format.toUpperCase()+" diretamente da fonte…");var file,blob,limit=format==="rtf"?2097152:store.maxBytes,controller=typeof AbortController!=="undefined"?new AbortController():null,timer=controller?setTimeout(function(){controller.abort();},30000):null;
 try{file=await fetch(link.url,{mode:"cors",credentials:"omit",redirect:"follow",signal:controller?controller.signal:undefined});if(!file.ok||file.type==="opaque"||!safe(file.url||link.url)||Number(file.headers.get("Content-Length"))>limit)throw Error("Resposta de download inválida.");blob=await file.blob();if(blob.size>limit)throw Error("Arquivo acima do limite.");}
 catch(e){var err=Error("A fonte não permitiu ler o arquivo diretamente. Baixe o "+format.toUpperCase()+" indicado e importe; a seção será identificada pelo nome do arquivo verificado.");err.download=link.url;throw err;}finally{clearTimeout(timer);}
 if(onStage)onStage("Preparando leitura…");var buffer=await store.buffer(blob);if(format==="epub")return store.parseMeeting(buffer,link.filename);var b=store.parseMeetingRtf(buffer,link.filename,m.title);if(expectedFile(w,k).toLowerCase()===link.filename.toLowerCase()){b.meetingWeek=w.key;b.meetingKind=k;}return b;
}
async function cloud(w,k,key){
 if(!/^[0-9a-f]{48}$/.test(String(key||"")))throw Error("Conecte sua biblioteca familiar em Ajustes.");
 var m=meta(w,k),filename=expectedFile(w,k);if(!m||!filename)throw Error("Arquivo da semana ainda não confirmado.");
 var r=await fetch("/api/meeting-reading?week="+encodeURIComponent(w.key)+"&kind="+encodeURIComponent(k),{method:"POST",credentials:"omit",cache:"no-store",headers:{Authorization:"Bearer "+key}}),d=await r.json();
 if(!r.ok){var err=Error(d.error||"Leitura online indisponível.");err.code=d.code||"";throw err;}
 var p=d.sections&&d.sections[0];if(d.privateReading!==true||d.week!==w.key||d.kind!==k||d.filename!==filename||!Array.isArray(d.sections)||d.sections.length!==1||!p||p.title!==m.title||!Array.isArray(p.blocks)||p.blocks.length<3||p.blocks.length>800||p.blocks.some(function(b){return !b||typeof b.text!=="string"||["p","h"].indexOf(b.kind)<0;})||p.blocks.reduce(function(n,b){return n+b.text.length;},0)>120000)throw Error("Resposta incompatível com a reunião selecionada.");
 return {id:"cloud-"+filename.toLowerCase(),title:m.title,year:0,sections:[p],privateReading:true};
}
root.FamilyMeetingMaterial={cloud:cloud,meta:meta,find:find,kind:kind,dateMatch:dateMatch,issue:issue,download:download,expectedFile:expectedFile,selectRtf:selectRtf,importRtf:importRtf};
})(window);