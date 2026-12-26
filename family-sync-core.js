/* Family library synchronization: deterministic three-way merge, no network or UI. */
(function(g){
"use strict";
function keyOf(r){return r.track.id+"|"+r.track.language;}
function playlistKey(p){return JSON.stringify(p);}
function equal(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function empty(){return {favorites:[],playlists:[],history:[],study:[]};}
// Progress uses semantic numbers, never pixel offsets, notes or publication content.
function studyRows(list){
 var rows=Object.create(null);
 (Array.isArray(list)?list:[]).forEach(function(r){
  if(!r||typeof r.key!=="string"||!Number.isSafeInteger(r.updated)||r.updated<1||!Number.isInteger(r.value))return;
  var day=/^day:20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r.key);
  var m=/^(week|point):20\d\d-W(0[1-9]|[1-4]\d|5[0-3]):(midweek|watchtower|congregation)$/.exec(r.key);
  if(!day&&!m)return;
  var point=m&&m[1]==="point";
  if(r.value<(point?1:0)||r.value>(point?(m[3]==="midweek"?15:m[3]==="watchtower"?99:200):1))return;
  var row={key:r.key,value:r.value,updated:r.updated},prev=rows[r.key];
  if(!prev||prev.updated<row.updated||prev.updated===row.updated&&prev.value<row.value)rows[r.key]=row;
 });
 return Object.keys(rows).map(function(k){return rows[k];}).sort(function(a,b){
  return b.updated-a.updated||(a.key<b.key?-1:a.key>b.key?1:0);
 }).slice(0,500);
}
function point(kind,group,index){
 if(kind==="watchtower")return group.first;
 if(kind==="midweek"){var match=/^(\d{1,2})\./.exec(group.label);return match?Number(match[1]):0;}
 return kind==="congregation"?index+1:0;
}
function restore(kind,groups,value){
 var matches=[];
 groups.forEach(function(g,i){if(value>0&&point(kind,g,i)===value)matches.push(i);});
 return matches.length===1?matches[0]:-1;
}
function sorted(s){return {study:studyRows(s.study),favorites:(s.favorites||[]).slice().sort(),playlists:(s.playlists||[]).slice().sort(function(a,b){return playlistKey(a).localeCompare(playlistKey(b));}),history:(s.history||[]).slice().sort(function(a,b){return keyOf(a).localeCompare(keyOf(b));})};}
function map(a,k){var o=Object.create(null);a.forEach(function(x){o[k(x)]=x;});return o;}
function mergeItems(base,local,remote,k,choose){
 var b=map(base,k),l=map(local,k),r=map(remote,k),keys=Object.create(null),out=[];
 [b,l,r].forEach(function(m){Object.keys(m).forEach(function(x){keys[x]=true;});});
 Object.keys(keys).sort().forEach(function(x){var bv=b[x],lv=l[x],rv=r[x],lc=!equal(lv,bv),rc=!equal(rv,bv),v;
  if(!lc)v=rv;else if(!rc||equal(lv,rv))v=lv;else v=choose(lv,rv);
  if(v!==undefined)out.push(v);
 });return out;
}
function preferHistory(l,r){if(!l)return r;if(!r)return l;return Number(l.updated)>=Number(r.updated)?l:r;}
function merge(b,l,r){b=sorted(b||empty());l=sorted(l||empty());r=sorted(r||empty());
 var history=mergeItems(b.history,l.history,r.history,keyOf,preferHistory).sort(function(a,b){return b.updated-a.updated;}).slice(0,300);
 return sorted({study:studyRows(l.study.concat(r.study)),favorites:mergeItems(b.favorites,l.favorites,r.favorites,function(x){return x;},function(l,r){return l||r;}).slice(0,2000),playlists:mergeItems(b.playlists,l.playlists,r.playlists,playlistKey,function(l,r){return l||r;}).slice(0,100),history:history});
}
g.FamilySyncCore={studyRows:studyRows,point:point,restore:restore,empty:empty,sorted:sorted,equal:function(a,b){return equal(sorted(a),sorted(b));},merge:merge};
})(this);
