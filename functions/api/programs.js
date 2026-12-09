// Public video references only. No media proxy or storage.
const base="https://b.jw-cdn.org/apis/mediator/v1/categories/";
const categories={morning:"VODPgmEvtMorningWorship",broadcast:"VODStudio",movies:"VODMovies",experiences:"VODIntExp"};
const languages={en:"E","pt-BR":"T",es:"S",it:"I",fr:"F",de:"X"};
function safe(u){try{const p=new URL(u);return p.protocol==="https:"&&(p.hostname==="jw-cdn.org"||p.hostname.endsWith(".jw-cdn.org"))?p.href:"";}catch{return "";}}
function videoFiles(m){return (Array.isArray(m.files)?m.files:[]).filter(f=>!f.subtitled&&safe(f.progressiveDownloadURL)&&(/\.mp4(?:\?|$)/i.test(f.progressiveDownloadURL)||String(f.mimetype||"").includes("video/mp4")));
}
function pick(m){const files=videoFiles(m);
 const rank=f=>{const h=Number(f.frameHeight)||parseInt(f.label,10)||0;return h===480?10000:h===720?9000:h===360?8000:h<=720?1000+h:500;};
 return files.sort((a,b)=>rank(b)-rank(a))[0];}
function videoHeight(f){return Number(f.frameHeight)||parseInt(f.label,10)||0;}
function videoSources(m){const out={};for(const f of videoFiles(m)){const h=videoHeight(f);if([240,360,480,720,1080,1440,2160].includes(h)&&!out[h])out[h]=safe(f.progressiveDownloadURL);}return out;}
function key(m){return typeof m.languageAgnosticNaturalKey==="string"?m.languageAgnosticNaturalKey:"";}
function duration(m,f){return Number(f?.duration||m.duration)||0;}
function subtitle(m){for(const f of (Array.isArray(m.files)?m.files:[])){if(!f.subtitled&&safe(f.subtitles?.url))return {url:safe(f.subtitles.url),duration:duration(m,f)};}return null;}
function mapItems(media,translated,lang,group,captionLang="pt-BR",captionMedia=translated){
 const pt=new Map(translated.filter(m=>key(m)).map(m=>[key(m),m]));
 const requested=new Map(captionMedia.filter(m=>key(m)).map(m=>[key(m),m]));
 const seen=new Set(),out=[];
 for(const m of media){const k=key(m),f=pick(m);if(!k||!f||seen.has(k)||m.type==="audio")continue;seen.add(k);
 const other=pt.get(k),d=duration(m,f),sources={};
 function add(code,item){const cap=item&&subtitle(item);if(cap&&(code===lang||(d>0&&cap.duration>0&&Math.abs(d-cap.duration)<=2)))sources[code]=cap.url;}
 add(lang,m);add("pt-BR",other);if(captionLang!=="off")add(captionLang,requested.get(k));
 const chosen=captionLang==="off"?"":sources[captionLang]||"";
 out.push({id:"program:"+k,title:String(other?.title||m.title||""),originalTitle:String(m.title||""),category:"programs",group,language:lang,videoUrl:safe(f.progressiveDownloadURL),videoHeight:videoHeight(f),videoSources:videoSources(m),audioUrl:"",subtitleUrl:chosen,subtitleLanguage:chosen?captionLang:"",subtitleSources:sources,captionRequested:captionLang,duration:d,date:String(m.firstPublished||"").slice(0,10),imageUrl:safe(m.images?.wss?.sm||m.images?.wss?.md||m.images?.lsr?.sm||m.images?.lsr?.md),captionMatched:!!chosen});
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date));
}
async function get(code,cat){const r=await fetch(base+code+"/"+encodeURIComponent(cat)+"?detailed=1",{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:1800}});if(!r.ok)throw Error("HTTP "+r.status);const d=await r.json();if(!d.category)throw Error("Categoria indisponível");return d.category;}
async function collection(code,cat){const root=await get(code,cat);const items=Array.isArray(root.media)?root.media.slice():[];const children=(Array.isArray(root.subcategories)?root.subcategories:[]).filter(c=>typeof c.key==="string").slice(0,8);let partial=false;
 if(!items.length&&children.length){for(let i=0;i<children.length;i+=4){const batch=await Promise.allSettled(children.slice(i,i+4).map(c=>get(code,c.key)));for(const r of batch){if(r.status==="fulfilled"){items.push(...(r.value.media||[]));}else partial=true;}}}
 return {items,partial};}
export async function onRequestGet({request}){const p=new URL(request.url).searchParams,group=p.get("group")||"morning",lang=p.get("lang")||"en",caption=p.get("caption")||"pt-BR";if(!Object.hasOwn(categories,group)||!Object.hasOwn(languages,lang)||(caption!=="off"&&!Object.hasOwn(languages,caption)))return Response.json({error:"Seleção inválida"},{status:400});
 try{
 const jobs=new Map();function getLang(l){if(!jobs.has(l))jobs.set(l,collection(languages[l],categories[group]));return jobs.get(l);}
 const videoJob=getLang(lang),ptJob=getLang("pt-BR").catch(()=>null),capJob=caption==="off"?Promise.resolve(null):getLang(caption).catch(()=>null);
 const [video,pt,cap]=await Promise.all([videoJob,ptJob,capJob]);
 const tracks=mapItems(video.items,pt?.items||[],lang,group,caption,cap?.items||[]);
 const partial=video.partial||!!pt?.partial||!!cap?.partial||!pt||(!cap&&caption!=="off");return Response.json({tracks,partial,language:lang,caption,group},{headers:{"Cache-Control":partial?"no-store":"public, max-age=900"}});
 }catch(e){return Response.json({error:String(e.message||e)},{status:502,headers:{"Cache-Control":"no-store"}});}
}
