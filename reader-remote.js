// Shared by the QR remote, Minha casa and the mobile mini player.
(function(root){
 "use strict";
 var titles={daily:"Texto diário",watchtower:"A Sentinela",midweek:"Vida e Ministério",congregation:"Estudo de congregação",lesson:"Lição"};
 function title(s){
  if(s.verse)return s.verse;
  var position=s.kind==="watchtower"&&s.first?"§ "+s.first+(s.last>s.first?"–"+s.last:""):s.total?s.position+" de "+s.total:"";
  return titles[s.kind]+(position?" · "+position:"");
 }
 function render(box,s,send,blocked){
  box.hidden=!s;
  var key=JSON.stringify(s||null);
  if(box.readerKey!==key){
   box.readerKey=key;
   box.textContent="";
   if(!s)return;
   function add(tag,text,cls){
    var n=document.createElement(tag);n.textContent=text;n.className=cls||"";box.appendChild(n);return n;
   }
   function button(op,text,index){
    if(op!=="verse"&&s.ops.indexOf(op)<0)return;
    var b=add("button",text,op==="play"||op==="pause"?"reader-primary":"");
    b.type="button";
    b.onclick=function(){
     if(box.readerKey!==key||b.disabled)return;
     var value={session:s.session,op:op};
     if(op==="verse")value.index=index;
     send("reader",value);
    };
   }
   add("small","LEITURA NA TV");
   add("strong",title(s));
   var msg={loading:"Carregando áudio…",blocked:"Pressione Reproduzir na TV para liberar o áudio.",paused:"Leitura pausada",playing:"Reproduzindo áudio oficial",untimed:"Trecho sem marcação. Selecione Texto completo para ouvir o artigo."};
   if(msg[s.phase])add("span",msg[s.phase]);
   button("play",s.phase==="paused"?"▶ Continuar":"▶ Ouvir");
   button("pause","Ⅱ Pausar");button("stop","■ Parar");
   button("retry","Tentar comentário");
   button("back","‹ Voltar à leitura");
   button("previous","‹ Anterior");button("next","Próximo ›");
   if(s.pages>1)add("span","Página "+s.page+" de "+s.pages);
   button("pageBack","‹ Página");button("pageNext","Página ›");
   button("focus",s.kind==="congregation"?"Por trecho":"Por pergunta");button("full","Texto completo");
   if(s.refs.length)add("small","ABRIR NA TV");
   s.refs.forEach(function(label,i){button("verse",label,i);});
  }
  Array.prototype.forEach.call(box.querySelectorAll("button"),function(b){b.disabled=!!blocked;});
 }
 root.FamilyReaderRemote={render:render,title:title};
})(window);
