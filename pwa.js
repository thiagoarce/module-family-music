/* Progressive enhancement only; keep legacy TV browsers on the ordinary web app. */
(function(){
"use strict";
var promptEvent=null,registration=null,updating=false;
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
bind("pwa-update",function(){if(!registration||!registration.waiting){text("pwa-update-status","Nenhuma atualização aguardando.");return;}if(!confirm("Atualizar agora? A reprodução e o pareamento temporário podem ser interrompidos."))return;updating=true;registration.waiting.postMessage({type:"ACTIVATE_FAMILY_UPDATE"});text("pwa-update-status","Atualizando…");});
function checkWaiting(){hidden("pwa-update",!(registration&&registration.waiting&&navigator.serviceWorker.controller));if(registration&&registration.waiting&&navigator.serviceWorker.controller)text("pwa-update-status","Nova versão disponível. Atualize quando terminar de assistir.");}
status();
if(tv||!("serviceWorker" in navigator)||!window.isSecureContext)return;
navigator.serviceWorker.addEventListener("controllerchange",function(){if(updating){updating=false;location.reload();}});
navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).then(function(reg){
 registration=reg;checkWaiting();reg.addEventListener("updatefound",function(){var w=reg.installing;if(w)w.addEventListener("statechange",checkWaiting);});reg.update().catch(function(){});
 // Some browsers activate a waiting worker after the other app windows close.
 // Explicitly request the new controller only on a user-approved update.
 if(reg.waiting)checkWaiting();
}).catch(function(){text("pwa-update-status","Modo offline indisponível neste navegador. O player continua funcionando.");});
})();
