(function(root){"use strict";
function norm(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[:.]$/,"").trim();}
function source(url){return typeof url==="string"&&/^https:\/\/wol\.jw\.org\/pt\/wol\/(?:d\/r5\/lp-t\/\d{7,10}|pc\/r5\/lp-t\/\d{7,10}\/\d{1,4}\/\d{1,4})(?:#[\w=-]+)?$/.test(url);}
function image(url){return typeof url==="string"&&/^https:\/\/wol\.jw\.org\/pt\/wol\/mp\/r5\/lp-t\/[a-z0-9]{2,10}\/20\d{2}\/\d{1,6}$/.test(url);}
function plan(blocks){
 var groups=[],roles=blocks.map(function(){return null;});
 var start=0,reading=true,label="Leitura",category="",question=-1,count=0;
 function add(end){
  if(end<=start)return;
  var index=groups.length;
  groups.push({question:start,end:end,first:index+1,last:index+1,label:label,reading:reading,paragraphs:[]});
  if(question>=0){
   roles[question]={type:"question",group:index};
   for(var j=question+1;j<end;j++)roles[j]={type:"paragraph",group:index};
  }
  start=end;count=0;question=-1;
 }
 for(var i=0;i<blocks.length;i++){
  var block=blocks[i],text=norm(block.text);
  var heading=/^(leia o relato na biblia|para considerar|analise mais a fundo|medite no que aprendeu|pense no quadro completo|aprenda mais)$/.test(text);
  var numbered=!reading&&/^\d{1,2}\.[\s\S]*\?/.test(block.text);
  var consideration=!reading&&i>0&&norm(blocks[i-1].text)==="para considerar"&&/\?/.test(block.text);
  if(block.question||numbered||consideration){
   if(!(i===start+1&&blocks[start].kind==="h"&&!blocks[start].studyBox))add(i);
   var number=/^(\d{1,2})\./.exec(block.text);
   label=block.label||(number?"Pergunta "+number[1]:category||"Pergunta "+(groups.length+1));
   reading=false;question=i;
  }else if(heading||block.studyBox){
   add(i);category=block.text.replace(/:$/,"");label=category;reading=false;question=-1;
  }else if(reading&&count>=2){
   add(i);label="Leitura "+(groups.length+1);
  }
  count++;
 }
 add(blocks.length);
 return {groups:groups,roles:roles,congregation:true};
}
async function load(week,key){var r=await fetch("/api/congregation-study?week="+encodeURIComponent(week),{method:"POST",headers:{Authorization:"Bearer "+key},cache:"no-store",credentials:"omit"}),d=await r.json();if(!r.ok){var e=Error(d.error||"Estudo indisponível.");e.source=source(d.source)?d.source:"";throw e;}
 if(d.week!==week||!Number.isInteger(d.doc)||!source(d.source)||typeof d.title!=="string"||!Array.isArray(d.blocks)||d.blocks.length<1||d.blocks.length>200||d.blocks.some(function(b){return !b||typeof b.text!=="string"||!["p","h"].includes(b.kind)||b.text.length>8000;})||d.blocks.reduce(function(n,b){return n+b.text.length;},0)>60000)throw Error("Material incompatível.");
 var p=plan(d.blocks);if(!p.groups.length)throw Error("Estrutura não reconhecida.");var photos=(Array.isArray(d.images)?d.images:[]).filter(function(x){return x&&image(x.url)&&Number.isInteger(x.block)&&x.block>=0&&x.block<d.blocks.length;}).map(function(x){var i=p.groups.findIndex(function(g){return x.block>=g.question&&x.block<g.end;});return {url:x.url,label:"Imagem",paragraph:i+1,last:i+1};}).filter(function(x){return x.paragraph>0;});
 var audio=d.audio&&root.FamilyStudyAudio.validClip(d.audio,3600)&&d.audio.start===0?d.audio:null;
 return {id:"congregation-"+week+"-"+d.doc,title:d.title,year:0,privateReading:true,sections:[{title:d.title,blocks:d.blocks.map(function(b){return {kind:b.kind,text:b.text,question:b.question===true,studyBox:b.studyBox===true,label:typeof b.label==="string"?b.label.slice(0,45):"",links:(Array.isArray(b.links)?b.links:[]).filter(function(l){return l&&source(l.url)&&typeof l.label==="string";}).slice(0,10)};})}],meetingContext:{week:week,kind:"congregation",source:{doc:d.doc,title:d.title,url:d.source},sync:{doc:d.doc,images:photos},chapterAudio:audio},position:0,scroll:0};}
 // Recognize a reference only inside its own numbered workbook part.
 function reference(blocks,pub){
  var text=norm(blocks.map(function(b){return b.text;}).join(" ")).replace(/[\u200b-\u200f\u2060\ufeff]/g,"").replace(/\s+/g," ");
  var matches=pub==="th"?Array.from(text.matchAll(/\bth\s+licao\s+(\d{1,3})\b/g)):Array.from(text.matchAll(/\bwcg\s+(?:introducao da secao\s+\d+[,\s]*(?:linha do tempo\s+)?(?:e\s+)?)?cap(?:itulo|\.)?\s*(\d{1,3})\b/g));
  if(matches.length!==1||/\b(?:caps|capitulos)\b|\bcap(?:itulo|\.)?\s*\d+\s*(?:[-–—,]|e)\s*(?:cap\.?\s*)?\d+/.test(text))return null;
  return +matches[0][1]||null;
 }
 function local(books,pub,number,week){
  if(!number||!["th","wcg"].includes(pub))return null;
  var hits=[];
  (books||[]).forEach(function(book){
   if(!book||String(book.name||"").toLowerCase()!==pub+"_t.epub"||!Array.isArray(book.sections))return;
   book.sections.forEach(function(section){
    if(!section||!Array.isArray(section.blocks)||section.blocks.length<3)return;
    var headings=section.blocks.slice(0,5).map(function(b){return norm(b.text);});
    var found=headings.some(function(t){
     var m=(pub==="th"?/^licao\s+(\d{1,3})(?:$|[ .:\-–—])/:/^capitulo\s+(\d{1,3})(?:$|[ .:\-–—])/).exec(t);
     return m&&+m[1]===number;
    });
    if(found)hits.push(section);
   });
  });
  if(hits.length!==1)return null;
  var section=hits[0],title=(pub==="th"?"Lição ":"Capítulo ")+number;
  return {id:"local-"+week+"-"+pub+"-"+number,title:title+" · Neste aparelho",year:0,sections:[section],
   meetingContext:{week:week,kind:pub==="th"?"lesson":"congregation",source:null,local:true},position:0,scroll:0};
 }
 root.FamilyCongregationStudy={reference:reference,local:local,plan:plan,load:load,safeSource:source};
})(window);