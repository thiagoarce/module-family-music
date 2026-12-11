(function(root){"use strict";
// Conservative structural recognition. Never rewrite, generate, or remove source text.
function marker(b){var t=String(b&&b.text||"").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").trim(),m=/^(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?(?:[.)]\s*|\s+)(.+)$/u.exec(t);if(!m)return null;var first=Number(m[1]),last=m[2]?Number(m[2]):first,rest=m[3];if(first<1||last<first||last>99||last-first>8)return null;return {first:first,last:last,question:/\?\s*(?:\[[^\]]{1,20}\])?\s*$/.test(rest)&&rest.length<=650,rest:rest};}
function analyze(blocks){var roles=(blocks||[]).map(function(){return null;}),groups=[],marks=(blocks||[]).map(marker),last=0;
 for(var i=0;i<marks.length;i++){var q=marks[i];if(!q||!q.question||q.first<=last)continue;var indices=[],expected=q.first;
 // A question is only accepted when a distinct subsequent block bears its paragraph number.
 // Require the full range in order; ambiguous/unrecognized text remains plain.
 for(var j=i+1;j<Math.min(marks.length,i+18);j++){var p=marks[j];if(!p)continue;if(p.first===expected&&p.last===expected){if(p.question&&j+1<marks.length&&marks[j+1]&&marks[j+1].first===expected)break;indices.push(j);expected++;if(expected>q.last)break;}else break;}
 if(expected<=q.last)continue;var g={first:q.first,last:q.last,question:i,paragraphs:indices,label:"§ "+q.first+(q.last===q.first?"":"–"+q.last)};roles[i]={type:"question",group:groups.length};indices.forEach(function(n){roles[n]={type:"paragraph",group:groups.length};});groups.push(g);last=q.last;i=indices[indices.length-1];}
 return {groups:groups,roles:roles};}
root.FamilyMeetingStudy={analyze:analyze};
})(window);