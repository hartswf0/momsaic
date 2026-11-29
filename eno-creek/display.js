(function(root){
'use strict';
const doc=root.document;
function create(options){
 const button=options.button,label=options.label,app=options.app,note=options.note;
 let expanded=false,pending=false,disposed=false;
 const fullscreenElement=()=>doc.fullscreenElement||doc.webkitFullscreenElement||null;
 function nativeFullscreen(){return !!fullscreenElement()}
 function paint(){
  if(disposed)return;
  const full=nativeFullscreen(),on=full||expanded;
  app.dataset.expanded=String(on);button.setAttribute('aria-pressed',String(on));
  label.textContent=full?'Exit full':expanded?'Restore':'Full screen';
  button.setAttribute('aria-label',full?'Exit full screen':expanded?'Restore standard layout':'Full screen');
  button.title=button.getAttribute('aria-label');
  button.disabled=pending;
  if(full||!expanded)note.hidden=true;
 }
 function fallback(){
  expanded=true;note.textContent=(root.navigator.standalone||root.matchMedia?.('(display-mode: standalone)').matches)?'Expanded app view. Rotate freely.':'Expanded view. Browser bars may remain; on iPhone, use Safari → Share → Add to Home Screen.';
  note.hidden=false;
 }
 async function toggle(){
  if(pending||disposed)return;
  pending=true;paint();
  try{
   if(nativeFullscreen()){
    const exit=doc.exitFullscreen||doc.webkitExitFullscreen;
    if(typeof exit==='function'){await exit.call(doc);expanded=false}
    else{note.textContent='Use your browser’s exit-full-screen control.';note.hidden=false}
   }else if(expanded){expanded=false;note.hidden=true}
   else{
    const target=doc.documentElement,request=target.requestFullscreen||target.webkitRequestFullscreen;
    if(typeof request==='function'&&doc.fullscreenEnabled!==false){
     try{
      await request.call(target);
      if(!nativeFullscreen())fallback();
     }catch(e){console.info('Native fullscreen unavailable; using expanded layout.',e);fallback()}
    }else fallback();
   }
  }catch(e){console.warn('Fullscreen transition failed.',e);note.textContent='Use the browser’s fullscreen control, or rotate your phone.';note.hidden=false}
  finally{pending=false;paint();options.onResize()}
 }
 function changed(){if(disposed)return;if(nativeFullscreen()){expanded=false;note.hidden=true}paint();options.onResize()}
 function orient(){if(disposed)return;options.onOrientation();options.onResize()}
 button.addEventListener('click',toggle);
 doc.addEventListener('fullscreenchange',changed);doc.addEventListener('webkitfullscreenchange',changed);
 root.addEventListener('resize',options.onResize,{passive:true});
 const orientation=root.screen?.orientation;
 if(orientation?.addEventListener)orientation.addEventListener('change',orient);
 else root.addEventListener('orientationchange',orient,{passive:true});
 root.addEventListener('pagehide',dispose,{once:true});
 function dispose(){if(disposed)return;disposed=true;button.removeEventListener('click',toggle);doc.removeEventListener('fullscreenchange',changed);doc.removeEventListener('webkitfullscreenchange',changed);root.removeEventListener('resize',options.onResize);if(orientation?.removeEventListener)orientation.removeEventListener('change',orient);else root.removeEventListener('orientationchange',orient);root.removeEventListener('pagehide',dispose)}
 paint();
 return Object.freeze({toggle,dispose});
}
root.EnoDisplay=Object.freeze({create});
})(window);