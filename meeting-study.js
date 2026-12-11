(function(root){"use strict";
// Conservative structural recognition. Never rewrite, generate, or remove source text.
function marker(b){var t=String(b&&b.text||"").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").trim(),m=/^(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?(?:[.)]\s*|\s+)(.+)$/u.exec(t);if(!m)return null;var first=Number(m[1]),last=m[2]?Number(m[2]):first,rest=m[3];if(first<1||last<first||last>99||last-first>8)return null;return {first:first,last:last,question:/\?\s*(?:(?:\([^()]{1,240}\)|\[[^\]]{1,100}\])\s*)*$/.test(rest)&&rest.length<=650,rest:rest};}
function textOf(b){return String(b&&b.text||"").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").replace(/\s+/g," ").trim();}
function explicitQuestion(b){var t=textOf(b),m=/^\[?\s*perguntas?\s+(\d{1,2})(?:\s*(?:[-–—,]|\be\b|\ba\b)\s*(\d{1,2}))?\s*(?:[.):]\s*|\]\s*|\s+|$)(.*)$/i.exec(t);if(!m)return null;var first=+m[1],last=m[2]?+m[2]:first;if(first<1||last<first||last>99||last-first>8)return null;return {first:first,last:last,explicitRange:!!m[2]};}
function bodyNumber(b){var t=textOf(b),m=/^\[?\s*par[áa]grafo\s+(\d{1,2})\s*(?:[.):]\s*|\]\s*|\s+|$)/i.exec(t);if(m)return +m[1];var p=marker(b);return p&&p.first===p.last?p.first:null;}
function reviewHeading(b){return /^(?:\[quadro\]\s*)?(?:como (?:você|voc[eê]) responderia|como responderia|o que você responderia|o que aprendemos|perguntas de revisão)\s*[?:.]?$/i.test(textOf(b));}
function nonBody(b){var t=textOf(b);return !t||/^\[?(?:sua resposta|resposta|espaço para resposta)\]?[.:]?$/i.test(t)||/^\[(?:quadro|fim do quadro|imagem|descrição da imagem|legenda|nota)/i.test(t);}
function explicitAnalyze(blocks,doc){var points=[],roles=blocks.map(function(){return null;}),end=blocks.length;
 for(var i=0;i<blocks.length;i++){if(points.length&&reviewHeading(blocks[i])){end=i;break;}var q=explicitQuestion(blocks[i]);if(!q)continue;if(points.length&&q.first<=points[points.length-1].first)return null;points.push({first:q.first,last:q.last,explicitRange:q.explicitRange,question:i});}
 if(!points.length)return null;
 // The known article's verified question ranges may expand an explicitly numbered first
 // paragraph only when the complete sequence of question starts matches.
 if(doc===2026601&&points.length===ranges.length&&points.every(function(q,i){return q.first===ranges[i][0]&&(!q.explicitRange||q.last===ranges[i][1]);}))points.forEach(function(q,i){q.last=ranges[i][1];});
 var groups=[];for(var j=0;j<points.length;j++){var q=points[j],stop=j+1<points.length?points[j+1].question:end;if(j&&q.first<=points[j-1].last)return null;var indices=[],body=[],found={};
 for(var k=q.question+1;k<stop;k++){if(nonBody(blocks[k]))continue;var n=bodyNumber(blocks[k]);if(n!==null&&n>=q.first&&n<=q.last){if(Object.prototype.hasOwnProperty.call(found,n)){found[n]=-1;}else found[n]=k;}if(blocks[k].kind!=="h"&&textOf(blocks[k]).length>20)body.push(k);}
 if(!body.length)return null;for(var p=q.first;p<=q.last;p++)indices.push(Number.isInteger(found[p])&&found[p]>=0?found[p]:-1);
 // When there is precisely one eligible body block in a single-paragraph question,
 // the text can be highlighted; otherwise keep the group but omit uncertain highlights.
 if(q.first===q.last&&indices[0]===-1&&body.length===1)indices[0]=body[0];
 var g={first:q.first,last:q.last,question:q.question,end:stop,paragraphs:indices,explicit:true,label:"§ "+q.first+(q.last===q.first?"":"–"+q.last)};roles[q.question]={type:"question",group:j};indices.forEach(function(n){if(n>=0)roles[n]={type:"paragraph",group:j};});groups.push(g);}
 return {groups:groups,roles:roles,explicit:true};}
function analyze(blocks,doc){var explicit=explicitAnalyze(blocks||[],doc);if(explicit)return explicit;var roles=(blocks||[]).map(function(){return null;}),groups=[],marks=(blocks||[]).map(marker),last=0;
 for(var i=0;i<marks.length;i++){var q=marks[i];if(!q||!q.question||q.first<=last)continue;var indices=[],expected=q.first;
 // A question is only accepted when a distinct subsequent block bears its paragraph number.
 // Require the full range in order; ambiguous/unrecognized text remains plain.
 for(var j=i+1;j<Math.min(marks.length,i+18);j++){var p=marks[j];if(!p)continue;if(p.first===expected&&p.last===expected){if(p.question&&j+1<marks.length&&marks[j+1]&&marks[j+1].first===expected)break;indices.push(j);expected++;if(expected>q.last)break;}else break;}
 if(expected<=q.last&&doc===2026601&&q.first===1&&q.last===1){var candidate=i+1;while(candidate<Math.min(i+4,blocks.length)&&/^(?:sua resposta|resposta)$/i.test(String(blocks[candidate].text||"").trim()))candidate++;var body=blocks[candidate];if(body&&!marks[candidate]&&String(body.text||"").trim().length>=100&&body.kind!=="h"){indices=[candidate];expected=2;}}
 if(expected<=q.last)continue;var g={first:q.first,last:q.last,question:i,paragraphs:indices,label:"§ "+q.first+(q.last===q.first?"":"–"+q.last)};roles[i]={type:"question",group:groups.length};indices.forEach(function(n){roles[n]={type:"paragraph",group:groups.length};});groups.push(g);last=q.last;i=indices[indices.length-1];}
 return {groups:groups,roles:roles};}

// Article 2026601: candidate correspondence from the official article's 19 paragraphs
// and the supplied 52-marker sequence. Never extrapolate IDs to another article.
var expectedIds=[1,3,4,2,5,6,40,7,73,42,8,44,9,10,46,11,48,12,50,13,52,14,15,54,16,56,17,18,75,58,19,20,21,60,22,62,23,77,64,24,66,25,68,26,27,70,28,29,30,32,34,36];
var qids=[40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70],pids=[7,8,9,11,12,13,14,16,17,18,19,20,22,23,24,25,26,27,28],ranges=[[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,10],[11,12],[13,13],[14,14],[15,15],[16,16],[17,18],[19,19]];
function audioPlan(doc,timing,total,study){if(doc!==2026601||!timing||!Array.isArray(timing.intervals)||timing.intervals.length!==expectedIds.length||timing.count!==expectedIds.length||timing.valid!==expectedIds.length||Math.abs(total-1063.312)>.15)return null;
 var map={},prev=-1;for(var i=0;i<expectedIds.length;i++){var x=timing.intervals[i];if(!x||x.id!==expectedIds[i]||!Number.isFinite(x.start)||!Number.isFinite(x.end)||x.start<0||x.end<=x.start||x.end>total+.1||x.start<prev-.01)return null;map[x.id]=x;prev=x.end;}
 var groups=ranges.map(function(r,i){var q=map[qids[i]],last=map[pids[r[1]-1]],match=-1;if(study)study.groups.forEach(function(g,j){if(g.first===r[0]&&g.last===r[1]&&g.paragraphs.length===r[1]-r[0]+1&&(g.explicit||g.paragraphs.every(function(n){return n>=0;})))match=j;});return {first:r[0],last:r[1],label:"§ "+r[0]+(r[1]===r[0]?"":"–"+r[1]),start:q.start,end:last.end,group:match,question:q,paragraphs:pids.slice(r[0]-1,r[1]).map(function(id){return map[id];})};});
 return {groups:groups};}
function at(plan,t){if(!plan)return null;for(var i=0;i<plan.groups.length;i++){var g=plan.groups[i];if(t>=g.start&&t<g.end){var p=-1;for(var j=0;j<g.paragraphs.length;j++)if(t>=g.paragraphs[j].start&&t<g.paragraphs[j].end)p=j;return {index:i,group:g.group,paragraph:p,question:t<g.question.end,label:g.label};}}return null;}
function selectedClip(plan,index,track){if(!plan||!track||!Number.isInteger(index))return null;var matches=plan.groups.filter(function(g){return g.group===index;});if(matches.length!==1)return null;var g=matches[0];if(g.start<track.start||g.end>track.end||g.end<=g.start)return null;return Object.assign({},track,{start:g.start,end:g.end,label:"Pergunta e parágrafos "+g.label});}
function complete(study,doc){if(doc!==2026601||!study||study.groups.length!==ranges.length)return false;return study.groups.every(function(g,i){return g.first===ranges[i][0]&&g.last===ranges[i][1]&&g.paragraphs.length===g.last-g.first+1;});}
root.FamilyMeetingStudy={analyze:analyze,audioPlan:audioPlan,at:at,selectedClip:selectedClip,complete:complete};
})(window);