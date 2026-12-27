const MAXTEXT=4*1024*1024;
function clean(t){return String(t||"").replace(/[\t\r\n ]+/g," ").trim();}
function dateHeading(t){var m=/^(?:(?:segunda|terça|quarta|quinta|sexta)(?:[-‐‑– ]feira)?|sábado|domingo)?\s*,?\s*(\d{1,2})(?:\.?[º°o])?\s+de\s+(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+\d{4})?\.?$/i.exec(clean(t).replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"").trim());if(!m)return "";var months=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"],d=Number(m[1]),mo=months.indexOf(m[2].toLowerCase())+1;if(d<1||d>31)return "";return ("0"+mo).slice(-2)+"-"+("0"+d).slice(-2);}
function sectionsFor(rows,label){var sections=[],current=null;rows.forEach(function(b){var date=b.text.length<=100?dateHeading(b.text):"";if(!current||date||b.kind==="h"&&!current.date&&current.blocks.length>0){current={title:date||b.kind==="h"?b.text:label,date:date,blocks:[]};sections.push(current);}current.blocks.push(b);});return sections;}
// Read only declared HTTPS links to the publisher, never execute a field.
function fieldUrl(raw){var m=/^\s*(?:\\\*?\s*\\?fldinst\b\s*)?HYPERLINK\s+"(https:\/\/(?:[a-z0-9-]+\.)*jw\.org\/[^"{}\\\r\n\s]{1,500})"/i.exec(raw);return m?m[1]:"";}
export function rtfRows(buffer,withLinks,verseTags){
 var bytes=new Uint8Array(buffer);if(!bytes.length||bytes.length>2*1024*1024)throw Error("RTF inválido ou acima de 2 MiB.");
 var raw="";for(var k=0;k<bytes.length;k+=8192)raw+=String.fromCharCode.apply(null,bytes.subarray(k,k+8192));
 if(!/^\s*\{\\rtf1(?:\D|$)/.test(raw))throw Error("A fonte não retornou um RTF.");
 var cp="€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ",stack=[],state={skip:false,uc:1},fallback=0,parts=[],line="",total=0,links=[],rowSeq=0;
 var destinations=/^(fonttbl|colortbl|stylesheet|info|pict|object|objdata|header[lr f]?|footer[lr f]?|generator|filetbl|listtable|listoverridetable|listtext|pntext|pn|fldinst|annotation|footnote|datastore|themedata|colorschememapping|latentstyles|rsidtbl|userprops|private|nonshppict|shppict|shp|shpinst|shprslt)$/;
 function char(n){return n>=128&&n<=159?cp.charAt(n-128):String.fromCharCode(n);}
 function emit(t){if(!state.skip){if(fallback){fallback--;return;}line+=t;if(withLinks&&state.result&&state.field&&state.field.row===rowSeq)state.field.label+=t;total+=t.length;if(total>MAXTEXT)throw Error("RTF muito extenso.");}}
 function paragraph(){if(state.skip)return;var t=clean(line.replace(/\u00a0/g," "));if(t){var row={kind:dateHeading(t)?"h":"p",text:t};if(withLinks&&links.length)row.links=links.slice(0,30);parts.push(row);}line="";links=[];rowSeq++;fallback=0;}
 for(var i=0;i<raw.length;){var c=raw.charAt(i++);if(c==="{"){if(stack.length>100)throw Error("RTF muito aninhado.");stack.push(state);state={skip:state.skip,uc:state.uc,field:state.field||null,result:!!state.result,open:i-1};continue;}
 if(c==="}"){if(!stack.length)throw Error("RTF malformado.");if(withLinks&&state.instruction&&state.field){var u=fieldUrl(raw.slice(state.instruction,i-1));if(u)state.field.url=u;}if(withLinks&&state.ownsField&&state.field){var f=state.field,label=clean(f.label);if(f.row===rowSeq&&f.url&&label&&label.length<=300&&links.length<30&&!links.some(function(l){return l.url===f.url&&l.label===label;}))links.push({url:f.url,label:label});}state=stack.pop();continue;}if(c==="\r"||c==="\n")continue;if(c!=="\\"){emit(char(c.charCodeAt(0)));continue;}
 c=raw.charAt(i++);if(c==="*"){state.skip=true;continue;}if(c==="'"){var hex=raw.slice(i,i+2);if(!/^[0-9a-f]{2}$/i.test(hex))throw Error("Escape RTF inválido.");i+=2;emit(char(parseInt(hex,16)));continue;}
 if(c==="{"||c==="}"||c==="\\"){emit(c);continue;}if(c==="~"){emit(" ");continue;}if(c==="_"){emit("-");continue;}if(c==="-")continue;
 if(!/[a-z]/i.test(c))continue;var start=i-1;while(i<raw.length&&/[a-z]/i.test(raw.charAt(i)))i++;var word=raw.slice(start,i),ns=i;if(raw.charAt(i)==="-")i++;while(i<raw.length&&/\d/.test(raw.charAt(i)))i++;var n=i>ns?Number(raw.slice(ns,i)):NaN;if(raw.charAt(i)===" ")i++;
 if(verseTags&&!state.skip&&word==="cf"&&n===10&&/^[1-9]\d{0,2}\}/.test(raw.slice(i,i+4)))emit("\ue000");
 if(word==="bin"){if(!Number.isInteger(n)||n<0||i+n>raw.length)throw Error("Binário RTF inválido.");i+=n;continue;}if(withLinks&&word==="field"&&!state.skip&&!state.field){state.field={url:"",label:"",row:rowSeq};state.ownsField=true;continue;}
 if(withLinks&&word==="fldinst"&&state.field){state.instruction=i;state.skip=true;continue;}
 if(withLinks&&word==="fldrslt"&&state.field&&!state.skip){state.result=true;continue;}
 if(destinations.test(word)){state.skip=true;continue;}if(state.skip)continue;
 if(word==="uc"){state.uc=Math.max(0,Math.min(10,n||0));continue;}if(word==="u"&&Number.isFinite(n)){fallback=0;emit(String.fromCharCode(n&65535));fallback=state.uc;continue;}
 if(word==="par"||word==="line"||word==="page"||word==="sect"||word==="row"){paragraph();continue;}if(word==="tab"||word==="cell"){emit(" ");continue;}
 var special={emdash:"—",endash:"–",bullet:"•",lquote:"‘",rquote:"’",ldblquote:"“",rdblquote:"”",enspace:" ",emspace:" "};if(Object.prototype.hasOwnProperty.call(special,word))emit(special[word]);
 }if(stack.length)throw Error("RTF incompleto.");paragraph();if(!parts.length)throw Error("Nenhum texto encontrado no RTF.");return parts;
}
