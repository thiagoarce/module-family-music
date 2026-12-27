// The Portuguese NWT RTF uses a separate formatting run for each verse number.
// Both the private endpoint and the local reader use the same validation.
(function(root){
 "use strict";
 function structured(rows,chapter){
  if(!Array.isArray(rows)||!Number.isInteger(chapter)||chapter<1)return null;
  const heads=[];
  for(let i=0;i<rows.length;i++){
   const m=/^Capítulo ([1-9]\d{0,2})$/iu.exec(rows[i].text);
   if(m&&/^\ue0001(?:\s|[“‘])/.test(rows[i+1]?.text||""))heads.push({i,n:+m[1]});
  }
  // Ignore the table of contents, which has the same chapter titles.
  if(!heads.length||heads.length>150||heads.some((h,i)=>h.n!==i+1)||chapter>heads.length)return null;
  const body=rows.slice(heads[chapter-1].i+1,heads[chapter]?.i);
  if(body.some(row=>/^Capítulo \d+$/iu.test(row.text)))return null;
  const text=body.map(r=>r.text).join("\n").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"");
  if(text.length>150000||!text.startsWith("\ue000"))return null;
  const parts=text.slice(1).split("\ue000"),verses=[];
  if(parts.length>176)return null;
  for(const part of parts){
   const m=/^([1-9]\d{0,2})(?=\s|[“‘])/.exec(part);
   if(!m||+m[1]!==verses.length+1)return null;
   const value=part.slice(m[0].length).replace(/\s+/g," ").trim();
   if(!/\p{L}/u.test(value)||value.length>3500)return null;
   verses.push({number:+m[1],text:value});
  }
  return {verses,chapters:heads.length,plain:unmark(body)};
 }
 function unmark(rows){return rows.map(row=>({text:row.text.replace(/\ue000/g,"")}));}
 function count(markers){
  if(!Array.isArray(markers))return 0;
  const ids=markers.map(m=>m.verseNumber).filter(n=>Number.isInteger(n)&&n>0);
  if(ids[0]!==1||ids.some((n,i)=>n>176||i>0&&n<=ids[i-1]))return 0;
  return ids[ids.length-1];
 }
 const api={structured,unmark,count};
 if(typeof module!=="undefined")module.exports=api;else root.FamilyBibleText=api;
})(this);
