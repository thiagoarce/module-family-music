/* Progressive enhancement only; keep legacy TV browsers on the ordinary web app. */
(function(){
"use strict";
var promptEvent=null,registration=null,updating=false,reloadStarted=false,updateDeadline=null;
var versionMeta=document.querySelector('meta[name="family-media-version"]'),loadedVersion=versionMeta?versionMeta.content:"desconhecida",publishedVersion="";
function byId(id){return document.getElementById(id);}
function text(id,value){var e=byId(id);if(e)e.textContent=value;}
function hidden(id,value){var e=byId(id);if(e)e.hidden=value;}
function standalone(){return navigator.standalone===true||(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches);}
var ua=navigator.userAgent||"",ios=/iPad|iPhone|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1),tv=/webOS|Web0S|NetCast|SmartTV|SMART-TV|Tizen|HbbTV|BRAVIA|Viera/i.test(ua);
function status(){var installed=standalone();hidden("pwa-install",installed||tv);hidden("pwa-installed",!installed);text("pwa-install",promptEvent?"Instalar Family Media":"Como instalar");
 text("pwa-install-help",installed?"Family Media já está aberto como aplicativo.":ios?"No Safari, toque em Compartilhar → Adicionar à Tela de Início. Ative Abrir como App da Web, se aparecer.":promptEvent?"Instale para abrir o app diretamente pela tela inicial.":"No menu do navegador, procure Instalar app ou Adicionar à tela inicial.");
 hidden("pwa-offline",navigator.onLine!==false);}
function bind(id,fn){var e=byId(id);if(e)e.onclick=fn;}
function showHelp(){hidden("pwa-install-help",false);status();}
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();promptEvent=e;status();});
window.addEventListener("appinstalled",function(){promptEvent=null;status();hidden("pwa-install-help",true);});
window.addEventListener("online",status);window.addEventListener("offline",status);
bind("pwa-install",function(){if(!promptEvent){showHelp();return;}var p=promptEvent;promptEvent=null;try{p.prompt();if(p.userChoice)p.userChoice.then(status,status);}catch(e){showHelp();}});
// v1.6.2: force a fresh, same-origin navigation, not just a waiting-worker check.
function updateStatus(msg){text("pwa-update-status",msg);text("pwa-footer-status",msg);}
function updateButtons(disabled){["pwa-update","pwa-force-footer"].forEach(function(id){var b=byId(id);if(b){b.hidden=false;b.disabled=disabled;}});}
function readRelease(done){var x=new XMLHttpRequest(),ended=false;function finish(err,v){if(ended)return;ended=true;done(err,v);}try{x.open("GET","/version.json?fm_check="+Date.now(),true);x.timeout=12000;x.setRequestHeader("Cache-Control","no-cache");x.onload=function(){try{var d=JSON.parse(x.responseText);if(x.status!==200||typeof d.version!=="string"||!/^\d+\.\d+\.\d+$/.test(d.version))throw Error();finish(null,d.version);}catch(e){finish("Não foi possível verificar a versão publicada.");}};x.onerror=x.ontimeout=function(){finish("Não foi possível consultar a versão publicada. Confira a internet.");};x.send();}catch(e){finish("Não foi possível consultar a versão publicada.");}}
function freshLocation(){var query=location.search.replace(/^\?/,"").split("&").filter(function(p){return p&&p.split("=")[0]!=="fm_update";});query.push("fm_update="+Date.now());return location.pathname+"?"+query.join("&")+location.hash;}
function reloadFresh(){if(!updating||reloadStarted)return;reloadStarted=true;clearTimeout(updateDeadline);try{sessionStorage.setItem("family-media-update-check",JSON.stringify({expected:publishedVersion,previous:loadedVersion,at:Date.now()}));}catch(e){}updateStatus("Recarregando a versão publicada…");location.replace(freshLocation());}
function activateWaiting(reg){if(!updating||reloadStarted)return;if(reg&&reg.waiting){updateStatus("Aplicando nova versão…");try{reg.waiting.postMessage({type:"ACTIVATE_FAMILY_UPDATE"});}catch(e){reloadFresh();}}else reloadFresh();}
function refreshWorker(reg){if(!updating||reloadStarted)return;if(!reg){reloadFresh();return;}try{if(reg.waiting){activateWaiting(reg);return;}var p=reg.update();p.then(function(){if(reloadStarted)return;if(reg.waiting){activateWaiting(reg);return;}var w=reg.installing;if(w){var onState=function(){if(w.state==="installed"||w.state==="activated"||w.state==="redundant"){w.removeEventListener("statechange",onState);activateWaiting(reg);}};w.addEventListener("statechange",onState);onState();}else reloadFresh();},reloadFresh);}catch(e){reloadFresh();}}
function forceUpdate(){if(updating)return;if(navigator.onLine===false){updateStatus("Sem internet. Nenhuma informação foi apagada.");return;}if(!confirm("Forçar atualização agora? A reprodução e o pareamento temporário podem ser interrompidos. Favoritos, biblioteca e ajustes serão mantidos."))return;updating=true;reloadStarted=false;updateButtons(true);updateStatus("Consultando a versão publicada…");readRelease(function(err,v){if(err){updating=false;updateButtons(false);updateStatus(err);return;}publishedVersion=v;updateStatus("Versão publicada: v"+v+". Buscando a interface mais recente…");updateDeadline=setTimeout(reloadFresh,10000);if(tv||!("serviceWorker" in navigator)||!window.isSecureContext){reloadFresh();return;}if(registration){refreshWorker(registration);return;}try{navigator.serviceWorker.getRegistration().then(refreshWorker,reloadFresh);}catch(e){reloadFresh();}});}
bind("pwa-update",forceUpdate);bind("pwa-force-footer",forceUpdate);
function checkWaiting(){if(!updating&&registration&&registration.waiting&&navigator.serviceWorker.controller)updateStatus("Nova versão disponível. Use Forçar atualização quando terminar de assistir.");}
function reportReload(){try{var marker=JSON.parse(sessionStorage.getItem("family-media-update-check")||"null");if(marker){sessionStorage.removeItem("family-media-update-check");if(Date.now()-marker.at<300000){if(marker.expected===loadedVersion)updateStatus("Atualização concluída: v"+loadedVersion+".");else updateStatus("Interface carregada: v"+loadedVersion+". A versão publicada era v"+marker.expected+". Tente atualizar novamente.");}}}catch(e){}
 if(/(?:^|[?&])fm_update=\d+(?:&|$)/.test(location.search)){try{var query=location.search.replace(/^\?/,"").split("&").filter(function(p){return p&&p.split("=")[0]!=="fm_update";}).join("&");history.replaceState(history.state,"",location.pathname+(query?"?"+query:"")+location.hash);}catch(e){}}}
updateButtons(false);reportReload();
status();
if(tv||!("serviceWorker" in navigator)||!window.isSecureContext)return;
navigator.serviceWorker.addEventListener("controllerchange",function(){if(updating)reloadFresh();});
navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(function(reg){
 registration=reg;checkWaiting();reg.addEventListener("updatefound",function(){var w=reg.installing;if(w)w.addEventListener("statechange",checkWaiting);});reg.update().catch(function(){});
 // Some browsers activate a waiting worker after the other app windows close.
 // Explicitly request the new controller only on a user-approved update.
 if(reg.waiting)checkWaiting();
}).catch(function(){if(!updating)text("pwa-update-status","Modo offline indisponível neste navegador. A atualização manual continua disponível.");});
})();
