(function(root){"use strict";
// Verified public links only. No extraction of the online publication or crawler.
var refs={
"2026-W49":{midweek:{doc:202026405,title:"30 de novembro–6 de dezembro",issue:"202611"},watchtower:{doc:2026566,title:"Proteja-se contra “o espírito do mundo”",issue:"202609"}},
"2026-W50":{midweek:{doc:202026406,title:"Ezequiel 3–4",issue:"202611"},watchtower:{doc:2026601,title:"Mostre que você é grato — Por que e como?",issue:"202610"}},
"2026-W51":{midweek:{doc:202026407,title:"Ezequiel 5–6",issue:"202611"},watchtower:{doc:2026602,title:"É um privilégio poder participar em milagres modernos!",issue:"202610"}}
};
var months=["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function norm(s){s=String(s||"").toLowerCase();try{s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"");}catch(e){}return s.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/[^a-z0-9]+/g," ").trim();}
function meta(w,k){var m=refs[w.key]&&refs[w.key][k];if(!m)return null;return {doc:m.doc,title:m.title,issue:m.issue,url:"https://wol.jw.org/pt/wol/d/r5/lp-t/"+m.doc,edition:k==="midweek"?"https://www.jw.org/pt/biblioteca/jw-apostila-do-mes/":m.issue==="202610"?"https://www.jw.org/pt/biblioteca/revistas/sentinela-estudo-outubro-2026/":"https://www.jw.org/pt/biblioteca/revistas/"};}
function kind(b){var t=norm(b.title),n=String(b.name||"").toLowerCase();if(/(?:^| )apostila(?: |$)|vida e ministerio/.test(t)||/^mwb_t_\d{6}(?:[^0-9]|$)/.test(n))return "midweek";if(/sentinela/.test(t)||/^w_t_\d{6}(?:[^0-9]|$)/.test(n))return "watchtower";return "";}
function issue(b){var m=/^(?:w|mwb)_t_(20\d{4})(?:[^0-9]|$)/i.exec(String(b.name||""));return m?m[1]:"";}
function datePatterns(w){var a=w.start,b=w.end,first=a.getDate(),last=b.getDate(),m1=months[a.getMonth()],m2=months[b.getMonth()];var same=a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear();return same?[first+" "+last+" de "+m2,first+" a "+last+" de "+m2,first+" de "+m1+" a "+last+" de "+m2,first+" de "+m1+" "+last+" de "+m2]:[first+" de "+m1+" "+last+" de "+m2,first+" de "+m1+" a "+last+" de "+m2];}
function dateMatch(t,w){var x=norm(t).replace(/^(?:estudo para |semana de |programacao da reuniao vida e ministerio para )/,"");return datePatterns(w).some(function(p){return x===p||x===p+" "+w.end.getFullYear()||x===p+" de "+w.end.getFullYear();});}
function find(books,w,k){var m=meta(w,k),matches=[];(books||[]).forEach(function(b){if(!b||b.meetingImport!==true||kind(b)!==k||!Array.isArray(b.sections))return;b.sections.forEach(function(p,i){if(!p||!Array.isArray(p.blocks)||!p.blocks.length)return;var lines=[p.title].concat(p.blocks.slice(0,10).map(function(x){return x.text;}));var doc=!!(m&&Number(p.sourceId)===m.doc),title=!!(m&&k==="watchtower"&&lines.some(function(t){return norm(t)===norm(m.title);})&&issue(b)===m.issue),date=lines.some(function(t){return dateMatch(t,w);});
// A heading/date alone may recur annually. Require issue filename year or the explicit year in the date heading.
var yearOK=issue(b).slice(0,4)===String(w.start.getFullYear())||issue(b).slice(0,4)===String(w.end.getFullYear())||lines.some(function(t){return dateMatch(t,w)&&new RegExp("\\b"+w.end.getFullYear()+"\\b").test(String(t));});
if(doc||title||date&&yearOK)matches.push({book:b,index:i,score:doc?3:title?2:1});});});if(!matches.length)return null;var best=Math.max.apply(null,matches.map(function(x){return x.score;})),top=matches.filter(function(x){return x.score===best;});return top.length===1?top[0]:null;}
async function download(w,k,store,onStage){
 var m=meta(w,k);if(!m)throw Error("Edição da semana ainda não identificada.");var pub=k==="midweek"?"mwb":"w";
 if(onStage)onStage("Consultando catálogo oficial…");
 var r=await fetch("/api/meeting-catalog?pub="+pub+"&issue="+m.issue,{credentials:"omit",cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error||"Catálogo indisponível.");
 var link=d.links&&d.links.EPUB;if(d.pub!==pub||d.issue!==m.issue||!link)throw Error("EPUB oficial não encontrado.");
 function safe(s){try{var u=new URL(s);return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&(u.hostname==="jw-cdn.org"||/\.jw-cdn\.org$/.test(u.hostname))&&u.pathname.split("/").pop().toLowerCase()===(pub+"_T_"+m.issue+".epub").toLowerCase();}catch(e){return false;}}
 if(!safe(link.url)||String(link.filename).toLowerCase()!==(pub+"_T_"+m.issue+".epub").toLowerCase())throw Error("Link oficial inválido.");
 if(onStage)onStage("Baixando EPUB diretamente da fonte…");var file,controller=typeof AbortController!=="undefined"?new AbortController():null,timer=controller?setTimeout(function(){controller.abort();},30000):null;
 try{file=await fetch(link.url,{mode:"cors",credentials:"omit",redirect:"follow",signal:controller?controller.signal:undefined});if(!file.ok||file.type==="opaque"||!safe(file.url||link.url)||Number(file.headers.get("Content-Length"))>store.maxBytes)throw Error("Resposta de download inválida.");var blob=await file.blob();if(blob.size>store.maxBytes)throw Error("EPUB acima do limite.");}
 catch(e){var err=Error("O navegador não conseguiu ler o EPUB diretamente da fonte (CORS, rede ou formato). Baixe o arquivo oficial e importe.");err.download=link.url;throw err;}finally{clearTimeout(timer);}
 if(onStage)onStage("Identificando a matéria da semana…");return store.parseMeeting(await store.buffer(blob),link.filename);
}
root.FamilyMeetingMaterial={meta:meta,find:find,kind:kind,dateMatch:dateMatch,issue:issue,download:download};
})(window);