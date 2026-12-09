// Public download-link service only; never proxy or store audio/video bytes.
const collections = [
 ["osg","clips",true],["pkon","children",true],["pksjj","children",true],
 ["sjjm","vocals",true],["sjjc","vocals",false],["sjji","instrumental",false],
 ["imc","international",false],["gnjst1","soundtrack",false],
 ["gnjst2","soundtrack",false],["gnjst3","soundtrack",false],
 ["cywst","soundtrack",false],["snv","vocals",false]
];
const languages = {"pt-BR":"T",en:"E",es:"S",it:"I",fr:"F",ja:"J",ko:"KO",de:"X","bzs":"LSB"};
function safeMedia(u) {
 try {const p=new URL(u);return p.protocol==="https:" && (p.hostname==="jw-cdn.org"||p.hostname.endsWith(".jw-cdn.org")) ? p.href : "";}catch{return "";}
}
// Use image references supplied by the official catalog only.
function officialImage(obj){
 const direct=[obj?.imageUrl,obj?.thumbnailUrl,obj?.thumbnail?.url,obj?.image?.url,obj?.image,obj?.thumbnail,obj?.images?.wss?.md,obj?.images?.wss?.sm,obj?.images?.lsr?.md,obj?.images?.lsr?.sm,obj?.images?.sqr?.md,obj?.images?.sqr?.sm];
 return direct.map(safeMedia).find(Boolean)||"";
}
function isDescribed(f) {
 const names=[f.title,f.label,f.file?.url,f.file?.name,f.filename,f.audioTrack?.type].filter(Boolean).join(" ");
 return f.audioDescription===true||f.isAudioDescription===true||f.isAudioDescribed===true||
 /audio[\s_-]*descri|audiodescri|descri[cç][aã]o[\s_-]*(?:de[\s_-]*)?[aá]udio|descri[cç][oõ]es[\s_-]*[aá]udio|audiodescripci|descripci[oó]n[\s_-]*de[\s_-]*audio|audiodeskription|audiodescrizione|audiodescription/i.test(names)||
 /(?:^|[_-])(?:ad|audiodesc)(?=[_.-]|$)/i.test(String(f.file?.url||"").split("?")[0].split("/").pop());
}
// The convention video publications also contain talks and other material.
// Accept only explicit music-presentation titles; never guess track numbers.
function conventionMusicTitle(title){
 const t=String(title||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[–—]/g,"-");
 return /(?:music[-\s]+video\s+presentation|musical\s+presentation|apresentacao\s+(?:de\s+)?(?:video\s+)?musical|programa\s+musical|apresentacao\s+musical\s+em\s+video|video[-\s]+musical|music[-\s]+presentation)/.test(t);
}
function parse(data,pub,category,lang,code) {
 const files=data.files?.[code]||{};
 const map=new Map();
 for(const fmt of ["MP3","MP4"]){
  for(const f of Array.isArray(files[fmt])?files[fmt]:[]){
   const u=safeMedia(f.file?.url);
   if(!u||f.subtitled||!f.title)continue;
   if(category==="conventions"&&(fmt!=="MP4"||!conventionMusicTitle(f.title)))continue;
   const number=Number(f.track);
   const key=number>0?String(number):f.docid>0?"doc-"+f.docid:"title-"+f.title;
   const described=isDescribed(f);const id="jw:"+pub+":"+key+(described?":ad":"");
   let t=map.get(id);
   if(!t){t={id,title:String(f.title),category,language:lang,audioUrl:"",videoUrl:"",date:"",tags:[],audioDescription:described,height:0,videoSources:{}};map.set(id,t);}
   const image=officialImage(f);if(image&&!t.imageUrl)t.imageUrl=image;
   const date=String(f.file?.modifiedDatetime||"").slice(0,10);
   if(date>t.date)t.date=date;
   if(fmt==="MP3"&&!t.audioUrl)t.audioUrl=u;
   if(fmt==="MP4"){
    const caption=safeMedia(f.subtitles?.url);
    if(caption&&!t.subtitleUrl){t.subtitleUrl=caption;t.captionDuration=Number(f.duration)||0;}
    const height=Number(f.frameHeight)||parseInt(f.label,10)||0;
    if([240,360,480,720,1080,1440,2160].includes(height)&&!t.videoSources[height])t.videoSources[height]=u;
    const rank=h=>h===480?10000:h===720?9000:h===360?8000:h<=720?1000+h:500;
    if(!t.videoUrl||rank(height)>rank(t.height)){t.videoUrl=u;t.height=height;}
   }
  }
 }
 return [...map.values()].map(({height,...t})=>({...t,videoHeight:height}));
}
async function getCollection(entry,lang,code){
 const [pub,cat,video]=entry;
 if(code==="LSB"&&!video)return [];
 const endpoint=new URL("https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS");
 endpoint.search=new URLSearchParams({alllangs:"0",fileformat:cat==="conventions"?"MP4":code==="LSB"?"MP4,M4V":video?"MP3,AAC,M4V,MP4,3GP":"MP3,AAC",langwritten:code,output:"html",pub,txtCMSLang:code}).toString();
 const response=await fetch(endpoint,{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:21600}});
 if(response.status===404)return [];
 if(!response.ok)throw Error("HTTP "+response.status);
 return parse(await response.json(),pub,cat,lang,code);
}
// Discover the official music-video category and explicitly named convention subcategories.
async function conventionFallback(lang,code){
 const root="https://b.jw-cdn.org/apis/mediator/v1/categories/"+code+"/";
 async function get(k){const r=await fetch(root+encodeURIComponent(k)+"?detailed=1",{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});if(!r.ok)throw Error("HTTP "+r.status);return (await r.json()).category||{};}
 const c=await get("VODMusicVideos"),groups=(c.subcategories||[]).filter(g=>g.key&&(/convention|congress/i.test(g.key+" "+g.name+" "+g.title))).slice(0,4);
 const sections=[c];for(const g of groups){try{sections.push(await get(g.key));}catch{}}
 const out=[];
 for(const section of sections)for(const m of section.media||[]){
  const k=String(m.languageAgnosticNaturalKey||"");const title=String(m.title||"");
  if(!k||!conventionMusicTitle(title)||!(/jwbcov|co-r\d|wpc|convention|congresso/i.test(k+" "+title)||groups.some(g=>g.key===section.key)))continue;
  const files=(m.files||[]).filter(f=>!f.subtitled&&safeMedia(f.progressiveDownloadURL)&&/\.mp4(?:\?|$)/i.test(f.progressiveDownloadURL));
  const fs=files.map(f=>({title,track:1,frameHeight:f.frameHeight,label:f.label,subtitles:f.subtitles,file:{url:f.progressiveDownloadURL,modifiedDatetime:m.firstPublished}}));
  if(fs.length){const rows=parse({files:{[code]:{MP4:fs}}},"convention-"+k,"conventions",lang,code);for(const t of rows){t.imageUrl=officialImage(m)||t.imageUrl||"";out.push(t);}}
 }
 return out;
}
// Enrich existing tracks using exact video URLs, or a unique matching title.
async function enrichMusicImages(tracks,code){
 const base="https://b.jw-cdn.org/apis/mediator/v1/categories/"+code+"/";
 const rootKeys=["VODMusicVideos","VODChildren"];
 const sections=[];
 async function get(k){const r=await fetch(base+encodeURIComponent(k)+"?detailed=1",{headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:21600}});if(!r.ok)throw Error("HTTP "+r.status);return (await r.json()).category||{};}
 const roots=await Promise.allSettled(rootKeys.map(get));
 for(const r of roots)if(r.status==="fulfilled")sections.push(r.value);
 const children=[...new Set(sections.flatMap(c=>(c.subcategories||[]).filter(g=>typeof g.key==="string"&&/music|song|cantic|sing|caleb/i.test(g.key+" "+g.name)).map(g=>g.key)))].slice(0,5);
 const subs=await Promise.allSettled(children.map(get));for(const r of subs)if(r.status==="fulfilled")sections.push(r.value);
 const byUrl=new Map(),byTitle=new Map(),ambiguous=new Set();
 const norm=t=>String(t||"").trim().toLowerCase().replace(/\s+/g," ");
 const mediaPath=u=>{try{const p=new URL(u);return p.pathname.split("/").pop().replace(/_r\d+p\.mp4$/i,".mp4");}catch{return "";}};
 for(const c of sections)for(const m of c.media||[]){const image=officialImage(m);if(!image)continue;
  for(const f of m.files||[]){const k=mediaPath(f.progressiveDownloadURL);if(k)byUrl.set(k,image);}
  const title=norm(m.title);if(title){if(byTitle.has(title)&&byTitle.get(title)!==image)ambiguous.add(title);else byTitle.set(title,image);}
 }
 for(const t of tracks){if(t.imageUrl||!t.videoUrl)continue;const k=mediaPath(t.videoUrl),title=norm(t.title);t.imageUrl=byUrl.get(k)||(!ambiguous.has(title)?byTitle.get(title):"")||"";}
}
// A single official publication lookup, no arbitrary URLs or title guessing.
async function musicCaptionLookup(id,lang,code){
 const m=/^jw:(osg|pkon|pksjj|sjjm):([1-9]\d{0,5})$/.exec(id||"");
 if(!m||code==="LSB")return Response.json({error:"Música não suportada para correspondência de legendas."},{status:400});
 const entry=collections.find(x=>x[0]===m[1]);
 try{const tracks=await getCollection(entry,lang,code),t=tracks.find(t=>t.id===id&&t.language===lang&&t.videoUrl&&t.subtitleUrl);
 return Response.json({id,language:lang,subtitleUrl:t?safeMedia(t.subtitleUrl):"",duration:t?Number(t.captionDuration)||0:0},{headers:{"Cache-Control":"public, max-age=900"}});
 }catch(e){return Response.json({error:"Legenda indisponível."},{status:502,headers:{"Cache-Control":"no-store"}});}
}
export async function onRequestGet({request}){
 const params=new URL(request.url).searchParams,lang=params.get("lang")||"pt-BR";
 const code=Object.hasOwn(languages,lang)?languages[lang]:null;
 if(!code)return Response.json({error:"Idioma não suportado."},{status:400});
 if(params.has("captionId"))return musicCaptionLookup(params.get("captionId"),lang,code);
 const tracks=[],errors=[];
 const conventionYears=[2020,2021,2022,2023,2024,2025,2026];
 const requested=["T","LSB","E"].includes(code)?collections.concat(conventionYears.map(y=>["jwbcov"+String(y).slice(-2),"conventions",true])):collections;
 // Small batches avoid bursts; no crawler, no arbitrary URLs.
 for(let i=0;i<requested.length;i+=3){
  await Promise.all(requested.slice(i,i+3).map(async entry=>{
   try{tracks.push(...await getCollection(entry,lang,code));}
   catch(e){errors.push({collection:entry[0],message:String(e.message||e)});}
  }));
 }
 if(["T","LSB","E"].includes(code)&&!tracks.some(t=>t.category==="conventions")){try{tracks.push(...await conventionFallback(lang,code));}catch(e){errors.push({collection:"convention-music",message:String(e.message||e)});}}
 // Artwork is optional: a failed image lookup must not break playback or mark the catalog partial.
 if(["T","LSB","E"].includes(code))try{await enrichMusicImages(tracks,code);}catch{}
 return Response.json({tracks,errors,language:lang,source:"https://www.jw.org/pt/biblioteca/musicas-canticos/"},{status:tracks.length?200:502,headers:{"Cache-Control":errors.length?"no-store":"public, max-age=3600"}});
}
