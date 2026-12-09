/* Minimal QR version 5-L (byte mode, mask 0), for local ASCII pairing URLs only. */
(function(g){
"use strict";
function mul(x,y){var z=0;for(var i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;}
function divisor(n){var a=new Array(n).fill(0);a[n-1]=1;var root=1;for(var i=0;i<n;i++){for(var j=0;j<n;j++){a[j]=mul(a[j],root);if(j+1<n)a[j]^=a[j+1];}root=mul(root,2);}return a;}
function remainder(data,d){var r=new Array(d.length).fill(0);data.forEach(function(b){var f=b^r.shift();r.push(0);for(var i=0;i<r.length;i++)r[i]^=mul(d[i],f);});return r;}
function matrix(text){if(!/^[\x20-\x7E]*$/.test(text)||text.length>106)throw Error("Pairing URL too long");var bits=[],data=[],size=37;
 function append(v,n){for(var i=n-1;i>=0;i--)bits.push((v>>>i)&1);}
 append(4,4);append(text.length,8);for(var i=0;i<text.length;i++)append(text.charCodeAt(i),8);append(0,Math.min(4,864-bits.length));while(bits.length%8)bits.push(0);
 for(var i=0;i<bits.length;i+=8){var b=0;for(var j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b);}
 for(var i=0;data.length<108;i++)data.push(i%2?17:236);var code=data.concat(remainder(data,divisor(26))),m=[],reserved=[];
 for(var y=0;y<size;y++){m.push(new Array(size).fill(false));reserved.push(new Array(size).fill(false));}
 function put(x,y,black){if(x<0||y<0||x>=size||y>=size)return;m[y][x]=!!black;reserved[y][x]=true;}
 function finder(cx,cy){for(var dy=-4;dy<=4;dy++)for(var dx=-4;dx<=4;dx++){var d=Math.max(Math.abs(dx),Math.abs(dy));put(cx+dx,cy+dy,d!==2&&d!==4);}}
 for(var i=0;i<size;i++){put(6,i,i%2===0);put(i,6,i%2===0);}
 finder(3,3);finder(size-4,3);finder(3,size-4);
 for(var dy=-2;dy<=2;dy++)for(var dx=-2;dx<=2;dx++)put(30+dx,30+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 var format=8,rem=format;for(var i=0;i<10;i++)rem=(rem<<1)^((rem>>>9)*0x537);var fb=((format<<10)|rem)^0x5412;function bit(i){return (fb>>>i)&1;}
 for(var i=0;i<=5;i++)put(8,i,bit(i));put(8,7,bit(6));put(8,8,bit(7));put(7,8,bit(8));for(var i=9;i<15;i++)put(14-i,8,bit(i));
 for(var i=0;i<8;i++)put(size-1-i,8,bit(i));for(var i=8;i<15;i++)put(8,size-15+i,bit(i));put(8,size-8,true);
 var k=0;for(var right=size-1;right>=1;right-=2){if(right===6)right=5;for(var vert=0;vert<size;vert++){var y=((right+1)&2)===0?size-1-vert:vert;for(var j=0;j<2;j++){var x=right-j;if(!reserved[y][x]){var v=k<code.length*8?((code[k>>>3]>>>(7-(k&7)))&1):0;k++;m[y][x]=!!(v^((x+y)%2===0?1:0));}}}}
 return m;}
function render(node,text){var m=matrix(text),ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),bg=document.createElementNS(ns,"rect"),p=document.createElementNS(ns,"path"),d="";svg.setAttribute("viewBox","0 0 45 45");svg.setAttribute("width","240");svg.setAttribute("height","240");svg.setAttribute("role","img");svg.setAttribute("aria-label","QR Code para parear o celular");svg.setAttribute("shape-rendering","crispEdges");bg.setAttribute("width","45");bg.setAttribute("height","45");bg.setAttribute("fill","#fff");m.forEach(function(row,y){row.forEach(function(v,x){if(v)d+="M"+(x+4)+" "+(y+4)+"h1v1h-1z";});});p.setAttribute("d",d);p.setAttribute("fill","#000");svg.appendChild(bg);svg.appendChild(p);node.textContent="";node.appendChild(svg);}
g.FamilyQR={matrix:matrix,render:render};
})(this);
