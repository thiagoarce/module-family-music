(function(root){"use strict";
// Manually selected public image links, no image relay, storage or scraper.
var data={
2025241:{title:"Marido, honre a sua esposa",images:[
{url:"https://cms-imgp.jw-cdn.org/img/p/2025241/univ/art/2025241_univ_cnt_1_xs.jpg",label:"Lealdade no casamento",paragraph:13,related:true},
{url:"https://cms-imgp.jw-cdn.org/img/p/2025241/univ/art/2025241_univ_sqr_xl.jpg",label:"Imagem do artigo",paragraph:0}]},
2025291:{title:"O perdão de Jeová — O que significa para você?",images:[
{url:"https://cms-imgp.jw-cdn.org/img/p/2025291/univ/art/2025291_univ_sqr_xl.jpg",label:"Imagem do artigo",paragraph:0},
{url:"https://assetsnffrgf-a.akamaihd.net/assets/m/2025291/univ/wpub/2025291_univ_cnt_1_xs.jpg",label:"O perdão retira um peso",paragraph:5},
{url:"https://assetsnffrgf-a.akamaihd.net/assets/m/2025291/univ/wpub/2025291_univ_cnt_8_xs.jpg",label:"A amizade restaurada",paragraph:14}]}
};
function safeImage(s){return typeof s==="string"&&/^https:\/\/(?:cms-imgp\.jw-cdn\.org\/img\/p\/|assetsnffrgf-a\.akamaihd\.net\/assets\/m\/)[0-9]+\/univ\/(?:art|wpub)\/[0-9]+_univ_(?:cnt_[0-9]+|sqr)_(?:xs|xl)\.jpg$/.test(s);}
function get(plan){var doc=plan&&(plan.article&&plan.article.doc||plan.source&&plan.source.doc);if(!Object.prototype.hasOwnProperty.call(data,doc))return null;var row=data[doc];return {doc:doc,title:row.title,article:"https://wol.jw.org/pt/wol/d/r5/lp-t/"+doc,images:row.images.filter(function(x){return safeImage(x.url);}).map(function(x){return {url:x.url,label:x.label,paragraph:x.paragraph,related:!!x.related};})};}
root.FamilyStudyGallery={get:get,safeImage:safeImage};
})(window);