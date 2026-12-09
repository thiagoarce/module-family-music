/* Family library synchronization: deterministic three-way merge, no network or UI. */
(function(g){
"use strict";
function keyOf(r){return r.track.id+"|"+r.track.language;}
function playlistKey(p){return JSON.stringify(p);}
function equal(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function empty(){return {favorites:[],playlists:[],history:[]};}
function sorted(s){return {favorites:(s.favorites||[]).slice().sort(),playlists:(s.playlists||[]).slice().sort(function(a,b){return playlistKey(a).localeCompare(playlistKey(b));}),history:(s.history||[]).slice().sort(function(a,b){return keyOf(a).localeCompare(keyOf(b));})};}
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
 return sorted({favorites:mergeItems(b.favorites,l.favorites,r.favorites,function(x){return x;},function(l,r){return l||r;}).slice(0,2000),playlists:mergeItems(b.playlists,l.playlists,r.playlists,playlistKey,function(l,r){return l||r;}).slice(0,100),history:history});
}
g.FamilySyncCore={empty:empty,sorted:sorted,equal:function(a,b){return equal(sorted(a),sorted(b));},merge:merge};
})(this);
