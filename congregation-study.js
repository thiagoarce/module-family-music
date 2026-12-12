(function(root){"use strict";
function norm(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[:.]$/,"").trim();}
function source(url){return typeof url==="string"&&/^https:\/\/wol\.jw\.org\/pt\/wol\/(?:d\/r5\/lp-t\/\d{7,10}|pc\/r5\/lp-t\/\d{7,10}\/\d{1,4}\/\d{1,4})(?:#[\w=-]+)?$/.test(url);}
function image(url){return typeof url==="string"&&/^https:\/\/wol\.jw\.org\/pt\/wol\/mp\/r5\/lp-t\/[a-z0-9]{2,10}\/20\d{2}\/\d{1,6}$/.test(url);}
function plan(blocks){var groups=[],roles=blocks.map(function(){return null;}),label="Leitura do capítulo",start=0,count=0,reading=true;
 function add(end){if(end<=start)return;var i=groups.length;groups.push({question:start,end:end,first:i+1,last:i+1,label:label+(reading?" · "+(i+1):""),reading:reading,paragraphs:[]});start=end;count=0;}
 for(var i=0;i<blocks.length;i++){var b=blocks[i],t=norm(b.text),heading=/^(leia o relato na biblia|para considerar|analise mais a fundo|medite no que aprendeu|pense no quadro completo|aprenda mais)$/.test(t);
 if(heading){add(i);reading=false;label=b.text.replace(/:$/,"");continue;}
 if(reading){if(count>=2)add(i);count++;}
 else if(count&&(/\?/.test(b.text)||count>=2)){add(i);count++;}
 else count++;
 }add(blocks.length);groups.forEach(function(g,i){if(!g.reading)roles[g.question]={type:"question",group:i};});return {groups:groups,roles:roles,congregation:true};}
async function load(week,key){var r=await fetch("/api/congregation-study?week="+encodeURIComponent(week),{method:"POST",headers:{Authorization:"Bearer "+key},cache:"no-store",credentials:"omit"}),d=await r.json();if(!r.ok){var e=Error(d.error||"Estudo indisponível.");e.source=source(d.source)?d.source:"";throw e;}
 if(d.week!==week||!Number.isInteger(d.doc)||!source(d.source)||typeof d.title!=="string"||!Array.isArray(d.blocks)||d.blocks.length<5||d.blocks.length>200||d.blocks.some(function(b){return !b||typeof b.text!=="string"||!["p","h"].includes(b.kind)||b.text.length>8000;})||d.blocks.reduce(function(n,b){return n+b.text.length;},0)>60000)throw Error("Material incompatível.");
 var p=plan(d.blocks);if(!p.groups.length)throw Error("Estrutura não reconhecida.");var photos=(Array.isArray(d.images)?d.images:[]).filter(function(x){return x&&image(x.url)&&Number.isInteger(x.block)&&x.block>=0&&x.block<d.blocks.length;}).map(function(x){var i=p.groups.findIndex(function(g){return x.block>=g.question&&x.block<g.end;});return {url:x.url,label:"Imagem",paragraph:i+1,last:i+1};}).filter(function(x){return x.paragraph>0;});
 var audio=d.audio&&root.FamilyStudyAudio.validClip(d.audio,3600)&&d.audio.start===0?d.audio:null;
 return {id:"congregation-"+week+"-"+d.doc,title:d.title,year:0,sections:[{title:d.title,blocks:d.blocks.map(function(b){return {kind:b.kind,text:b.text,links:(Array.isArray(b.links)?b.links:[]).filter(function(l){return l&&source(l.url)&&typeof l.label==="string";}).slice(0,10)};})}],meetingContext:{week:week,kind:"congregation",source:{doc:d.doc,title:d.title,url:d.source},sync:{doc:d.doc,images:photos},chapterAudio:audio},position:0,scroll:0};}
 root.FamilyCongregationStudy={plan:plan,load:load,safeSource:source};
})(window);