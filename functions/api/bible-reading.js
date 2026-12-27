import bibleText from "../../bible-text.js";
import {rtfRows} from "../_shared/study-rtf.js";
// Private lookup, requires applicable permission for automated source access.
const reply=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"}});
const MAX=2000000;
function selectRtf(rows,book){const prefix="nwt_"+String(book).padStart(2,"0")+"_";const matches=(Array.isArray(rows)?rows:[]).filter(t=>{const url=t.file?.url;return Number(t.booknum)===book&&typeof url==="string"&&/^https:\/\/(?:[a-z0-9-]+\.)*jw-cdn\.org\/[a-z0-9/_-]+\/nwt_\d{2}_[a-z0-9]+_T\.rtf$/i.test(url)&&url.split("/").pop().startsWith(prefix)&&Number(t.filesize)>0&&Number(t.filesize)<=2097152;});return matches.length===1?matches[0].file.url:null;}
function audioLayout(rows,book,chapter){const tracks=(Array.isArray(rows)?rows:[]).filter(t=>Number(t.booknum)===book&&Number(t.track)>0),matches=tracks.filter(t=>Number(t.track)===chapter);if(matches.length!==1)return null;const t=matches[0],m=t.markers;if(Number(m?.bibleBookNumber)!==book||Number(m?.bibleBookChapter)!==chapter)return null;const count=bibleText.count(m.markers);if(!count)return null;const chapters=tracks.map(t=>Number(t.track)).sort((a,b)=>a-b);if(chapters.some((n,i)=>n!==i+1))return null;return {count,chapters:chapters.length};}
function chapterRows(rows,chapter,chapters){const headings=[];for(let i=0;i<rows.length;i++){const t=rows[i].text;const m=/^((?:[1-3]\s+)?[\p{L}][\p{L}\p{M} .’'-]{0,65})\s+([1-9]\d{0,2})$/u.exec(t);if(m)headings.push({i,label:m[1].toLocaleLowerCase("pt-BR"),n:Number(m[2])});}
 const candidates=[];for(let j=0;j<headings.length;j++){const h=headings[j];if(h.n!==chapter||!/^1(?:\s|[“‘])/u.test(rows[h.i+1]?.text||""))continue;const next=headings[j+1],prev=headings[j-1];if(chapter>1&&(!prev||prev.n!==chapter-1||prev.label!==h.label||!/^1(?:\s|[“‘])/u.test(rows[prev.i+1]?.text||"")))continue;if(chapter<chapters&&(!next||next.n!==chapter+1||next.label!==h.label||!/^1(?:\s|[“‘])/u.test(rows[next.i+1]?.text||"")))continue;if(chapter===chapters&&next)continue;const end=next?next.i:rows.length;if(end<=h.i+1)continue;candidates.push(rows.slice(h.i+1,end));}return candidates.length===1?candidates[0]:null;}
function splitChapter(rows,count){if(!rows?.length||!Number.isInteger(count)||count<1||count>176)return null;const text=rows.map(x=>x.text).join("\n").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"");if(text.length>150000)return null;const candidates=Array.from({length:count+1},()=>[]);for(const m of text.matchAll(/(^|\s)([1-9]\d{0,2})(?=\s|[“‘])/gu)){const n=Number(m[2]);if(n<=count)candidates[n].push({start:m.index+m[1].length,end:m.index+m[0].length});}if(candidates[1].length===0||candidates[1][0].start!==0)return null;
 // Count valid complete paths, capped at two. Reject ambiguous numbering rather than guessing.
 const valid=t=>{const s=t.trim();return s.length>0&&s.length<=3500&&/\p{L}/u.test(s);};const memo=new Map();function walk(n,pos){const k=n+":"+pos;if(memo.has(k))return memo.get(k);const current=candidates[n][pos];let result={ways:0,path:null};if(n===count){if(valid(text.slice(current.end)))result={ways:1,path:[current]};}else for(let i=0;i<candidates[n+1].length;i++){const next=candidates[n+1][i];if(next.start<=current.end||!valid(text.slice(current.end,next.start)))continue;const rest=walk(n+1,i);if(!rest.ways)continue;result={ways:Math.min(2,result.ways+rest.ways),path:result.ways===0&&rest.ways===1?[current,...rest.path]:null};if(result.ways>1)break;}memo.set(k,result);return result;}
 const result=walk(1,0);if(result.ways!==1)return null;return result.path.map((m,i)=>({number:i+1,text:text.slice(m.end,result.path[i+1]?.start??text.length).replace(/\s+/g," ").trim()}));}
const RTF_BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&langwritten=T&output=json&pub=nwt&txtCMSLang=T&booknum=";
async function readBounded(response,max){if(!response.ok||!response.body||Number(response.headers.get("Content-Length"))>max){if(response.body)await response.body.cancel();throw Error("SOURCE_HTTP_"+response.status);}const reader=response.body.getReader(),parts=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max)throw Error("SOURCE_SIZE");parts.push(value);}const out=new Uint8Array(n);let off=0;for(const p of parts){out.set(p,off);off+=p.byteLength;}return out;}finally{await reader.cancel().catch(()=>{});}}
async function readRtfChapter(book,chapter,first,last,signal){const get=(url)=>fetch(url,{signal,redirect:"manual"}),catalog=async(format)=>JSON.parse(new TextDecoder().decode(await readBounded(await get(RTF_BASE+book+"&fileformat="+format),4000000)));
 const rtf=await catalog("RTF"),url=selectRtf(rtf?.files?.T?.RTF,book);
 if(!url)throw Error("RTF_NOT_MAPPED");
 const bytes=await readBounded(await get(url),2097152);
 const rows=rtfRows(bytes.buffer,false,true);
 const parsed=bibleText.structured(rows,chapter);
 if(parsed&&last<=parsed.verses.length)return parsed.verses.slice(first-1,last);
 // Older files without verse formatting still need independent bounds.
 const mp3=await catalog("MP3"),layout=audioLayout(mp3?.files?.T?.MP3,book,chapter);
 if(!layout||last>layout.count)throw Error("AUDIO_LAYOUT");
 const body=chapterRows(bibleText.unmark(rows),chapter,layout.chapters);
 if(!body)throw Error("CHAPTER_BOUNDARY");
 const verses=splitChapter(body,layout.count);
 if(!verses)throw Error("VERSE_BOUNDARY");
 return verses.slice(first-1,last);
}

function selectNotesRtf(rows,book){const prefix="nwt_"+String(book).padStart(2,"0")+"_";const matches=(Array.isArray(rows)?rows:[]).filter(t=>{const u=t.file?.url;return Number(t.booknum)===book&&typeof u==="string"&&/^https:\/\/(?:[a-z0-9-]+\.)*jw-cdn\.org\/[a-z0-9/_-]+\/nwt_\d{2}_[a-z0-9]+_s-ftn_T\.rtf$/i.test(u)&&u.split("/").pop().startsWith(prefix)&&Number(t.filesize)>0&&Number(t.filesize)<=2097152;});return matches.length===1?matches[0].file.url:null;}
function noteMap(verses,plainRows,extendedRows){
 const clean=s=>s.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g,"");
 const plain=plainRows.map(r=>r.text).join("\n"),extended=extendedRows.map(r=>r.text).join("\n");if(plainRows.length!==extendedRows.length||plain.length>150000||extended.length>180000||/[\[\]]/.test(plain))return null;
 const base=clean(plain),notes=[],parts=[];let pos=0,depth=0,start=0,offset=0;
 for(let i=0;i<extended.length;i++){const c=extended[i];if(c==="["){if(depth===0){start=i+1;offset=pos;}depth++;if(depth>8)return null;continue;}if(c==="]"){if(depth===0)return null;depth--;if(depth===0){const t=extended.slice(start,i).replace(/\s+/g," ").trim();if(!t||t.length>1500||notes.length>=500)return null;notes.push({offset,text:t});}continue;}if(depth===0){const t=clean(c);parts.push(t);pos+=t.length;}}
 if(depth||parts.join("")!==base)return null;
 let cursor=0;const boundaries=verses.map(v=>{const start=cursor;cursor+=String(v.number).length+clean(v.text).length;return {start,end:cursor,number:v.number};});
 if(verses.map(v=>String(v.number)+clean(v.text)).join("")!==base)return null;
 const map={};for(const n of notes){const v=boundaries.find(b=>n.offset>b.start+String(b.number).length&&n.offset<=b.end);if(!v)return null;(map[v.number]??=[]).push(n.text);}return map;
}
export async function readTranslationNotes(book,chapter,verse,signal){
 const get=url=>fetch(url,{signal,redirect:"manual"}),catalog=async format=>JSON.parse(new TextDecoder().decode(await readBounded(await get(RTF_BASE+book+"&fileformat="+format),4000000)));
 const [rtf,mp3]=await Promise.all([catalog("RTF"),catalog("MP3")]),rows=rtf?.files?.T?.RTF,normal=selectRtf(rows,book),extended=selectNotesRtf(rows,book),layout=audioLayout(mp3?.files?.T?.MP3,book,chapter);
 if(!normal||!extended||!layout||verse>layout.count)throw Error("NOTES_SOURCE");
 const [a,b]=await Promise.all([normal,extended].map(async (url,i)=>rtfRows((await readBounded(await get(url),2097152)).buffer,false,i===0)));
 const tagged=bibleText.structured(a,chapter);
 const plain=tagged?.plain||chapterRows(bibleText.unmark(a),chapter,layout.chapters),extra=chapterRows(b,chapter,layout.chapters);if(!plain||!extra)throw Error("NOTES_CHAPTER");
 const verses=tagged?.verses||splitChapter(plain,layout.count);if(!verses)throw Error("NOTES_VERSES");
 const map=noteMap(verses,plain,extra);if(!map)throw Error("NOTES_ALIGNMENT");
 return (map[verse]||[]).slice(0,20);
}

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
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000),attempts=[];
 try{try{const verses=await readRtfChapter(book,chapter,first,last,ctrl.signal);return reply({book,chapter,first,last,verses,edition:"nwt",sourceFormat:"RTF",parserVersion:3});}catch(e){attempts.push({edition:"nwt-rtf",stage:String(e.message||"RTF_ERROR").slice(0,80)});}for(const edition of ["nwtsty","nwt"]){try{const r=await fetch("https://wol.jw.org/pt/wol/b/r5/lp-t/"+edition+"/"+book+"/"+chapter,{redirect:"manual",signal:ctrl.signal,headers:{Accept:"text/html"}});
 if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>MAX){if(r.body)await r.body.cancel();attempts.push({edition,status:r.status,stage:"source"});continue;}
 const result=await extract(r,book,chapter,first,last);attempts.push({edition,status:r.status,stage:"parse",found:result.rows.length,missing:result.missing,format:result.format});if(!result.missing.length)return reply({book,chapter,first,last,verses:result.rows,edition,parserVersion:2});}
 catch(e){attempts.push({edition,stage:ctrl.signal.aborted?"timeout":"parse-error"});if(ctrl.signal.aborted)break;}}
 return reply({error:"Não foi possível identificar todos os versículos oficiais. Tente novamente.",code:"VERSE_LOOKUP",parserVersion:3,attempts},422);
 }finally{clearTimeout(timer);}
}
