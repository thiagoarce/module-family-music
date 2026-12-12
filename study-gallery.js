(function(root){"use strict";
// Manually selected public image links, no image relay, storage or scraper.
var data={
2026601:{title:"Mostre que você é grato — Por que e como?",images:[
{url:"https://wol.jw.org/pt/wol/mp/r5/lp-t/w26/2026/588",label:"Gratidão no dia a dia",paragraph:1,last:1},
{url:"https://wol.jw.org/pt/wol/mp/r5/lp-t/w26/2026/590",label:"Lembrar das bênçãos",paragraph:9,last:10},
{url:"https://wol.jw.org/pt/wol/mp/r5/lp-t/w26/2026/592",label:"Expressar gratidão",paragraph:14,last:14}]},
2025241:{title:"Marido, honre a sua esposa",images:[
{url:"https://cms-imgp.jw-cdn.org/img/p/2025241/univ/art/2025241_univ_cnt_1_xs.jpg",label:"Lealdade no casamento",paragraph:13,related:true},
{url:"https://cms-imgp.jw-cdn.org/img/p/2025241/univ/art/2025241_univ_sqr_xl.jpg",label:"Imagem do artigo",paragraph:0}]},
2025291:{title:"O perdão de Jeová — O que significa para você?",images:[
{url:"https://cms-imgp.jw-cdn.org/img/p/2025291/univ/art/2025291_univ_cnt_8_xl.jpg",label:"Imagem do artigo",paragraph:0},
{url:"https://cms-imgp.jw-cdn.org/img/p/2025291/univ/art/2025291_univ_cnt_5_xl.jpg",label:"Cancelamento das dívidas",paragraph:10}]}
};
function safeImage(s){return typeof s==="string"&&(/^https:\/\/(?:cms-imgp\.jw-cdn\.org\/img\/p\/|assetsnffrgf-a\.akamaihd\.net\/assets\/m\/)[0-9]+\/univ\/(?:art|wpub)\/[0-9]+_univ_(?:cnt_[0-9]+|sqr)_(?:xs|xl)\.jpg$/.test(s)||/^https:\/\/wol\.jw\.org\/pt\/wol\/mp\/r5\/lp-t\/(?:w\d{2}|wcg)\/20\d{2}\/\d{1,6}$/.test(s));}
function get(plan,range,metadata){var doc=plan&&(plan.article&&plan.article.doc||plan.meeting&&plan.meeting.doc||plan.source&&plan.source.doc);var row=Object.prototype.hasOwnProperty.call(data,doc)?data[doc]:metadata&&metadata.doc===doc&&Array.isArray(metadata.images)?{title:plan.source&&plan.source.title||"A Sentinela",images:metadata.images.slice(0,30)}:null;if(!row)return null;return {doc:doc,title:row.title,article:"https://wol.jw.org/pt/wol/d/r5/lp-t/"+doc,images:row.images.filter(function(x){return safeImage(x.url)&&(!range||x.paragraph>0&&x.paragraph<=range.last&&(x.last||x.paragraph)>=range.first);}).map(function(x){return {url:x.url,label:x.label,paragraph:x.paragraph,last:x.last||x.paragraph,related:!!x.related};})};}
function paragraphLabel(x){return x.paragraph?" · § "+x.paragraph+(x.last&&x.last!==x.paragraph?"–"+x.last:""):"";}
root.FamilyStudyGallery={get:get,safeImage:safeImage,paragraphLabel:paragraphLabel};
})(window);