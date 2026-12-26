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
function bibleRef(part){if(!part||!Array.isArray(part.blocks))return null;var texts=part.blocks.slice(0,4).filter(function(b,i){return (i!==0||String(b.text||"").trim()!==part.title)&&b.kind!=="h";}).map(function(b){return String(b.text||"").trim();}).filter(Boolean);
 for(var i=0;i<Math.min(texts.length,2);i++){var t=norm(texts[i]).replace(/\s*:\s*/g,":").replace(/(\d{1,3}:\d{1,3})\s*,\s*(\d{1,3})[.]?$/,function(s,a,b){return Number(a.split(":")[1])+1===Number(b)?a+"-"+b:s;}).replace(/\bcapitulo\s+(\d{1,3})\s*,?\s+versiculos?\s+(\d{1,3})/g,"$1:$2").replace(/(\d{1,3})\s+versiculos?\s+(\d{1,3})/g,"$1:$2"),m=re.exec(t);if(i===0&&!m&&!/:\d+\s*,/.test(t))m=inlineRef.exec(t.slice(0,600));if(!m||i===1&&t.replace(m[0],"").trim()||i===0&&m.index>600)continue;
 var book=aliases[m[1]],chapter=Number(m[2]),first=Number(m[3]),last=Number(m[4]||first);if(m[1]==="jo"&&/(?:^|[^a-zÀ-ÿ0-9])Jó\.?\s*\d+:/i.test(texts[i]))book=18;
 if(chapter<1||chapter>150||first<1||last<first||last>176||last-first>9)return null;
 return {book:book,chapter:chapter,first:first,last:last,label:names[book-1].split("|")[0]+" "+chapter+":"+first+(last!==first?"-"+last:"")};}return null;}
function plan(book,part){var ref=bibleRef(part),article=null,source=null;
 // Manually checked references for the two real daily-text cases. Only used for the dated daily publication.
 var daily=book&&part&&book.year===2026&&book.month===12&&/^(?:cloud-daily-2026-12-\d+|daily-rtf-2026-12)$/.test(book.id||"");
 if(daily&&part.date==="12-10"){ref={book:40,chapter:19,first:6,last:6,label:"Mateus 19:6"};article={doc:2025241,label:"A Sentinela · §§ 12–13 (originais)"};}
 if(daily&&part.date==="12-11"){ref={book:23,chapter:55,first:7,last:7,label:"Isaías 55:7"};article={doc:2025291,label:"A Sentinela · §§ 1–3 (originais)"};source={doc:2025291,label:"A Sentinela · §§ 1–3",url:"https://wol.jw.org/pt/wol/d/r5/lp-t/2025291"};}
 var citation=null;if(part&&Array.isArray(part.blocks)){var tail=part.blocks.slice(-3).map(function(b){return String(b.text||"");}).join(" ").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();var m=/(w\d{2}\.(?:0[1-9]|1[0-2])\s+(?:(?:p[áa]g(?:ina)?s?|p{1,2})\.?\s*)?\d{1,2}(?:\s*[-–—]\s*\d{1,2})?\s*(?:§{1,2}|par[áa]grafos?\.?|par[áa]g?\.?)\s*\d{1,2}(?:\s*(?:[-–—]|a)\s*\d{1,2})?)\.?$/i.exec(tail);if(m)citation=m[1];}
 return {bible:ref,article:article,source:source,citation:citation,commentarySample:part&&Array.isArray(part.blocks)?part.blocks.map(function(b){return String(b.text||"");}).join(" ").slice(0,10000):""};}
function validClip(c,max){if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||c.end-c.start>(max||600)||typeof c.label!=="string")return false;try{var u=new URL(c.url);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||/\.jw-cdn\.org$/.test(u.hostname))&&/\.mp3$/i.test(u.pathname);}catch(e){return false;}}
async function load(kind,ref){var q=kind==="bible"?"book="+ref.book+"&chapter="+ref.chapter+"&first="+ref.first+"&last="+ref.last:"doc="+ref.doc;var r=await fetch("/api/study-audio?kind="+kind+"&"+q),d=await r.json();if(!r.ok||d.kind!==kind||!Array.isArray(d.clips)||!d.clips.length||d.clips.length>10||!d.clips.every(function(c){return validClip(c,kind==="meeting"?3600:600);})||kind==="meeting"&&(d.doc!==ref.doc||d.clips.length!==1||d.clips[0].id!==ref.doc||d.clips[0].start!==0))throw Error(d.error||"Áudio oficial indisponível.");if(kind==="meeting"){d.clips.timing=d.timing;d.clips[0].label="Gravação oficial de A Sentinela";}return d.clips;}
async function autoCommentary(plan,date,key){if(!plan.citation||!date||isNaN(date.getTime())||!key)throw Error("Referência do comentário ou biblioteca familiar não identificada.");
 var day=[date.getFullYear(),date.getMonth()+1,date.getDate()].join("-"),r=await fetch("/api/daily-commentary?date="+day+"&citation="+encodeURIComponent(plan.citation),{method:"POST",headers:{Authorization:"Bearer "+key},cache:"no-store",credentials:"omit",body:plan.commentarySample||""}),d=await r.json();if(!r.ok||d.kind!=="daily-commentary"||d.date!==day||!Array.isArray(d.clips)||d.clips.length<1||d.clips.length>20||!d.clips.every(function(c,i){return validClip(c)&&(!i||c.start>=d.clips[i-1].end-.01);})||(["MP3","HTML","EPUB"].indexOf(d.sourceFormat)>=0?d.clips[0].paragraph!==d.first||d.clips[d.clips.length-1].paragraph!==d.last||d.clips.some(function(c,i){return !Number.isInteger(c.paragraph)||c.paragraph<d.first||c.paragraph>d.last||i&&(c.paragraph<d.clips[i-1].paragraph||c.paragraph>d.clips[i-1].paragraph+1);}):d.clips.length!==d.last-d.first+1))throw Error((d.error||"Comentário não confirmado.")+(d.code?" ("+d.code+")":""));
 if(Number.isInteger(d.doc)&&d.doc>1000000&&d.doc<=999999999&&Array.isArray(d.images)&&d.images.length){
  plan.source={doc:d.doc,title:"A Sentinela",url:"https://wol.jw.org/pt/wol/d/r5/lp-t/"+d.doc};
  plan.gallery={doc:d.doc,images:d.images.filter(function(x){return x&&typeof x.url==="string"&&typeof x.label==="string";}).slice(0,3)};
 }
 return d.clips;}
function limited(promise,ms){
 var timer;
 return Promise.race([promise,new Promise(function(_,reject){
  timer=setTimeout(function(){reject(Error("A consulta demorou demais."));},ms);
 })]).finally(function(){clearTimeout(timer);});
}
async function commentary(plan,date,key){
 var clips=await limited(plan.article?load("article",plan.article):autoCommentary(plan,date,key),28000);
 return clips.map(function(c){return Object.assign({},c,{stage:"commentary"});});
}
async function loadDaily(plan,date,key,onlyCommentary){
 if(onlyCommentary)return {clips:await commentary(plan,date,key),officialCommentary:true};
 if(!plan||!plan.bible)throw Error("Referência bíblica não identificada.");
 // Resolve the issue while the recorded verses play.
 var next=commentary(plan,date,key).then(function(clips){return {clips:clips};},function(e){return {error:e.message};});
 var bible=await limited(load("bible",plan.bible),12000).catch(function(){return null;});
 if(!bible){
  var result=await next;
  if(!result.clips)throw Error(result.error||"Áudio oficial indisponível.");
  return {clips:result.clips,officialCommentary:true,verseMissing:true};
 }
 return {clips:bible.map(function(c){return Object.assign({},c,{stage:"bible"});}),next:next};
}
function references(text){
 var source=String(text||""),out=[],rx=new RegExp("(^|[^a-zÀ-ÿ0-9])("+names.reduce(function(a,n){return a.concat(n.split("|"));},[]).sort(function(a,b){return b.length-a.length;}).map(function(a){return a.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");}).join("|")+")\\.?\\s+(\\d{1,3})\\s*:\\s*(\\d{1,3})(?:\\s*([-–—,])\\s*(\\d{1,3}))?(?!\\d)(?!\\s*[-–—,:]\\s*\\d)","gi"),m;
 while((m=rx.exec(source))&&out.length<50){var ref=bibleRef({blocks:[{kind:"p",text:m[2]+" "+m[3]+":"+m[4]+(m[6]?"-"+m[6]:"")}]});if(!ref||m[5]===","&&ref.last!==ref.first+1)continue;ref.label=ref.label.charAt(0).toUpperCase()+ref.label.slice(1);out.push({start:m.index+m[1].length,end:rx.lastIndex,ref:ref});}
 return out;
}
function chapterRange(text){var m=/^(.+?)\s+(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/.exec(String(text||"").replace(/\bcap[ií]tulos?\s*/gi,"").trim());if(!m)return null;var book=aliases[norm(m[1]).replace(/\.$/,"")],first=+m[2],last=+(m[3]||m[2]);if(!book||first<1||last<first||last>150||last-first>6)return null;var name=names[book-1].split("|")[0];return {book:book,name:name.charAt(0).toUpperCase()+name.slice(1),first:first,last:last};}
async function loadChapter(book,chapter){var r=await fetch("/api/study-audio?kind=bible&whole=1&book="+book+"&chapter="+chapter),d=await r.json();if(!r.ok||d.kind!=="chapter"||d.book!==book||d.chapter!==chapter||!Number.isInteger(d.count)||d.count<1||d.count>176||!validClip(d.clip,3600)||d.clip.start!==0||!Array.isArray(d.verses)||!d.verses.length||d.verses.length>d.count||d.verses[0].number!==1||d.verses[d.verses.length-1].number!==d.count||d.verses.some(function(v,i){return !Number.isInteger(v.number)||i>0&&v.number<=d.verses[i-1].number||!Number.isFinite(v.start)||!Number.isFinite(v.end)||v.end<=v.start||v.end>d.clip.end+.1||v.start<(i?d.verses[i-1].end-.05:0);}))throw Error(d.error||"Capítulo não confirmado.");return d;}
// Seek to the preceding confirmed cue if the page starts with an unmarked verse.
function chapterPageStart(verses,page){
 if(!page)return 0;
 for(var i=verses.length-1;i>=0;i--)if(verses[i].number<=page*5+1)return verses[i].start;
 return 0;
}
// Use the last started verse; during a short gap keep the previous verse visible.
function chapterVerseAt(verses,time){if(!Array.isArray(verses)||!verses.length||!Number.isFinite(time)||time<verses[0].start)return 0;var lo=0,hi=verses.length-1;while(lo<hi){var mid=Math.ceil((lo+hi)/2);if(verses[mid].start<=time)lo=mid;else hi=mid-1;}if(verses[lo+1]&&verses[lo+1].number>verses[lo].number+1&&time>=verses[lo].end)return 0;return verses[lo].number;}
root.FamilyStudyAudio={plan:plan,bibleRef:bibleRef,load:load,loadDaily:loadDaily,validClip:validClip,references:references,chapterRange:chapterRange,loadChapter:loadChapter,chapterPageStart:chapterPageStart,chapterVerseAt:chapterVerseAt};
})(window);
