(function(root){
"use strict";
var sixMonths=180*86400000;

function withRecent(tracks,shuffle,now){
 var newer=[],older=[];
 tracks.forEach(function(track){
  var date=typeof track.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(track.date)?Date.parse(track.date):NaN;
  if(date>=now-sixMonths&&date<now+86400000)newer.push(track);
  else older.push(track);
 });
 if(!newer.length||newer.length*4>=tracks.length)return shuffle(tracks);
 newer=shuffle(newer);
 older=shuffle(older);

 // A launch can surface early even in a library with hundreds of older titles.
 // Keep spacing between launches and give every track one place in the round.
 var interval=Math.max(4,Math.min(12,Math.floor(tracks.length/(2*newer.length))));
 var result=[],next=Math.floor(Math.random()*Math.min(3,older.length)),recentIndex=0,olderIndex=0;
 while(recentIndex<newer.length&&olderIndex<older.length){
  if(result.length>=next){
   result.push(newer[recentIndex++]);
   next=result.length+interval-1+Math.floor(Math.random()*2);
  }else{
   result.push(older[olderIndex++]);
  }
 }
 return result.concat(older.slice(olderIndex),newer.slice(recentIndex));
}
root.FamilyMusicOrder={withRecent:withRecent};
})(typeof window==="undefined"?globalThis:window);
