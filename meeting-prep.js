(function(root){
"use strict";
var topics={
 2026604:{
  11:["Escolhas entre amigos","Como os quatro amigos ajudaram uns aos outros a continuar fiéis?"],
  14:["Uma oração por um amigo","O que podemos fazer quando um amigo pede ajuda?"],
  18:["Quando estamos sozinhos","O que dá forças para continuar fiel quando os amigos estão longe?"]
 },
 2026605:{
  10:["Coragem para o dia","Como a leitura da Bíblia pode nos dar coragem hoje?"],
  18:["Tempo sem distrações","Que ajuste simples nos ajudaria a aproveitar melhor o texto diário?"]
 }
};
var paths={
 book:"M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15",
 jewel:"M3 9l4-5h10l4 5-9 12L3 9h18M9 9l3-5 3 5-3 12z",
 talk:"M4 4h16v12H10l-6 5zM8 8h8M8 12h5",
 play:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 8l6 4-6 4z",
 photo:"M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
 review:"M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m0 4 3 3 5-6"
};
function route(kind,data){
 var rows=[],range=root.FamilyStudyAudio.chapterRange(data.reading||""),parts=data.parts||[];
 function add(icon,name,ref,title,ask,number,pictures,video){
  rows.push({icon:icon,name:name,ref:ref,title:title,ask:ask,number:number,pictures:pictures||[],video:video});
 }
 if(kind==="watchtower"){
  var count=data.paragraphs,images=data.images||[];
  if(Number.isInteger(count)&&count>0&&count<=99){
   for(var n=1;n<=count;n++){
    var pictures=images.filter(function(x){return x.paragraph===n;}).map(function(x){return x.url;});
    var pair=topics[data.doc]&&topics[data.doc][n],label="Parágrafo "+n;
    add(pictures.length?"photo":"book",label,pictures.length?"Com imagem":n+" de "+count,
     pair?pair[0]:label,pair?pair[1]:"Abra o parágrafo para acompanhar a leitura e pesquisar os textos citados.",n,pictures);
   }
  }else{
   add("book","Estudo em família","A Sentinela",data.title||"Estudo de A Sentinela","Abra o estudo para consultar todos os parágrafos.",1);
   images.forEach(function(x,i){
    add("photo","Imagem "+(i+1),"§ "+x.paragraph,"Parágrafo "+x.paragraph,"Que detalhe da imagem ajuda a explicar o ponto do parágrafo?",x.paragraph,[x.url]);
   });
  }
  add("review","Recapitulação","Fim do estudo","O que vamos colocar em prática?","Fechem a revista por um instante. Cada um pode responder a uma pergunta de recapitulação com suas palavras.");
  return rows;
 }
 var reading=parts.find(function(p){return /leitura da bíblia/i.test(p.title);});
 var joias=parts.find(function(p){return /joias espirituais/i.test(p.title);});
 var bible=range?range.name+" "+range.first+(range.last>range.first?"–"+range.last:""):"Leitura da semana";
 add("book","Leitura da Bíblia",bible,bible,"Acompanhem na sua Bíblia. Que versículo você gostaria de compartilhar?",reading&&reading.number);
 rows[0].range=range;
 if(reading&&reading.ref)rows[0].note="Leitura da parte "+reading.number+" · "+reading.ref;
 var first=parts[0];
 add("jewel","Tesouros e joias",joias&&joias.ref||"Palavra de Deus",first?first.title:"Joias espirituais","O que esse trecho ensina sobre Jeová? Marque uma ideia para comentar.",joias&&joias.number||2,first&&first.images);
 var ministry=parts.filter(function(p){return p.area==="ministry";});
 var m=ministry[0];
 function videos(p){
  (p.videos||[]).forEach(function(v){
   var ask=v.key==="pub-osg_16_VIDEO"?"Que bênção do novo mundo você mais espera?":v.key==="pub-jwb-115_7_VIDEO"?"Que vídeo já ajudou sua família? Como você o usaria no ministério?":"Que cena ajuda a responder à pergunta da apostila?";
   add("play",v.title,"Vídeo · Parte "+p.number,p.title,ask,p.number,p.images,v);
  });
 }
 parts.forEach(function(p){
  if(p===m){
   add("talk","Praticar o ministério","Partes "+m.number+"–"+ministry[ministry.length-1].number,"Ensaiem uma conversa","Escolham uma situação da apostila. Um faz o papel do morador e o outro tenta iniciar a conversa.",m.number,ministry.reduce(function(a,x){return a.concat(x.images);},[]));
   rows[rows.length-1].note=ministry.map(function(x){return x.number+". "+x.title;}).join("  ·  ");
  }
  if(/estudo bíblico de congregação/i.test(p.title)){
   add("book","Estudo de congregação","Parte "+p.number,p.ref||p.title,"O que aprendemos sobre Jeová? Em que situação da nossa semana podemos usar essa lição?",p.number,p.images);
   rows[rows.length-1].bookStudy=true;
  }else if(p.area==="life"&&!p.videos.length){
   add("talk",p.title,"Parte "+p.number,"Nossa Vida Cristã","Que situação do dia a dia faz você lembrar deste assunto?",p.number,p.images);
  }
  videos(p);
 });
 if(!parts.length)add("talk","Apostila","Programa da semana","Vida e Ministério","Escolham uma parte na apostila e preparem juntos o que vão dizer.");
 return rows;
}
function create(actions){
 var id=function(k){return document.getElementById(k);};
 var list=id("prep-list"),stage=id("prep-stage"),screen=id("prep-screen"),visual=id("prep-visual");
 var week=null,kind="midweek",data={},rows=[],selected=0,position={},gallery=[],slide=0,player=null,opener=null,pending=false;
 var card=id("worship-meetings-card"),kinds=["midweek","watchtower"];
 function node(parent,tag,text,cls){
  var n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;parent.appendChild(n);return n;
 }
 function button(parent,text,click,cls){var b=node(parent,"button",text,cls);b.onclick=click;return b;}
 function icon(parent,key){
  var svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),p=document.createElementNS(svg.namespaceURI,"path");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");p.setAttribute("d",paths[key]);svg.appendChild(p);parent.appendChild(svg);
 }
 function focus(){var b=list.children[selected]||id("prep-"+kind);b.focus();}
 function picture(parent,url,label){
  var img=node(parent,"img");img.alt=label;img.referrerPolicy="no-referrer";
  img.onerror=function(){img.hidden=true;node(parent,"span","Imagem indisponível. Consulte a publicação oficial.","prep-missing");};
  if(/^https:\/\/wol\.jw\.org\/pt\/wol\/mp\/r5\/lp-t\/(?:mwb|w)\d{2}\/20\d{2}\/\d{1,6}$/.test(url))img.src=url;
  else img.onerror();
 }
 function close(restore){
  if(screen.hidden)return;
  if(player){player.onerror=player.onended=null;player.pause();player.removeAttribute("src");player.load();player=null;}
  screen.hidden=true;visual.textContent="";document.body.classList.remove("prep-full");
  if(restore){if(opener&&document.body.contains(opener))opener.focus();else focus();}
  opener=null;
 }
 function open(trigger){
  opener=trigger;screen.hidden=false;document.body.classList.add("prep-full");id("prep-close").focus();
 }
 function display(index){
  slide=(index+gallery.length)%gallery.length;var item=gallery[slide];
  visual.textContent="";picture(visual,item.url,item.name);
  id("prep-caption").textContent=item.label+"   ·   "+item.name;
  id("prep-back").hidden=id("prep-forward").hidden=gallery.length<2;
  if(selected!==item.row){select(item.row);if(innerWidth<=760)list.children[item.row].scrollIntoView({block:"nearest",inline:"nearest"});}
 }
 function zoom(trigger,index){
  gallery=[];var start=0;
  rows.forEach(function(r,i){r.pictures.forEach(function(url,j){
   if(i===selected&&j===index)start=gallery.length;
   gallery.push({row:i,url:url,name:r.name,label:r.ref});
  });});
  if(gallery.length){open(trigger);display(start);}
 }
 function external(url){
  try{sessionStorage.setItem("fm-prep-return",JSON.stringify({key:week.key,kind:kind,index:selected}));}catch(e){}
  actions.external(url);
 }
 function source(){
  var d=data[kind];return d&&/^\d{7,9}$/.test(d.doc)?"https://wol.jw.org/pt/wol/d/r5/lp-t/"+d.doc:week.url;
 }
 function videoLink(v){return "https://www.jw.org/finder?wtlocale=T&lank="+encodeURIComponent(v.key);}
 function play(trigger,v){
  actions.pause();open(trigger);gallery=[];id("prep-back").hidden=id("prep-forward").hidden=true;
  id("prep-caption").textContent=v.title;
  var notice=node(visual,"p","Abrindo vídeo…"),video=player=node(visual,"video");
  video.controls=true;video.playsInline=true;video.hidden=true;
  function fail(){
   if(player!==video||video.failed)return;video.failed=true;video.hidden=true;
   notice.hidden=false;notice.textContent="Vídeo indisponível no player. ";
   button(notice,"Abrir no JW.org ↗",function(){close(true);external(videoLink(v));}).focus();
  }
  video.onerror=fail;video.onended=function(){close(true);};
  fetch("/api/meeting-media?week="+week.key+"&video="+encodeURIComponent(v.key)).then(function(r){return r.json();}).then(function(d){
   if(player!==video)return;
   if(!/^https:\/\/[a-z0-9.-]+\.jw-cdn\.org\/[^?#]+\.mp4(\?|$)/i.test(d.url))return fail();
   video.src=d.url;notice.hidden=true;video.hidden=false;video.focus();
   var p=video.play();if(p)p.catch(function(){if(player===video)id("prep-caption").textContent="Pressione ▶ para iniciar";});
  }).catch(fail);
 }
 function studyFocus(){
  var target=stage.querySelector("#explore-play:not([hidden]),.prep-actions button");
  if(!target)target=stage.querySelector("#explore-text");
  if(target)target.focus();
 }
 function highlight(number){
  var i=rows.findIndex(function(r){return r.number===number;});
  if(i<0||kind!=="watchtower")return;
  selected=position[kind]=i;
  Array.prototype.forEach.call(list.children,function(b,j){b.setAttribute("aria-pressed",String(j===i));});
  var b=list.children[i];
  if(b&&document.activeElement!==b){
   if(innerWidth<=760)list.scrollLeft=b.offsetLeft-list.firstElementChild.offsetLeft;
   else list.scrollTop=b.offsetTop-list.firstElementChild.offsetTop-list.clientHeight/3;
  }
 }
 function select(i){
  selected=i;position[kind]=i;
  Array.prototype.forEach.call(list.children,function(b,j){b.setAttribute("aria-pressed",String(j===i));});
  var r=rows[i];
  if(kind==="watchtower"&&r.number){
   stage.classList.remove("with-art");
   actions.inline(week,r.number,stage,highlight,function(trigger,j){zoom(trigger,j);});
   return;
  }
  actions.detach();
  stage.textContent="";stage.classList.toggle("with-art",!!r.pictures.length);
  if(r.pictures.length){
   var art=button(stage,"",function(){zoom(art,0);},"prep-art");
   art.setAttribute("aria-label","Ampliar imagem de "+r.name);picture(art,r.pictures[0],r.name);
  }
  var body=node(stage,"div","","prep-body");
  node(body,"small",r.video?r.ref:kind==="watchtower"&&r.pictures.length?r.name:r.name===r.title?r.ref:r.name);
  node(body,"h3",r.video?r.video.title:r.title);
  if(r.note)node(body,"div",r.note,"prep-note");
  node(body,"p",r.video?"Depois do vídeo, conversem. "+r.ask:r.ask);
  var buttons=node(body,"div","","prep-actions");
  if(r.range)for(var c=r.range.first;c<=r.range.last;c++)(function(n){
   button(buttons,"▶︎  Capítulo "+n,function(){actions.chapter(week,r.range,n,this);},"prep-cta");
  })(c);
  if(r.video){
   var local=/^pub-(?:jwb(?:-\d{1,4})?|nwtsv|mwbv|jwbai|jwbcov\d{2})_(?:\d{6}_)?\d{1,4}_VIDEO$/.test(r.video.key);
   button(buttons,local?"▶︎  Assistir":"▶︎  Ver no JW.org ↗︎",function(){if(local)play(this,r.video);else external(videoLink(r.video));},"prep-cta");
  }
  if(r.pictures.length)button(buttons,r.pictures.length>1?"Ver imagens":"Ampliar",function(){zoom(this,0);},r.video||kind==="watchtower"?"":"prep-cta");
  if(r.bookStudy){
   var note=node(body,"p","","prep-book-status");
   note.setAttribute("role","status");note.hidden=true;
   button(buttons,"Abrir estudo de livro",function(){actions.book(week,r.title,this,note);},"prep-cta");
  }
  if(kind!=="watchtower"&&r.number&&!r.range)button(buttons,"Ler parte "+r.number,function(){actions.read(kind,r.number);});
  if(!buttons.children.length)button(buttons,r.icon==="review"?"Marcar preparada":"Abrir publicação ↗",function(){
   if(r.icon==="review"){var b=id("worship-"+kind);if(b.getAttribute("aria-pressed")!=="true")b.click();b.focus();}else external(source());
  },"prep-cta");
 }
 function render(){
  var d=data[kind]||actions.fallback(week,kind)||{};
  if(!d.reading&&kind==="midweek"&&d.title)d={reading:d.title};
  card.setAttribute("data-meeting",kind);
  kinds.forEach(function(k){
   id("prep-"+k).setAttribute("aria-pressed",String(k===kind));id("prep-"+k+"-tools").hidden=k!==kind;
  });
  id("prep-topic").textContent=pending?"Consultando a semana…":kind==="watchtower"?d.title||"Estudo da semana":"Acompanhe na sua publicação ou no JW Library";
  list.textContent="";rows=route(kind,d);
  rows.forEach(function(r,i){
   var b=button(list,"",function(){if(selected!==i)select(i);if(kind==="watchtower"&&r.number){studyFocus();return;}var a=stage.querySelector(".prep-actions button");if(a)a.focus();});
   b.onfocus=function(){if(selected!==i)select(i);if(innerWidth<=760)b.scrollIntoView({block:"nearest",inline:"nearest"});};icon(b,r.icon);
   var text=node(b,"span");node(text,"strong",r.name);node(text,"small",r.ref);node(b,"span","›");
  });
  if(kind==="watchtower"&&position[kind]===undefined){
   var resume=actions.resume(week);
   position[kind]=Math.max(0,rows.findIndex(function(r){return r.number===resume;}));
  }
  select(Math.min(position[kind]||0,rows.length-1));
  stage.classList.toggle("prep-unavailable",!data[kind]&&!pending);
  if(!data[kind]&&!pending){
   node(stage,"div","Mídia da semana indisponível. ","prep-missing");
   button(stage.lastChild,"Tentar novamente",function(){load(week);focus();});
  }
 }
 var storageKey="fm-meeting-media-v1";
 function remembered(key){
  try{
   var rows=JSON.parse(localStorage.getItem(storageKey)||"[]");
   return Array.isArray(rows)&&rows.find(function(row){return row&&row.week===key;})||{};
  }catch(e){return {};}
 }
 function retain(row){
  try{
   var rows=JSON.parse(localStorage.getItem(storageKey)||"[]");
   rows=Array.isArray(rows)?rows.filter(function(x){return x&&x.week!==row.week;}):[];
   rows.unshift(row);localStorage.setItem(storageKey,JSON.stringify(rows.slice(0,12)));
  }catch(e){}
 }
 function load(w){
  var request=week=Object.assign({},w),bundled=root.FamilyMeetingWeeks[w.key];
  data=Object.assign({},remembered(w.key),bundled);
  pending=!data.midweek||!data.watchtower;
  render();
  if(!pending)return;
  var timer=setTimeout(function(){finish(null);},13000);
  var settled=false;
  function finish(d){
   if(settled)return;
   settled=true;clearTimeout(timer);
   if(week!==request)return;
   var restore=list.contains(document.activeElement)||stage.contains(document.activeElement);
   if(d&&d.week===w.key){
    data=Object.assign({},data,d);
    retain(data);
   }
   pending=false;render();if(restore)focus();
  }
  fetch("/api/meeting-media?week="+w.key).then(function(r){return r.ok?r.json():null;}).then(finish,function(){finish(null);});
 }
 window.addEventListener("online",function(){
  if(week&&(!data.midweek||!data.watchtower)&&!pending){
   var restore=list.contains(document.activeElement)||stage.contains(document.activeElement);
   load(week);if(restore)focus();
  }
 });
 function show(w){
  if(week&&week.key===w.key)return;
  close(false);position={};
  try{
   var r=JSON.parse(sessionStorage.getItem("fm-prep-return"));sessionStorage.removeItem("fm-prep-return");
   if(r&&r.key===w.key&&kinds.indexOf(r.kind)>=0&&Number.isInteger(r.index)&&r.index>=0){kind=r.kind;position[kind]=r.index;}
  }catch(e){}
  load(w);
 }
 kinds.forEach(function(k){
  id("prep-"+k).onclick=function(){if(kind!==k){if(!id("meeting-picker").hidden)id("meeting-picker-close").click();kind=k;render();}if(k==="watchtower"&&rows[selected].number){if(innerWidth>760)focus();studyFocus();}else if(innerWidth>760)focus();};
  id("prep-"+k+"-files").onclick=function(){var panel=id("prep-"+k+"-local");panel.hidden=!panel.hidden;this.setAttribute("aria-expanded",String(!panel.hidden));};
 });
 id("prep-close").onclick=function(){close(true);};
 id("prep-back").onclick=function(){display(slide-1);};id("prep-forward").onclick=function(){display(slide+1);};
 document.addEventListener("keydown",function(e){
  if(!week||card.hidden||!id("epub-reader").hidden)return;
  var k=e.keyCode,back=k===27||k===461||k===10009;
  function stop(){e.preventDefault();e.stopImmediatePropagation();}
  if(!screen.hidden){
   if(back){stop();close(true);return;}
   if((k===37||k===39)&&gallery.length){stop();display(slide+(k===37?-1:1));return;}
   if(k===9||k===38||k===40){stop();if(player&&!player.hidden&&document.activeElement!==player)player.focus();else id("prep-close").focus();return;}
   if(player&&!player.hidden&&document.activeElement===player&&[13,415,19,10252].indexOf(k)>=0){stop();if(player.paused)player.play().catch(function(){});else player.pause();return;}
   if(k===37||k===39)e.stopImmediatePropagation();
   return;
  }
  if(list.contains(e.target)){
   if(k===38||k===40){stop();var b=list.children[selected+(k===38?-1:1)]||id(k===38?"prep-"+kind:"meeting-"+kind+"-read");b.focus();}
   if(k===39){stop();studyFocus();}
   if(k===13&&kind==="watchtower"&&rows[selected].number){stop();studyFocus();if(document.activeElement===id("explore-play"))id("explore-play").click();}
  }else if(stage.contains(e.target)&&k===37&&e.target===stage.querySelector(".prep-actions button")){stop();focus();}
 },true);
 return {show:show,focus:focus,restore:function(){if(week&&kind==="watchtower"&&rows[selected])select(selected);},leave:function(){actions.detach();close(false);week=null;},source:source};
}
root.FamilyMeetingPrep={create:create,route:route};
})(window);
