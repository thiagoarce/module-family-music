(function(root){"use strict";
// Segment the locally loaded workbook. Never generate or discard publication text.
function clean(b){return String(b&&b.text||"").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();}
function norm(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/^\[|\]$/g,"").replace(/[:.]$/,"").trim();}
var categories=["tesouros da palavra de deus","faca seu melhor no ministerio","nossa vida crista"],labels=["Tesouros da Palavra de Deus","Faça seu melhor no ministério","Nossa Vida Cristã"];
function analyze(blocks){if(!Array.isArray(blocks)||!blocks.length)return {groups:[],roles:[]};var sections=[],parts=[],roles=blocks.map(function(){return null;}),cat=-1,expected=1,closing=-1;
 for(var i=0;i<blocks.length;i++){var t=clean(blocks[i]),x=norm(t),c=categories.indexOf(x);
 if(c>=0){if(c!==cat+1)return {groups:[],roles:roles};cat=c;sections.push({index:i,category:c});continue;}
 if(cat<0)continue;
 if(/^(?:comentarios finais|cantico \d+\s+e oracao)\b/.test(x)&&parts.length&&parts[parts.length-1].category===2){closing=i;break;}
 var m=/^\[?\s*(?:parte\s+)?(\d{1,2})\s*[.):]\s*(\S.*)$/i.exec(t);if(!m||+m[1]!==expected||t.length>260)continue;
 // A numbered heading must have a duration on its own line or in the next two rows.
 var duration=null;for(var j=i;j<Math.min(i+3,blocks.length);j++){var d=/\(\s*(\d{1,2})\s*min\.?\s*\)/i.exec(clean(blocks[j]));if(d){duration=+d[1];break;}}
 if(duration===null||duration<1||duration>60)continue;
 parts.push({number:expected,category:cat,index:i,title:m[2].replace(/\s*\(\s*\d{1,2}\s*min\.?\s*\).*$/i,"").replace(/\]$/,"").trim(),duration:duration});expected++;
 }
 if(sections.length!==3||parts.length<6||parts.length>15||!categories.every(function(_,c){return parts.some(function(p){return p.category===c;});}))return {groups:[],roles:roles};
 var groups=[];function add(start,end,heading,label,category,duration){if(end<=start)return;groups.push({question:start,end:end,heading:heading,label:label,category:category,duration:duration});}
 // Keep every block exactly once: opening, numbered parts, songs/section headings,
 // and closing. The transition to a new category belongs to its first part.
 add(0,sections[0].index,0,"Abertura","Abertura",null);
 parts.forEach(function(p,i){var next=parts[i+1],start=p.index;if(i===0||parts[i-1].category!==p.category)start=sections[p.category].index;var end=next?(next.category===p.category?next.index:sections[next.category].index):closing>=0?closing:blocks.length;add(start,end,p.index,p.number+". "+p.title,labels[p.category],p.duration);});
 if(closing>=0)add(closing,blocks.length,closing,"Encerramento","Encerramento",null);
 if(!groups.length||groups[0].question!==0||groups[groups.length-1].end!==blocks.length||groups.some(function(g,i){return i&&g.question!==groups[i-1].end;}))return {groups:[],roles:roles};
 groups.forEach(function(g,i){roles[g.heading]={type:"question",group:i};});
 return {groups:groups,roles:roles,midweek:true};}
function preparation(plan){var g=plan&&plan.groups||[],areas=[{id:"reading",label:"Leitura e joias",groups:[]},{id:"study",label:"Estudo bíblico de congregação",groups:[]},{id:"life",label:"Nossa Vida Cristã",groups:[]},{id:"ministry",label:"Ministério",groups:[]}];g.forEach(function(x,i){if(x.category===labels[0])areas[0].groups.push(i);else if(x.category===labels[1])areas[3].groups.push(i);else if(x.category===labels[2])areas[/estudo biblico de congregacao/.test(norm(x.label))?1:2].groups.push(i);});return areas;}
root.FamilyMidweekStudy={analyze:analyze,preparation:preparation};
})(window);