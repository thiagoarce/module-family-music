(function(root){
 "use strict";
 function signature(text){
  var words=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
   .replace(/^\s*(?:\[quadro\]|destaque:|perguntas?\s+\d+(?:\s*(?:a|[-–])\s*\d+)?[.)]?)/,"")
   .replace(/[^a-z]/g,"").slice(0,28);
  if(words.length<7)return "";
  var hash=5381;
  for(var i=0;i<words.length;i++)hash=(hash*33+words.charCodeAt(i))>>>0;
  return hash.toString(36);
 }
 function match(doc,blocks,track,keys){
  var entry=keys&&keys[doc],used=new Set(),out=[];
  if(!entry||!track||!track.url||!Number.isFinite(track.end)||Math.abs(entry.duration-track.end)>.15)return out;
  blocks.forEach(function(block,index){
   var key=signature(block.text||""),cue=entry.cues[key];
   if(!cue||used.has(key)||cue[0]<0||cue[1]<=cue[0]||cue[1]>track.end+.1)return;
   used.add(key);
   out.push({block:index,start:cue[0],end:cue[1],url:track.url,label:"Leitura do trecho"});
  });
  return out;
 }
 var api={signature:signature,match:match};
 if(typeof module!=="undefined")module.exports=api;
 else root.FamilyStudyCues=api;
})(this);
