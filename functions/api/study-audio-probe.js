// Fixed public metadata diagnostic: Matthew 19 and Watchtower study article 2025241.
// No media files downloaded or altered. No publication text returned.
const BASE="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?";
function shape(m){if(m==null)return {type:"absent"};if(typeof m==="string"){if(m.length<200000&&/^\s*[\[{]/.test(m)){try{return shape(JSON.parse(m));}catch{}}return {type:"string",length:m.length};}if(typeof m!=="object")return {type:typeof m};const groups=Array.isArray(m)?[["markers",m]]:Object.entries(m).filter(([k,v])=>Array.isArray(v));return {type:Array.isArray(m)?"array":"object",keys:Array.isArray(m)?[]:Object.keys(m).slice(0,25),arrays:groups.slice(0,8).map(([name,rows])=>({name,count:rows.length,samples:rows.slice(0,15).map(x=>x&&typeof x==="object"?{keys:Object.keys(x).slice(0,20),numbers:Object.fromEntries(Object.entries(x).filter(([k,v])=>typeof v==="number"&&Number.isFinite(v)).slice(0,20)),ids:Object.fromEntries(Object.entries(x).filter(([k,v])=>/^(label|type|name|id|paragraph|paragraphNumber|verse|start|duration|end)$/i.test(k)&&typeof v==="string"&&/^[\w .:#-]{1,45}$/.test(v)).slice(0,12))}:typeof x)}))};}
function audio(u){try{const p=new URL(u);return p.protocol==="https:"&&!p.port&&!p.username&&!p.password&&(p.hostname==="jw-cdn.org"||p.hostname.endsWith(".jw-cdn.org"))&&/\.mp3$/i.test(p.pathname)?p.href:null;}catch{return null;}}

const formats="PDF,EPUB,JWPUB,RTF,TXT,BRL,BES,DAISY,UPDATEPKG";
function requestQuery(format,output,params){return "alllangs=0&fileformat="+format+"&langwritten=T&output="+output+"&"+params+"&txtCMSLang=T";}
function safeError(e){return String(e?.message||e||"unknown").replace(/https?:\/\/\S+/g,"[url]").slice(0,140);}

function seconds(value){if(typeof value!=="string"||!/^\d{2,}:[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(value))return null;const [h,m,s]=value.split(":").map(Number);return h*3600+m*60+s;}
function intervals(t,bible,verse=6){const rows=t?.markers?.markers;if(!Array.isArray(rows))return {count:0,valid:0,intervals:[]};const out=[];for(const m of rows){const id=bible?m.verseNumber:m.mepsParagraphId,start=seconds(m.startTime),duration=seconds(m.duration);if(!Number.isInteger(id)||id<1||start===null||duration===null||duration<=0||start+duration>Number(t.duration)+1)continue;out.push({id,start:Number(start.toFixed(3)),duration:Number(duration.toFixed(3)),end:Number((start+duration).toFixed(3))});}return {count:rows.length,valid:out.length,intervals:bible?out.filter(x=>x.id===verse):out};}

async function inspect(query,mode,control=false){
 const result={mode,stage:"fetch"};
 try{
  // Match the previously successful RTF catalog request. Report redirects, never follow an arbitrary destination.
  let r=await fetch(BASE+query,{redirect:"manual",headers:{Accept:"application/json"},cf:{cacheEverything:true,cacheTtl:3600}});
  result.status=r.status;result.contentType=r.headers.get("Content-Type");
  if(r.status>=300&&r.status<400){result.stage="redirect";let p;try{p=new URL(r.headers.get("Location"),BASE);}catch{}if(p)result.redirectHost=p.hostname;if(r.body)await r.body.cancel();return result;}
  if(!r.ok){if(r.body)await r.body.cancel();return result;}
  result.stage="body";const raw=await r.text();result.bodyLength=raw.length;
  result.stage="json";let data;try{data=JSON.parse(raw.replace(/^\uFEFF/,""));}catch(e){result.error=safeError(e);result.bodyType=/^\s*</.test(raw)?"html-or-xml":/^\s*[\[{]/.test(raw)?"json-like":"other";return result;}
  result.keys=Object.keys(data||{}).slice(0,20);result.languages=Object.keys(data?.files||{}).slice(0,20);result.formats=Object.keys(data?.files?.T||{}).slice(0,20);
  if(control){result.stage="complete";result.trackCount=Array.isArray(data?.files?.T?.RTF)?data.files.T.RTF.length:0;return result;}
  result.stage="metadata";const rows=data?.files?.T?.MP3,tracks=Array.isArray(rows)?rows:[],bible=mode.startsWith("bible"),dec11=mode.endsWith("dec11"),selected=tracks.filter(t=>bible?Number(t.track)===(dec11?55:19)&&Number(t.booknum)===(dec11?23:40):Number(t.docid)===(dec11?2025291:2025241));
  result.trackCount=tracks.length;result.matches=selected.slice(0,3).map(t=>({title:String(t.title||"").slice(0,100),docid:t.docid??null,booknum:t.booknum??null,track:t.track??null,duration:t.duration??null,officialAudio:audio(t.file?.url),markerShape:shape(t.markers),timing:intervals(t,bible,dec11?7:6),fields:Object.keys(t).slice(0,50)}));
  result.trackInfo=tracks.slice(0,35).map(t=>({docid:t.docid??null,booknum:t.booknum??null,track:t.track??null,markers:t.markers==null?"absent":Array.isArray(t.markers)?"array":typeof t.markers}));
  result.stage="complete";return result;
 }catch(e){result.error=safeError(e);return result;}
}
export async function onRequestGet({request}){
 const params=new URL(request.url).searchParams,compact=params.get("compact")==="1",dec11=params.get("case")==="dec11";if(params.get("case")==="dec12"){const x=await fetch(BASE+requestQuery("MP3","json","docid=2024360"),{redirect:"manual"});if(!x.ok)return Response.json({status:x.status,doc:2024360});const d=await x.json(),tracks=(d?.files?.T?.MP3||[]).filter(t=>Number(t.docid)===2024360);return Response.json({doc:2024360,tracks:tracks.map(t=>({duration:t.duration,timing:intervals(t,false)}))},{headers:{"Cache-Control":"no-store"}});}
 const tests=dec11?[["article-dec11","MP3","json","docid=2025291"],["bible-dec11","MP3","json","pub=nwt&booknum=23"]]:compact?[["article-json","MP3","json","docid=2025241"],["bible-nwt-json","MP3","json","pub=nwt&booknum=40"]]:[
 ["rtf-control",formats,"html","pub=es26",true],
 ["issue-html","MP3","html","pub=w&issue=202501"],
 ["issue-json","MP3","json","pub=w&issue=202501"],
 ["article-json","MP3","json","docid=2025241"],
 ["bible-nwt-json","MP3","json","pub=nwt&booknum=40"],
 ["bible-nwtsty-json","MP3","json","pub=nwtsty&booknum=40"],
 ["bible-nwt-html","MP3","html","pub=nwt&booknum=40&track=19"]
 ];
 let results=await Promise.all(tests.map(([mode,format,output,params,control])=>inspect(requestQuery(format,output,params),mode,control)));
 if(compact)results=results.map(r=>({mode:r.mode,stage:r.stage,status:r.status,error:r.error,matches:r.matches?.map(t=>({title:t.title,docid:t.docid,booknum:t.booknum,track:t.track,duration:t.duration,officialAudio:t.officialAudio,timing:t.timing}))}));
 return Response.json({probeVersion:4,article:dec11?2025291:2025241,bible:dec11?"Isaías 55:7":"Mateus 19:6",language:"T",results},{headers:{"Cache-Control":"no-store","Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff"}});
}
