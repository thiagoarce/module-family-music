import {get,plain,attr} from "./meeting-sync.js";

// Resolve only workbook references selected from the weekly calendar.
export function lessonKind(label){
 if(/^lmd\s+lição\s+\d+\s+ponto\s+\d+/i.test(label))return "lmd";
 if(/^th\s+lição\s+\d+/i.test(label))return "th";
 if(/^(?:wcg\s+)?(?:introdução da seção|linha do tempo)/i.test(label))return "wcg";
 return "";
}
export function lessonRows(html,kind,hash,label){
 const article=/<article\b([^>]*)>([\s\S]*?)<\/article>/i.exec(html);
 if(!article||!["th","lmd","wcg"].includes(kind)||!attr(article[1],"class").split(/\s+/).includes("pub-"+kind))return [];
 const range=/^#h=(\d+):0-(\d+):0$/.exec(hash);
 if(kind==="lmd"&&!range)return [];
 const rows=[];
 const body=article[2].replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi,function(row,content){
  const cells=Array.from(content.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi));
  if(cells.length!==2)return row;
  return "<p"+cells[0][1]+">"+cells[0][2]+" — "+cells[1][2]+"</p>";
 });
 for(const m of body.matchAll(/<(p|h[1-4])\b([^>]*)>([\s\S]*?)<\/\1>/gi)){
  const id=Number(attr(m[2],"data-pid"));
  if(!id||range&&(id<+range[1]||id>=+range[2]))continue;
  const text=plain(m[3]).replace(/\s+([,.;?!])/g,"$1");
  if(text)rows.push({heading:m[1]!=="p",text});
 }
 if(kind==="lmd"&&/^\d+/.exec(rows[0]?.text)?.[0]!==/ponto\s+(\d+)/i.exec(label)?.[1])return [];
 if(rows.length>120||rows.reduce((n,r)=>n+r.text.length,0)>35000)return [];
 return rows;
}
export async function lesson(week,part,index){
 const link=week?.midweek.parts.find(x=>x.number===part)?.links?.[index];
 const kind=link&&lessonKind(link.label);
 if(!kind||!/^https:\/\/wol\.jw\.org\/pt\/wol\/pc\/r5\/lp-t\/\d+\/\d+\/\d+$/.test(link.url))return [];
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch(link.url,{signal:controller.signal,redirect:"manual"});
  if(r.body)await r.body.cancel();
  if(r.status<300||r.status>399)return [];
  const dest=new URL(r.headers.get("Location"),link.url);
  if(dest.origin!=="https://wol.jw.org"||!/^\/pt\/wol\/d\/r5\/lp-t\/\d{7,10}$/.test(dest.pathname))return [];
  return lessonRows(await get(dest.origin+dest.pathname,controller.signal),kind,dest.hash,link.label);
 }finally{clearTimeout(timer);}
}
