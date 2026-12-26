// Resolve paragraph metadata from the official catalogue and study issue.
// No persistence, no publication content returned, no arbitrary URLs.
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&langwritten=T&output=json&txtCMSLang=T&";
const MAX=20*1024*1024;
function attr(s,k){const m=new RegExp("(?:^|\\s)"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')","i").exec(s);return m?(m[1]??m[2]):"";}
function plain(s){return s.replace(/<[^>]*>/g," ").replace(/&(?:nbsp|#160|#x[aA]0);/gi," ").replace(/&amp;/gi,"&").replace(/&#(\d+);/g,(_,n)=>+n>0&&+n<65536?String.fromCharCode(+n):"").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();}
function words(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().match(/[a-z]+/g)||[];}
function grams(s,n=6){const a=words(s),out=new Set();for(let i=0;i+n<=a.length;i++)out.add(a.slice(i,i+n).join(" "));return out;}
function safe(raw,ext){try{const u=new URL(raw);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="jw-cdn.org"||u.hostname.endsWith(".jw-cdn.org"))&&u.pathname.toLowerCase().endsWith(ext)?u.href:"";}catch{return "";}}
async function bytes(r,max){if(!r.ok||!r.body||Number(r.headers.get("Content-Length"))>max){if(r.body)await r.body.cancel();throw Error("SOURCE_HTTP_"+r.status);}const rd=r.body.getReader(),parts=[];let n=0;try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>max)throw Error("SOURCE_LIMIT");parts.push(value);}const out=new Uint8Array(n);let pos=0;for(const p of parts){out.set(p,pos);pos+=p.length;}return out;}finally{await rd.cancel().catch(()=>{});}}
function entries(b){const d=new DataView(b.buffer,b.byteOffset,b.byteLength),u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);if(b.length<22||b.length>MAX)throw Error("EPUB_SIZE");let end=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){end=i;break;}if(end<0)throw Error("EPUB_ZIP");const count=u16(end+10),off=u32(end+16),size=u32(end+12);if(u16(end+4)||u16(end+6)||u16(end+8)!==count||count>5000||off+size!==end)throw Error("EPUB_INDEX");const out=[];let p=off,expanded=0;for(let i=0;i<count;i++){if(p+46>end||u32(p)!==0x02014b50)throw Error("EPUB_ENTRY");const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),length=u32(p+24),n=u16(p+28),extra=u16(p+30),comment=u16(p+32),local=u32(p+42);if(p+46+n+extra+comment>end||flags&1||![0,8].includes(method)||length>MAX||compressed>MAX||(expanded+=length)>80*1024*1024)throw Error("EPUB_ENTRY_LIMIT");const name=new TextDecoder().decode(b.subarray(p+46,p+46+n));if(local+30>off||u32(local)!==0x04034b50||u16(local+8)!==method)throw Error("EPUB_LOCAL");const start=local+30+u16(local+26)+u16(local+28);if(start+compressed>off)throw Error("EPUB_LOCAL_LIMIT");out.push({name,method,length,start,compressed});p+=46+n+extra+comment;}if(p!==end)throw Error("EPUB_INDEX_END");return out;}
async function readEntry(b,e){if(e.length>1500000)throw Error("EPUB_CHAPTER_LIMIT");let raw=b.subarray(e.start,e.start+e.compressed);if(e.method===8){const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));raw=await bytes(new Response(stream),1500000);}if(raw.length!==e.length)throw Error("EPUB_ENTRY_LENGTH");return new TextDecoder().decode(raw);}
function article(html){const out=new Map(),all=new Set();let active=null;for(const m of html.matchAll(/<(p|h[1-6])\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)){const a=m[2],inner=m[3],cls=attr(a,"class"),pid=Number(attr(a,"data-pid")||(/^p(\d+)$/.exec(attr(a,"id"))||[])[1]);if(!Number.isInteger(pid)||pid<1||pid>10000)continue;const text=plain(inner);if(!text)continue;if(all.has(pid))return null;all.add(pid);if(m[1].toLowerCase()!=="p"||/\b(?:qu|quEnd|se|sh|caption|figcaption|fn|note|su|si)\b/i.test(cls)){active=null;continue;}
 let num=Number(attr(a,"data-pnum")),implicit=false;
 // EPUB variants use empty anchors, nested strong tags or an explicit paragraph label.
 for(const t of inner.matchAll(/<(?:span|sup|strong)\b([^>]*)>/gi)){
  const n=Number(attr(t[1],"data-pnum"));
  if(n){if(num&&num!==n)return null;num=n;}
 }
 if(!num){
  const mark=/<(?:span|sup)\b[^>]*\bparNum\b[^>]*>\s*(?:<strong>)?(\d{1,2})\b/i.exec(inner);
  if(mark)num=+mark[1];
 }
 if(!num&&/\bsb\b/i.test(cls)){
  const explicit=/^(?:\s*<span\b[^>]*>\s*<\/span>)*\s*<(?:strong|sup)>\s*(\d{1,2})\.?\s*<\/(?:strong|sup)>/i.exec(inner);
  if(explicit)num=+explicit[1];
  else if(!out.size&&!active){num=1;implicit=true;}
 }
 if(num){
  // An explicit first paragraph supersedes an unnumbered introductory block.
  if(num===1&&out.size===1&&out.get(1).implicit)out.clear();
  if(!Number.isInteger(num)||num<1||num>60||out.has(num))return null;
  if(num!==out.size+1)return null;
  active={number:num,ids:[pid],text,implicit};out.set(num,active);continue;
 }
 if(active&&/\b(?:sb|p)\b/.test(cls)&&text.length>10){active.ids.push(pid);active.text+=" "+text;}
 else active=null;
 }return out.size>=2?out:null;}
function selectArticle(items,doc,first,last,sample){
 const daily=grams(sample),matches=[];
 for(const x of items){
  if(doc&&x.doc!==doc)continue;
  const groups=article(x.html);
  if(!groups||!groups.has(first)||!groups.has(last))continue;
  let score=0;
  for(let n=first;n<=last;n++){
   const hits=[...grams(groups.get(n).text)].filter(k=>daily.has(k)).length;
   if(!doc&&hits<2){score=0;break;}
   score+=hits;
  }
  if(doc||score>=4)matches.push({doc:x.doc,groups});
 }
 return matches.length===1?matches[0]:null;
}
function sec(s){if(typeof s!=="string"||!/^\d{2,}:[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(s))return null;const a=s.split(":").map(Number);return a[0]*3600+a[1]*60+a[2];}
function audioClips(t,doc,groups,first,last){const url=safe(t.file?.url,".mp3"),total=Number(t.duration),rows=t.markers?.markers;if(!url||Number(t.docid)!==doc||Number(t.markers?.documentId)!==doc||!Number.isFinite(total)||total<=0||total>3600||!Array.isArray(rows)||rows.length>500)return null;const out=[];let prev=-1;for(let n=first;n<=last;n++){const g=groups.get(n);if(!g)return null;let count=0;for(const id of g.ids){const found=rows.filter(r=>Number(r.mepsParagraphId)===id);if(found.length!==1)return null;const start=sec(found[0].startTime),len=sec(found[0].duration);if(start===null||len===null||len<=0||len>600||start<prev-.01||start+len>total+.1)return null;prev=start+len;out.push({url,start,end:Number(prev.toFixed(3)),id,label:"Parágrafo "+n,paragraph:n});count++;}if(!count)return null;}return out.length<=20?out:null;}
// Some issues have a Portuguese MP3 and an online article, but no EPUB.
// Read just the structure in memory. Links must stay within this month's issue.
const months="janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
async function onlineArticle({issue,doc,page,first,last,sample,signal}){
 const folder="/pt/biblioteca/revistas/sentinela-estudo-"+months[Number(issue.slice(4))-1]+"-"+issue.slice(0,4)+"/";
 const get=async path=>new TextDecoder().decode(await bytes(await fetch("https://www.jw.org"+path,{redirect:"manual",signal}),1500000));
 const listing=await get(folder),links=new Map();
 for(const item of listing.matchAll(/<div\b([^>]*\bdocClass-40\b[^>]*)>\s*(?:<div\b[^>]*>\s*){0,3}<a\b([^>]*)>/gi)){
  const cls=attr(item[1],"class"),id=Number((/\bdocId-(\d{7,9})\b/.exec(cls)||[])[1]);
  if(!id||doc&&id!==doc||!cls.split(/\s+/).includes("iss-"+issue))continue;
  const path=attr(item[2],"href");
  if(attr(item[2],"data-page-id")!=="mid"+id||!path.startsWith(folder)||!/^[-\w%]+\/$/.test(path.slice(folder.length)))continue;
  links.set(id,path);
 }
 if(!links.size||links.size>6)throw Error("ISSUE_INDEX");
 const items=await Promise.all([...links].map(async ([id,path])=>{
  const html=await get(path);
  const tag=/<article\b([^>]*)>([\s\S]*?)<\/article>/i.exec(html);
  if(!tag)throw Error("ARTICLE_HTML");
  const classes=attr(tag[1],"class").split(/\s+/);
  if(!["docId-"+id,"pub-w","iss-"+issue,"ml-T"].every(c=>classes.includes(c)))throw Error("ARTICLE_ID");
  const pages=[...tag[2].matchAll(/<span\b([^>]*)>/gi)].filter(m=>/\bpageNum\b/.test(attr(m[1],"class"))).map(m=>Number(attr(m[1],"data-no")));
  if(!pages.includes(page))return null;
  return {doc:id,html:tag[2]};
 }));
 const selected=selectArticle(items.filter(Boolean),doc,first,last,sample||"");
 if(!selected)throw Error("ARTICLE_PARAGRAPHS");
 return selected;
}

async function epubArticle({issue,doc,first,last,sample},get,catalog){
 const d=await catalog("fileformat=EPUB&pub=w&issue="+issue),rows=d?.files?.T?.EPUB,expected="w_T_"+issue+".epub",hits=(Array.isArray(rows)?rows:[]).filter(t=>{const u=safe(t.file?.url,".epub");return u&&new URL(u).pathname.split("/").pop().toLowerCase()===expected.toLowerCase()&&(t.filesize==null||Number(t.filesize)>0&&Number(t.filesize)<=MAX);});if(hits.length!==1)throw Error("EPUB_CATALOG");const b=await bytes(await get(hits[0].file.url),MAX);if(hits[0].filesize!=null&&b.length!==Number(hits[0].filesize))throw Error("EPUB_SIZE_MISMATCH");const files=entries(b),items=[];let decoded=0;
 // Article IDs are encoded in EPUB XHTML names or explicitly declared on the document.
 for(const e of files){if(!/\.(?:xhtml|html)$/i.test(e.name)||e.length<200||e.length>1500000)continue;const name=e.name.split("/").pop(),id=/(?:^|[^0-9])(\d{7,9})(?=[^0-9]|$)/.exec(name);if(doc&&id&&+id[1]!==doc)continue;if((decoded+=e.length)>8000000)throw Error("EPUB_TEXT_LIMIT");const html=await readEntry(b,e);let found=id?+id[1]:0;{for(const m of html.matchAll(/<(?:body|meta|article)\b([^>]*)>/gi)){const a=m[1],v=attr(a,"data-docid")||attr(a,"data-document-id")||(/^(?:docid|documentid)$/i.test(attr(a,"name"))?attr(a,"content"):"");if(/^\d{7,9}$/.test(v)){if(found&&found!==+v)throw Error("EPUB_DOC_CONFLICT");found=+v;break;}}}if(!found||doc&&found!==doc)continue;items.push({doc:found,html});if(items.length>30)throw Error("EPUB_ARTICLE_LIMIT");}
 const selected=selectArticle(items,doc,first,last,sample||"");if(!selected)throw Error("EPUB_PARAGRAPHS");
 return selected;
}
export async function resolveDailyEpub(options){
 const {issue,doc,first,last,ids,signal}=options;
 const get=u=>fetch(u,{redirect:"manual",signal});
 const catalog=async q=>JSON.parse(new TextDecoder().decode(await bytes(await get(BASE+q),4000000)));
 let selected,sourceFormat;
 if(doc&&ids){
  // Checked against the cited article. These are paragraph IDs, never guessed seconds.
  if(ids.length!==last-first+1||new Set(ids).size!==ids.length)throw Error("ARTICLE_IDS");
  selected={doc,groups:new Map(ids.map((id,i)=>[first+i,{ids:[id]}]))};
  sourceFormat="MP3";
 }else{
  try{
   selected=await epubArticle(options,get,catalog);
   sourceFormat="EPUB";
  }catch(e){
   if(signal?.aborted||!options.page||!["SOURCE_HTTP_404","EPUB_CATALOG"].includes(e.message))throw e;
   selected=await onlineArticle(options);
   sourceFormat="HTML";
  }
 }
 const a=await catalog("fileformat=MP3&docid="+selected.doc);
 if((a.pub!=null&&a.pub!=="w")||(a.issue!=null&&String(a.issue)!==issue))throw Error("AUDIO_ISSUE");
 const tracks=(a?.files?.T?.MP3||[]).filter(t=>Number(t.docid)===selected.doc);if(tracks.length!==1)throw Error("AUDIO_CATALOG");const clips=audioClips(tracks[0],selected.doc,selected.groups,first,last);if(!clips)throw Error("AUDIO_MARKERS");const images=[];
 const image=tracks[0].trackImage?.url;
 if(typeof image==="string"&&new RegExp("^https://cms-imgp\\.jw-cdn\\.org/img/p/"+selected.doc+"/univ/(?:art|wpub)/"+selected.doc+"_univ_(?:cnt_[0-9]+|sqr)_(?:xs|xl)\\.jpg$").test(image)){
  images.push({url:image,label:"Imagem do artigo de origem",paragraph:0});
 }
 return {doc:selected.doc,clips,images,sourceFormat};}
