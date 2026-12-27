(function(root){
"use strict";
var lenses=[
 [/subiam rápido um monte|escudeiro/i,"1 Samuel 14:6–7","Observe as duas respostas. Como Jonatã mostrou confiança em Jeová e como o escudeiro mostrou que apoiava Jonatã?"],
 [/fugitivo|deserto de zife/i,"1 Samuel 23:16–18","Jonatã foi até Davi. Que diferença faz tomar a iniciativa quando alguém está isolado?"],
 [/davi ficou arrasado|lamento por jonatã/i,"2 Samuel 1:25–26","Que palavras de Davi ajudam a entender o que ele mais valorizava em Jonatã?"],
 [/jonatã.*(?:manto|roupa|espada|arco)|davi.*golias/i,"1 Samuel 18:1–4","O que os presentes de Jonatã poderiam significar para Davi? O que você ofereceria a um amigo que está assumindo uma responsabilidade nova?"],
 [/daniel 1:8|daniel.*(?:alimento|comida|contaminar|iguarias)/i,"Daniel 1:8–12","Daniel já havia tomado uma decisão, mas ainda pediu permissão e propôs uma experiência. Em que situação poderíamos combinar firmeza com tato?"],
 [/daniel.*(?:judá|jerusalém|babilônia)/i,"Daniel 1:3–7","O que os jovens perderam ao sair de casa? Que escolhas ainda estavam ao alcance deles?"],
 [/eclesiastes 4:|cordão triplo/i,"Eclesiastes 4:9–12","O escritor fala de cair, sentir frio e sofrer um ataque. Como um amigo pode ajudar de um jeito diferente em cada situação?"],
 [/jonatã|saul/i,"1 Samuel 19:4–6","Ao defender Davi, Jonatã lembrou a Saul o que o próprio rei tinha visto. Como esse jeito de argumentar ajudou a preservar o respeito entre pai e filho?"],
 [/gigante|golias/i,"1 Samuel 17:34–37","Que experiências anteriores ajudaram Davi a enfrentar uma situação nova? Que experiência você recordaria numa hora parecida?"],
 [/daniel.*(?:\borar\b|oração|segredo|sonho)|pedissem misericórdia/i,"Daniel 2:17–19","Observe a sequência. Daniel explicou o problema aos amigos antes de receber a resposta. O que isso sugere sobre pedir ajuda?"],
 [/cova dos leões|daniel.*decreto/i,"Daniel 6:10","Que detalhe mostra que Daniel já tinha uma rotina de oração antes da crise? Como se constrói essa confiança?"],
 [/amizade|amigos?/i,"Provérbios 17:17","Compare o que o provérbio diz sobre o dia a dia e sobre a aflição. Que gesto de amizade seria possível hoje?"],
 [/ezequiel|soberano senhor/i,"Ezequiel 36:22–23","De quem é a reputação que está em jogo? Como isso muda a maneira de entender a promessa feita ao povo?"],
 [/texto diário|meditar|meditação/i,"Salmo 1:2–3","Que parte da comparação com a árvore indica que os resultados levam tempo? Como isso influencia sua leitura diária?"],
 [/coragem|medo/i,"Salmo 56:3–4","Em que momento o salmista decide confiar em Deus? Como essa sequência pode ajudar alguém que ainda sente medo?"]
];
function passages(text){
 var formatted=FamilyDailyReader.format(text).replace(/\b(Primeir[oa]|Segund[oa]|Terceir[oa])\s+/gi,function(_,word){
  return ({p:1,s:2,t:3})[word[0].toLowerCase()]+" ";
 });
 var refs=[],seen=new Set();
 // Carry the book and chapter across lists in the Portuguese reading edition.
 formatted.replace(/((?:[123] )?[A-Za-zÀ-ÿ.]+)\s+(\d{1,3}):((?:\d{1,3}(?:\s*(?:a\b|[-–—])\s*\d{1,3})?)(?:\s*[,;]\s*(?:\d{1,3}:)?\d{1,3}(?:\s*(?:a\b|[-–—])\s*\d{1,3})?)*)/gi,function(_,name,chapter,list){
  list.split(/[,;]/).forEach(function(part){
   var pair=part.trim().split(":");
   if(pair.length>1)chapter=pair.shift();
   var range=pair[0].split(/a|[-–—]/),last=Number(range[1]||range[0]);
   if(last>176)return;
   for(var first=Number(range[0]);first<=last&&refs.length<40;first+=10){
    var end=Math.min(first+9,last);
    var hit=FamilyStudyAudio.references(name+" "+chapter+":"+first+(end>first?"-"+end:""))[0];
    if(!hit||seen.has(hit.ref.label))continue;
    seen.add(hit.ref.label);
    hit.ref.label=hit.ref.label.replace(/^(\d )([a-z])/,function(_,n,c){return n+c.toUpperCase();});
    refs.push(hit.ref);
   }
  });
 });
 return refs;
}
function explore(text,context,used){
 var refs=passages(text);
 var lens=lenses.find(function(row){return (!used||!used.has(row[2]))&&row[0].test(FamilyDailyReader.format(text));});
 if(!lens&&!refs.length&&context)lens=lenses.find(function(row){return (!used||!used.has(row[2]))&&row[0].test(context);});
 if(lens&&used)used.add(lens[2]);
 var extra=lens&&passages(lens[1])[0];
 var prompt=lens?lens[2]:refs.length?"Leia "+refs[0].label+" no contexto. A quem se dirigem essas palavras? Qual detalhe ajuda a explicar a ideia do parágrafo?":"Como você explicaria esta ideia a alguém que está passando por uma situação parecida? Pense em um exemplo da sua família.";
 if(extra&&refs.some(function(ref){return ref.book===extra.book&&ref.chapter===extra.chapter&&ref.first===extra.first&&ref.last===extra.last;}))extra=null;
 return {refs:refs,extra:extra,prompt:prompt};
}
function create(actions){
 var id=function(k){return document.getElementById(k);};
 var panel=id("explore-panel"),open=id("explore-open"),entries=[],pos=0,returnTo=null;
 var watch=false,context=null,lastStudy=null,lastParagraph=null;
 function current(){
  if(panel.hidden||!watch&&!id("prep-stage").contains(panel))return null;
  return {number:entries[pos].number,position:pos+1,total:entries.length};
 }
 function photos(){
  var point=current();
  if(point)actions.images(point.number);
 }
 function refresh(ctx){
  var session=actions.session(),track=ctx.sync&&ctx.sync.audio&&ctx.sync.audio.track;
  if(!current()||ctx!==context||!session||!track||!ctx.source)return;
  applyClips(entries,FamilyStudyCues.match(ctx.source.doc,session.blocks,track,root.FamilyStudyTimings));
 }
 function applyClips(pending,found){
  if(panel.hidden||entries!==pending)return;
  entries.forEach(function(entry){entry.clip=found.find(function(c){return c.block===entry.block;});});
  if(entries[pos].clip&&id("explore-play").hidden){id("explore-play").hidden=false;id("explore-status").textContent="";}
 }
 function leave(){if(watch)actions.exit();else close(true);}
 function close(restore){
  if(panel.hidden)return;
  panel.hidden=true;actions.stop();context=null;entries=[];
  if(restore&&returnTo)returnTo.focus();
 }
 function refButton(ref,caption){
  var btn=document.createElement("button");btn.className="nav-button";btn.textContent=caption+ref.label;btn.readerRef=ref.label;
  btn.onclick=function(){actions.bible(ref,btn);};id("explore-refs").appendChild(btn);
 }
 function fit(){
  var text=id("explore-text");
  text.style.fontSize="";
  if(panel.hidden||!id("prep-stage").contains(panel)||innerWidth<=760)return;
  var size=parseFloat(getComputedStyle(text).fontSize),min=Math.max(18,Math.floor(size*.84));
  while(text.scrollHeight>text.clientHeight+1&&size>min){
   size=Math.max(min,size-1);text.style.fontSize=size+"px";
  }
  text.classList.toggle("more-below",text.scrollHeight>text.clientHeight+1);
 }
 window.addEventListener("resize",function(){if(!panel.hidden)fit();});
 function draw(){
  var item=entries[pos],guide=item.guide;
  id("explore-title").textContent=watch?item.title:item.label;
  id("explore-jump").value=String(pos);
  id("explore-question").hidden=!watch;
  id("explore-question").textContent=item.question;
  id("explore-images").textContent="";
  photos();
  if(id("prep-stage").contains(panel))actions.highlight(item.number);
  id("explore-body").textContent=FamilyDailyReader.format(item.text);
  id("explore-text").scrollTop=0;
  panel.querySelector(".explore-side").scrollTop=0;
  panel.querySelector(".explore-content").scrollTop=0;
  id("explore-thought").textContent=guide.prompt;
  id("explore-refs").textContent="";
  guide.refs.forEach(function(ref){refButton(ref,"");});
  if(guide.extra)refButton(guide.extra,"Compare · ");
  id("explore-help").hidden=!guide.refs.length&&!guide.extra;
  id("explore-play").hidden=!item.clip;
  id("explore-status").textContent=item.clip?"":"Sem marcação individual confirmada para este trecho.";
  id("explore-count").textContent=(pos+1)+" / "+entries.length;
  requestAnimationFrame(fit);
  id("explore-prev").disabled=pos===0;id("explore-next").disabled=pos===entries.length-1;
 }
 function move(step){
  if(!entries[pos+step])return;
  actions.stop();pos+=step;actions.go(entries[pos].group);draw();
  if(document.activeElement.disabled||document.activeElement===id("explore-play")&&id("explore-play").hidden||!panel.contains(document.activeElement)&&!id("prep-stage").contains(panel))id("explore-text").focus();
 }
 id("explore-jump").onchange=function(){move(Number(this.value)-pos);};
 id("explore-full").onclick=function(){lastStudy=context;lastParagraph=entries[pos].number;close(false);actions.full();};
 open.onclick=function(){var session=actions.session();start(session&&session.context===lastStudy?lastParagraph:null);};
 function start(number){
  var session=actions.session();
  if(!session)return;
  actions.stop();entries=[];var used=new Set();
  var ctx=session.context,source=ctx.source||{},book=ctx.kind==="congregation";
  watch=ctx.kind==="watchtower";context=ctx;
  var jump=id("explore-jump");jump.textContent="";jump.hidden=!watch&&!session.inline;
  id("explore-full").hidden=!watch;
  id("explore-close").textContent=watch?"Sair ×":"Voltar ×";
  var title=source.title||session.title;
  var track=book?ctx.chapterAudio:ctx.sync&&ctx.sync.audio&&ctx.sync.audio.track;
  var clips=FamilyStudyCues.match(source.doc,session.blocks,track,root.FamilyStudyTimings);
  session.study.groups.forEach(function(group,i){
   var end=group.end||(session.study.groups[i+1] && session.study.groups[i+1].question)||session.blocks.length;
   var indices=book?[]:group.paragraphs.filter(function(n){return n>=0;});
   if(!indices.length)for(var n=group.question+(watch?1:0);n<end;n++){
    if(session.blocks[n].kind!=="h"&&!(session.blocks[n].text||"").startsWith("[Imagem"))indices.push(n);
   }
   indices.forEach(function(index,j){
    var clip=clips.find(function(c){return c.block===index;});
    var label=book?group.label:"Parágrafo "+(group.first+j);
    var text=session.blocks[index].text,guide=explore(text,i===0?source.title||session.title:"",used);
    var offset=book?j:group.paragraphs.indexOf(index);
    var paragraph=group.first+(offset<0?0:offset);
    var question=watch?FamilyDailyReader.format(session.blocks[group.question].text):"";
    if(watch||session.inline){
     var option=document.createElement("option");
     option.value=String(entries.length);option.textContent=book?(entries.length+1)+" · "+label:offset<0?group.label:"Parágrafo "+paragraph;jump.appendChild(option);
     passages(question).forEach(function(ref){
      if(!guide.refs.some(function(r){return r.label===ref.label;}))guide.refs.push(ref);
      if(guide.extra&&guide.extra.label===ref.label)guide.extra=null;
     });
    }
    entries.push({question:question,title:title,number:paragraph,block:index,text:text,group:i,label:label,clip:clip,guide:guide});
   });
  });
  if(!entries.length)return;
  pos=Math.max(0,entries.findIndex(function(entry){return entry.group===session.index;}));
  var requested=entries.findIndex(function(entry){return entry.number===number&&entry.group===session.index;});
  if(requested>=0)pos=requested;
  if(!book&&!track&&source.doc){
   var pending=entries;
   FamilyStudyAudio.load("meeting",{doc:source.doc}).then(function(tracks){
    if(panel.hidden||entries!==pending)return;
    var found=FamilyStudyCues.match(source.doc,session.blocks,tracks[0],root.FamilyStudyTimings);
    applyClips(pending,found);
   }).catch(function(){});
  }
  returnTo=open;panel.hidden=false;draw();
  if(!session.inline)(entries[pos].clip?id("explore-play"):id("explore-text")).focus();
 };
 id("explore-prev").onclick=function(){move(-1);};
 id("explore-next").onclick=function(){move(1);};
 id("explore-close").onclick=leave;
 id("explore-play").onclick=function(){actions.play(entries[pos].clip);};
 document.addEventListener("keydown",function(e){
  if(panel.hidden||!id("epub-photo").hidden||!id("epub-bible-dialog").hidden||!id("epub-research-dialog").hidden)return;
  var k=e.keyCode;
  if(id("prep-stage").contains(panel)){
   if(!panel.contains(e.target)||!id("prep-screen").hidden)return;
   if([27,461,10009].indexOf(k)>=0){e.preventDefault();e.stopImmediatePropagation();id(watch?"prep-watchtower":"prep-midweek").focus();return;}
   if(k===38&&e.target===id("explore-play")){
    e.preventDefault();e.stopImmediatePropagation();id("explore-text").focus();return;
   }
   if(k===40&&(e.target===id("explore-play")||e.target===id("explore-text")&&e.target.scrollTop+e.target.clientHeight>=e.target.scrollHeight-1)){
    e.preventDefault();e.stopImmediatePropagation();
    (panel.querySelector("#explore-refs button,#explore-images button")||panel.querySelector(".explore-side")).focus();return;
   }
   if((e.target===id("explore-play")||e.target===id("explore-text"))&&(k===37||k===39)){
    e.preventDefault();e.stopImmediatePropagation();move(k===37?-1:1);return;
   }
   if(k===13&&e.target===id("explore-text")&&!id("explore-play").hidden){
    e.preventDefault();e.stopImmediatePropagation();id("explore-play").click();return;
   }
  }
  if((k===38||k===40)&&(e.target===id("explore-text")||e.target.classList&&e.target.classList.contains("explore-side"))){
   var box=e.target,limit=box.scrollHeight-box.clientHeight;
   if(k===38?box.scrollTop>1:box.scrollTop<limit-1){
    e.preventDefault();e.stopImmediatePropagation();box.scrollTop+=(k===38?-1:1)*box.clientHeight*.75;return;
   }
  }
  if([27,461,10009].indexOf(k)>=0){e.preventDefault();e.stopImmediatePropagation();leave();}
  else if(e.target===id("explore-text")&&(k===37||k===39)){
   e.preventDefault();e.stopImmediatePropagation();move(k===37?-1:1);
  }
 },true);
 function jump(number){
  var i=entries.findIndex(function(entry){return entry.number===number;});
  if(i<0)return false;
  if(i!==pos)move(i-pos);
  return true;
 }
 return {close:close,start:start,current:current,photos:photos,refresh:refresh,jump:jump};
}
root.FamilyExplore={create:create,explore:explore,passages:passages};
})(window);
