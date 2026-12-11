(function(root){
"use strict";
// Bible book names and common Portuguese abbreviations; only the daily heading/verse is inspected.
var names=[
"gênesis|gên|gên.","êxodo|êxo|êx","levítico|lev|lv","números|núm|nm","deuteronômio|deut|dt","josué|jos|js","juízes|juí|jz","rute|rut|rt","1 samuel|1 sam|1sa","2 samuel|2 sam|2sa","1 reis|1 rs","2 reis|2 rs","1 crônicas|1 crô|1cr","2 crônicas|2 crô|2cr","esdras|esd","neemias|nee|ne","ester|est","jó","salmos|salmo|sal|sl","provérbios|pro|prov|pr","eclesiastes|ecl|ec","cântico de salomão|cântico|cân|cânt|ct","isaías|isa|is","jeremias|jer|jr","lamentações|lam|la","ezequiel|eze|ez","daniel|dan|da","oseias|oséias|ose|os","joel|jl","amós|am","obadias|oba|ob","jonas|jon","miqueias|miq|mi","naum|na","habacuque|hab|habac","sofonias|sof","ageu|ag","zacarias|zac","malaquias|mal","mateus|mat|mt","marcos|mar|mc","lucas|luc|lc","joão|jo|joã","atos|at","romanos|rom|ro","1 coríntios|1 cor|1co","2 coríntios|2 cor|2co","gálatas|gál|gá|gl","efésios|efé|ef","filipenses|fil|fp","colossenses|col|cl","1 tessalonicenses|1 tes|1te","2 tessalonicenses|2 tes|2te","1 timóteo|1 tim|1ti","2 timóteo|2 tim|2ti","tito|tit","filêmon|filémon|flm|fm","hebreus|heb|he","tiago|tia|tg","1 pedro|1 ped|1pe","2 pedro|2 ped|2pe","1 joão|1 jo|1jo","2 joão|2 jo|2jo","3 joão|3 jo|3jo","judas|jud|jd","apocalipse|apo|ap|revelação|rev"];
function norm(s){s=String(s||"").toLowerCase();try{s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"");}catch(e){}return s.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\u00a0/g," ").replace(/\s+/g," ").trim();}
var aliases={};names.forEach(function(n,i){n.split("|").forEach(function(a){aliases[norm(a).replace(/\.$/,"")]=i+1;});});
var pattern=Object.keys(aliases).sort(function(a,b){return b.length-a.length;}).map(function(a){return a.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");}).join("|");
var re=new RegExp("(?:^|[^a-z0-9])("+pattern+")\\.?\\s*(\\d{1,3}):(\\d{1,3})(?:\\s*[-–—]\\s*(\\d{1,3}))?\\s*[.)]?\\s*$");
var inlineRef=new RegExp("[—–]\\s*("+pattern+")\\.?\\s*(\\d{1,3})\\s*:\\s*(\\d{1,3})(?:\\s*[-–—]\\s*(\\d{1,3}))?(?:\\s*[.)]|(?=\\s|$))");
function bibleRef(part){if(!part||!Array.isArray(part.blocks))return null;var texts=part.blocks.slice(0,4).filter(function(b){return b.kind!=="h";}).map(function(b){return String(b.text||"").trim();}).filter(Boolean);
 for(var i=0;i<Math.min(texts.length,2);i++){var t=norm(texts[i]),m=re.exec(t);if(i===0&&!m)m=inlineRef.exec(t.slice(0,600));if(!m||i===1&&t.replace(m[0],"").trim()||i===0&&m.index>600)continue;
 var book=aliases[m[1]],chapter=Number(m[2]),first=Number(m[3]),last=Number(m[4]||first);if(m[1]==="jo"&&/(?:^|[^a-zÀ-ÿ0-9])Jó\.?\s*\d+:/i.test(texts[i]))book=18;
 if(chapter<1||chapter>150||first<1||last<first||last>176||last-first>9)return null;
 return {book:book,chapter:chapter,first:first,last:last,label:names[book-1].split("|")[0]+" "+chapter+":"+first+(last!==first?"-"+last:"")};}return null;}
function plan(book,part){var ref=bibleRef(part),article=null,source=null;
 // Manually checked references for the two real daily-text cases. Only used for the dated daily publication.
 var daily=book&&part&&book.year===2026&&book.month===12&&/^(?:cloud-daily-2026-12-\d+|daily-rtf-2026-12)$/.test(book.id||"");
 if(daily&&part.date==="12-10"){ref={book:40,chapter:19,first:6,last:6,label:"Mateus 19:6"};article={doc:2025241,label:"A Sentinela · §§ 12–13 (originais)"};}
 if(daily&&part.date==="12-11"){ref={book:23,chapter:55,first:7,last:7,label:"Isaías 55:7"};article={doc:2025291,label:"A Sentinela · §§ 1–3 (originais)"};source={doc:2025291,label:"A Sentinela · §§ 1–3",url:"https://wol.jw.org/pt/wol/d/r5/lp-t/2025291"};}
 return {bible:ref,article:article,source:source};}
function validClip(c,max){if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||c.end-c.start>(max||600)||typeof c.label!=="string")return false;try{var u=new URL(c.url);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||/\.jw-cdn\.org$/.test(u.hostname))&&/\.mp3$/i.test(u.pathname);}catch(e){return false;}}
async function load(kind,ref){var q=kind==="bible"?"book="+ref.book+"&chapter="+ref.chapter+"&first="+ref.first+"&last="+ref.last:"doc="+ref.doc;var r=await fetch("/api/study-audio?kind="+kind+"&"+q),d=await r.json();if(!r.ok||d.kind!==kind||!Array.isArray(d.clips)||!d.clips.length||d.clips.length>10||!d.clips.every(function(c){return validClip(c,kind==="meeting"?3600:600);})||kind==="meeting"&&(d.doc!==ref.doc||d.clips.length!==1||d.clips[0].id!==ref.doc||d.clips[0].start!==0))throw Error(d.error||"Áudio oficial indisponível.");if(kind==="meeting"){d.clips.timing=d.timing;d.clips[0].label="Gravação oficial de A Sentinela";}return d.clips;}
async function loadDaily(plan,date){
 if(!plan||!plan.bible)throw Error("Referência bíblica não identificada.");
 var bible=await load("bible",plan.bible),article=[],missing="";
 if(plan.article){try{article=await load("article",plan.article);}catch(e){missing="Gravação do comentário indisponível: "+(e.message||"falha de catálogo");} }
 else missing="Trecho da Sentinela ainda não sincronizado.";
 var intro=[],bridge=[];
 try{var r=await fetch("/audio/study-voice.json?v=1",{cache:"no-cache"});if(!r.ok)throw Error("Banco de voz indisponível");var bank=await r.json();if(bank.version!==1||bank.url!=="/audio/study-voice.mp3"||!bank.cues)throw Error("Banco inválido");var ref=plan.bible,keys=[];
 if(date instanceof Date&&!isNaN(date.getTime()))keys.push("weekday-"+date.getDay(),date.getDate()===1?"first-day":"number-"+date.getDate(),"of","month-"+(date.getMonth()+1));
 keys.push("book-"+ref.book,"chapter","number-"+ref.chapter,ref.first===ref.last?"verse":"verses","number-"+ref.first);if(ref.first!==ref.last)keys.push("to","number-"+ref.last);
 function cue(k,stage){var c=bank.cues[k];if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||c.end>1800||c.end-c.start>12)throw Error("Marcador de voz inválido");return {url:bank.url+"?v=1",start:c.start,end:c.end,label:k,stage:stage};}
 intro=keys.map(function(k){return cue(k,"intro");});if(article.length)bridge=[{url:"/audio/comment.mp3",start:0,end:1.78,label:"O comentário diz",stage:"bridge"}];
 }catch(e){intro=[];if(article.length)bridge=[{url:"/audio/comment.mp3",start:0,end:1.78,label:"O comentário diz",stage:"bridge"}];}
 return {clips:intro.concat(bible.map(function(c){return Object.assign({},c,{stage:"bible"});}),bridge,article.map(function(c){return Object.assign({},c,{stage:"commentary"});})),officialCommentary:article.length>0,missing:missing};
}
root.FamilyStudyAudio={plan:plan,bibleRef:bibleRef,load:load,loadDaily:loadDaily,validClip:validClip};
})(window);
