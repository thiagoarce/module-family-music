import {get, safe} from "./meeting-sync.js";
import {rtfRows} from "./study-rtf.js";
const catalogURL="https://b.jw-cdn.org/apis/pub-media/GETPUBMEDIALINKS?alllangs=0&fileformat=RTF,MP3&langwritten=T&output=json&txtCMSLang=T&pub=";

export function assignedBook(workbook){
 const part=workbook?.parts.find(p=>/^estudo bíblico de congregação$/i.test(p.title));
 const ref=part?.ref||"";
 const chapter=/^wcg\s+(?:introdução da seção \d+,\s*linha do tempo e\s+)?cap\.\s*(\d{1,3})$/i.exec(ref);
 if(chapter)return {pub:"wcg",number:+chapter[1],ref,workbook:workbook.doc};
 const book=/^gwt livro (\d{1,2})\b/i.exec(ref);
 if(!book)return null;
 const range=/§{1,2}\s*(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?/.exec(ref);
 const first=range?+range[1]:0,last=range?+(range[2]||range[1]):0;
 if(range&&(!first||last<first||last>60))return null;
 const boxes=[...ref.matchAll(/\b(\d{1,2}-[A-Z])\b/g)].map(m=>m[1]);
 const named=/quadro\s+“([^”]{1,90})”/i.exec(ref);
 if(named)boxes.push(named[1]);
 if(!range&&!boxes.length)return null;
 return {pub:"gwt",number:+book[1],first,last,boxes,ref,workbook:workbook.doc};
}

function question(text){
 const m=/^Pergunta\s+(\d{1,2})(?:\s*(?:a|[-–—])\s*(\d{1,2}))?\.\s+(.+)/i.exec(text);
 return m?{first:+m[1],last:+(m[2]||m[1]),text:m[3]}:null;
}
function cleaned(text){
 return text.replace(/(?:\s*\[(?:Fim do quadro\.?|Quadro|Imagem:)\]\s*)/gi," ").replace(/[\uE000-\uF8FF]/g,"").trim();
}
export function bookBlocks(rows,study){
 const blocks=[];
 if(study.pub==="wcg"){
  if(!new RegExp("^Capítulo "+study.number+"\\b","i").test(rows[0]?.text||""))return [];
  for(const row of rows.slice(1)){
   const text=cleaned(row.text);
   if(!text||/^[“”]?\d{4,}$/.test(text))continue;
   const kind=/^(?:leia o relato na bíblia|para considerar|analise mais a fundo|medite no que aprendeu|pense no quadro completo|aprenda mais)[:.]?$/i.test(text)?"h":row.kind;
   blocks.push({kind,text});
  }
  return blocks;
 }
 if(!new RegExp("^Livro Bíblico Número "+study.number+"\\b","i").test(rows[0]?.text||""))return [];
 const boxes=new Set(study.boxes),selected=new Set(),foundBoxes=new Set();
 let takeParagraph=false,takeBox=false,inBox=false;
 for(const row of rows.slice(1)){
  const text=cleaned(row.text),q=question(text),start=/^\[Quadro\]\s*/i.test(row.text),end=/\[Fim do quadro\.?\]/i.test(row.text);
  if(q){
   if(q.first<study.first&&q.last>=study.first||q.first<=study.last&&q.last>study.last)return [];
   takeParagraph=!!study.first&&q.first>=study.first&&q.last<=study.last;
   if(takeParagraph){
    for(let n=q.first;n<=q.last;n++)selected.add(n);
    blocks.push({kind:"p",text:q.text,question:true,label:"§ "+q.first+(q.last===q.first?"":"–"+q.last)});
   }
   continue;
  }
  if(start){
   inBox=true;takeBox=boxes.has(text);
   if(takeBox){foundBoxes.add(text);blocks.push({kind:"h",text:/^\d+-[A-Z]$/.test(text)?"Quadro "+text:text,studyBox:true});}
  }else if(text&&(inBox?takeBox:takeParagraph)){
   blocks.push({kind:"p",text});
  }
  if(end){takeBox=false;inBox=false;}
 }
 return selected.size===(study.first?study.last-study.first+1:0)&&foundBoxes.size===boxes.size?blocks:[];
}

export async function catalogBook(study,signal){
 const data=JSON.parse(await get(catalogURL+study.pub,signal)),files=data?.files?.T||{};
 const heading=new RegExp(study.pub==="wcg"?"^capítulo "+study.number+"\\b":"^livro bíblico (?:número|n\\.º) "+study.number+"\\b","i");
 const names=new RegExp("^"+study.pub+"_T_\\d{2,3}\\.rtf$");
 const rows=(files.RTF||[]).filter(x=>heading.test(x.title||"")&&safe(x.file?.url,".rtf")&&names.test(new URL(x.file.url).pathname.split("/").pop()));
 if(rows.length!==1)return null;
 const file=await fetch(rows[0].file.url,{redirect:"manual",signal});
 if(!file.ok||!file.body||Number(file.headers.get("Content-Length"))>1200000){
  if(file.body)await file.body.cancel();
  return null;
 }
 const reader=file.body.getReader(),chunks=[];
 let length=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   length+=value.byteLength;if(length>1200000)return null;
   chunks.push(value);
  }
 }finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(length);
 let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
 const blocks=bookBlocks(rtfRows(bytes,true),study);
 if(!blocks.length||blocks.length>200||blocks.some(x=>x.text.length>8000)||blocks.reduce((n,x)=>n+x.text.length,0)>60000)return null;
 const recordings=(files.MP3||[]).filter(x=>heading.test(x.title||"")&&Number(x.docid)>0);
 const track=recordings.length===1?recordings[0]:null;
 const doc=Number(track?.docid);
 if(!Number.isInteger(doc)||doc<1000000||doc>9999999999)return null;
 const url=safe(track.file?.url,".mp3"),end=Number(track.duration);
 const audio=study.pub==="wcg"&&url&&end>=1&&end<=3600?{url,start:0,end,label:"Gravação oficial do capítulo"}:null;
 return {doc,title:rows[0].title,blocks,images:[],audio,source:"https://wol.jw.org/pt/wol/d/r5/lp-t/"+doc};
}
