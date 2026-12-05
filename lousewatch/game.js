import {fallbackOcean,random} from './water.js';
import {makeWaterSound} from './sound.js';
const waterSound=makeWaterSound();
let audible=true;
try{audible=localStorage.getItem('lousewatch.sound')!=='off'}catch{}
waterSound.enable(audible);
const $=s=>document.getElementById(s),game=$('game'),scope=$('scope'),ctx=scope.getContext('2d'),stage=$('ocean');
let ocean=null,W=0,H=0,mode='ready',clock=0,elapsed=0,left=60,cleared=0,lost=0,serial=0,fishAge=0,depart=-1,direction=1,active=[],pointer=null,focus=-1,charge=0,pulse=null,msgUntil=0,pose={x:.5,y:.40,dir:1,scale:1},coords={marks:[],origin:{x:0,y:0}},previous=performance.now();
const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
const gen=random(34),salt=Array.from({length:32},()=>({x:gen(),y:gen(),s:.5+gen()*1.15,drift:gen()*.009+.004}));
function resize(){W=game.clientWidth;H=game.clientHeight;const p=Math.min(devicePixelRatio||1,1.65);scope.width=Math.round(W*p);scope.height=Math.round(H*p);ctx.setTransform(p,0,0,p,0,0);ocean?.size(W,H)}
new ResizeObserver(resize).observe(game);resize();
// Phones use the lightweight swim cycle rendered from the procedural model.
if(!matchMedia('(pointer: coarse)').matches && Math.min(innerWidth,innerHeight)>610){
 import('./ocean.js').then(({createOcean})=>{ocean=createOcean(stage);resize()}).catch(()=>{});
}

const tiltButton=$('tilt');
let tiltEnabled=false,tiltPending=false,tiltTimeout=0,neutral=null,aim={x:.5,y:.5},tiltTarget={x:.5,y:.5};
tiltButton.hidden=!window.DeviceOrientationEvent;
function disableTilt(message){
 clearTimeout(tiltTimeout);
 window.removeEventListener('deviceorientation',onTilt);
 window.removeEventListener('orientationchange',recenter);
 tiltEnabled=false;tiltPending=false;neutral=null;aim={x:.5,y:.5};tiltTarget={...aim};
 release();
 tiltButton.textContent='Tilt off';tiltButton.setAttribute('aria-pressed','false');tiltButton.setAttribute('aria-label','Enable tilt aiming');
 if(message){announce(message);if(mode==='play')signal(message,3);else tiltButton.textContent='Touch only'}
}
function recenter(){neutral=null;aim={x:.5,y:.5};tiltTarget={...aim}}
function onTilt(e){
 if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
 if(!neutral){
  neutral={b:e.beta,g:e.gamma};tiltEnabled=true;tiltPending=false;clearTimeout(tiltTimeout);
  tiltButton.textContent='Tilt on';tiltButton.setAttribute('aria-pressed','true');tiltButton.setAttribute('aria-label','Switch to touch aiming');
  announce('Tilt to aim. Hold anywhere on the water to focus.');
 }
 const rad=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;
 const g=e.gamma-neutral.g,b=(e.beta-neutral.b+540)%360-180;
 const clamp=v=>Math.max(.015,Math.min(.985,v));
 tiltTarget={x:clamp(.5+(g*Math.cos(rad)+b*Math.sin(rad))/48),y:clamp(.5+(b*Math.cos(rad)-g*Math.sin(rad))/48)};
}
tiltButton.onclick=async()=>{
 if(tiltEnabled||tiltPending){disableTilt();return}
 tiltPending=true;tiltButton.textContent='Starting…';
 try{
  if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')throw new Error();
  if(!tiltPending)return;
  window.addEventListener('deviceorientation',onTilt);window.addEventListener('orientationchange',recenter);
  tiltTimeout=setTimeout(()=>{if(!tiltEnabled)disableTilt('Motion unavailable. Hold a mark to focus.')},3000);
 }catch{disableTilt('Motion unavailable. Hold a mark to focus.')}
};
function signal(text,duration=1.5){$('hint').textContent=text;msgUntil=clock+duration}
function announce(text){$('announce').textContent=text}
const menu=$('options');
function soundLabel(){const button=$('sound');button.textContent=audible?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(audible))}
soundLabel();
$('sound').onclick=async()=>{
 audible=!audible;waterSound.enable(audible);soundLabel();
 try{localStorage.setItem('lousewatch.sound',audible?'on':'off')}catch{}
 if(audible){if(await waterSound.unlock())waterSound.pulse();else $('sound').textContent='Audio unavailable'}
};
$('menu').onclick=()=>{if(mode==='play')show('paused');menu.showModal()};
menu.addEventListener('close',()=>{if(mode==='paused')$('primary').focus()});
function release(){waterSound.focus(0);if(pointer&&typeof pointer.id==='number'&&scope.hasPointerCapture(pointer.id))scope.releasePointerCapture(pointer.id);pointer=null;focus=-1;charge=0}
let shownSec=-1,shownCount=-1;
function hud(){const sec=Math.ceil(left);if(sec!==shownSec){$('time').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');shownSec=sec}if(cleared!==shownCount){$('score').textContent=cleared+' / 6';shownCount=cleared}}
function show(m){
mode=m;game.dataset.mode=m;const play=m==='play',paused=m==='paused';
$('panel').hidden=play;$('readout').hidden=!play;$('hint').hidden=!play;$('secondary').hidden=!paused;
waterSound.water(play);
if(play){scope.focus({preventScroll:true});return}
release();
if(paused){$('name').textContent='Paused';$('copy').textContent='';$('primary').textContent='Resume'}
if(m==='won'||m==='over'){const win=m==='won';$('name').textContent=win?'All clear.':'Dive ended.';const seconds=Math.ceil(elapsed);$('copy').textContent=win?'Six salmon swam clear in '+seconds+' seconds. '+(lost?lost+' passed with lice still attached.':'Every fish in your shift left clean.'):'You cleared '+cleared+' of 6 salmon. Keep your thumb on each amber mark until the ring closes.';$('primary').textContent='Dive again';announce($('copy').textContent)}
$('primary').focus({preventScroll:true})
}
function nextFish(first=false){serial++;fishAge=first?4.95:0;depart=-1;direction=serial%2?1:-1;active=serial<3?[serial===1?1:0]:serial<6?[0,1]:[0,1,2];focus=-1;charge=0}
function begin(){release();left=60;elapsed=0;cleared=0;lost=0;serial=0;pulse=null;nextFish(true);hud();show('play');signal(tiltEnabled?'Tilt to aim · hold the water to focus':'Hold an amber mark to focus',3)}
function startOrResume(restart=false){if(audible)void waterSound.unlock();if(mode==='paused'&&!restart)show('play');else begin()}
$('primary').onclick=()=>startOrResume();
$('secondary').onclick=()=>{menu.close();startOrResume(true)};

document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='play')show('paused');void waterSound.sleep()}});
window.addEventListener('blur',()=>{if(mode==='play')show('paused')});
scope.onpointerdown=e=>{if(mode!=='play'||pointer||e.button!==0)return;e.preventDefault();scope.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,id:e.pointerId}};
scope.onpointermove=e=>{if(pointer?.id===e.pointerId){pointer.x=e.clientX;pointer.y=e.clientY}};
scope.onpointerup=scope.onpointercancel=scope.onlostpointercapture=e=>{if(pointer?.id===e.pointerId)release()};
let choice=0;
window.addEventListener('keydown',e=>{if(menu.open||sourceDialog.open)return;if(e.code==='Escape'&&(mode==='play'||mode==='paused')){if(mode==='play')show('paused');else startOrResume();return}if(mode!=='play'||document.activeElement!==scope)return;if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();choice=(choice+(e.code==='ArrowRight'?1:-1)+active.length)%Math.max(active.length,1);release()}if(e.code==='Space'&&!e.repeat&&active.length){e.preventDefault();pointer={id:'key',x:0,y:0}}});
window.addEventListener('keyup',e=>{if(e.code==='Space'&&pointer?.id==='key')release()});
function alivePose(dt){fishAge+=dt;let life=10.8-Math.min(2.2,serial*.22),progress=fishAge/life;let x=-.29+1.58*progress;
if(depart>=0){depart+=dt;x+=depart*.95;if(depart>1.08){nextFish();return alivePose(0)}}
else if(progress>1.08){lost++;signal('Fish passed · watch for the next',1.1);nextFish();return alivePose(0)}
return {x:direction===1?x:1-x,y:.49+.067*Math.sin(serial*1.7+fishAge*.58)+.028*Math.sin(fishAge*1.24),scale:1,dir:direction}
}
function lock(dt){
if(!pointer||!active.length||depart>=0){focus=-1;charge=0;waterSound.focus(0);return}
const pt=coords.marks[active[choice%active.length]];
if(tiltEnabled&&typeof pointer.id==='number'){pointer.x=aim.x*W;pointer.y=aim.y*H}
if(pointer.id==='key'&&pt){pointer.x=pt.x;pointer.y=pt.y}
const radius=Math.max(32,Math.min(47,W*.084));
let best=-1,dist=Infinity;for(const i of active){const p=coords.marks[i];if(p.x<7||p.x>W-7)continue;const d=Math.hypot(pointer.x-p.x,pointer.y-p.y);if(d<dist&&d<(focus===i?radius*1.3:radius)){best=i;dist=d}}
if(best!==focus){focus=best;charge=0}
if(best<0){waterSound.focus(0);signal(tiltEnabled?'Tilt the sight onto an amber mark':'Slide onto an amber mark',.25);return}
charge+=dt/.49;waterSound.focus(Math.min(1,charge));if(charge<1)return;waterSound.focus(0);
pulse={t:clock,x:coords.marks[best].x,y:coords.marks[best].y,from:{...coords.origin}};active=active.filter(i=>i!==best);focus=-1;charge=0;choice=0;waterSound.pulse();if(!quiet)navigator.vibrate?.(16);
if(active.length){signal(active.length+' more on this fish',1);return}
cleared++;waterSound.cleared(cleared);depart=0;hud();signal('Salmon cleared',1.25);announce('Salmon cleared. '+cleared+' of six.');if(cleared===6){show('won')}
}
function disc(x,y,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function line(x,y,X,Y,stroke,width=1){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
function marker(p,selected,ready=false){const {x,y}=p,r=ready?12:Math.max(15,Math.min(20,W*.041));ctx.save();
disc(x,y,5.2,'#5b3b1d');ctx.fillStyle='#e9ab60';ctx.beginPath();ctx.ellipse(x,y,3,4.4,-.5,0,7);ctx.fill();for(let i=0;i<3;i++)line(x-4,y-2+i*2,x+4,y+i*2,'#ffcf81',.8);
const c=selected?'#c3ffbb':'#ffca7c';ctx.lineWidth=1.55;ctx.strokeStyle=c;
for(let i=0;i<4;i++){const a=i*Math.PI/2+.19;ctx.beginPath();ctx.arc(x,y,r,a,a+1.12);ctx.stroke()}
if(selected){ctx.lineWidth=3.4;ctx.beginPath();ctx.arc(x,y,r+5,-Math.PI/2,-Math.PI/2+charge*6.28);ctx.stroke()}
ctx.restore()}
function glass(){
for(const a of salt){const x=((a.x+clock*a.drift*.35)%1)*W,y=((a.y+1-(clock*a.drift)%1)%1)*H;disc(x,y,a.s,'rgba(186,235,224,'+(.15+a.s*.08)+')')}
if(mode==='ready')marker(coords.marks[1],false,true);
if(mode==='play'&&tiltEnabled){
 const x=aim.x*W,y=aim.y*H;
 ctx.strokeStyle='#e1fff4';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.stroke();
 for(const dx of [-1,1]){line(x+dx*12,y,x+dx*17,y,'#e1fff4');line(x,y+dx*12,x,y+dx*17,'#e1fff4')}
}
if(mode==='play'){for(const i of active)marker(coords.marks[i],i===focus);if(pointer&&focus<0) {ctx.strokeStyle='#d6e9db85';ctx.lineWidth=1;ctx.beginPath();ctx.arc(pointer.x,pointer.y,9,0,7);ctx.stroke()}}
if(pulse){const age=clock-pulse.t;if(age<.42){ctx.save();ctx.globalAlpha=1-age/.42;if(age<.18){ctx.shadowColor='#2dff8c';ctx.shadowBlur=9;line(pulse.from.x,pulse.from.y,pulse.x,pulse.y,'#90ffb3',2.2)}ctx.strokeStyle='#aaffba';ctx.lineWidth=2;ctx.beginPath();ctx.arc(pulse.x,pulse.y,8+age*70,0,7);ctx.stroke();ctx.restore()}else pulse=null}
}
function frame(now){const real=Math.max(0,(now-previous)/1000),dt=Math.min(.075,real);previous=now;
if(mode!=='paused')clock+=dt;
if(tiltEnabled){const blend=1-Math.exp(-18*dt);aim.x+=(tiltTarget.x-aim.x)*blend;aim.y+=(tiltTarget.y-aim.y)*blend}
if(mode==='play'){left=Math.max(0,left-real);elapsed+=real;if(!left){hud();show('over')}else{pose=alivePose(dt);hud();if(clock>msgUntil&&$('hint').textContent)$('hint').textContent=''}}
else if(mode==='ready'||mode==='won'||mode==='over'){const wide=W/H>1.25;pose={x:(wide?.59:.50)+.027*Math.sin(clock*.33),y:(wide?.43:.40)+.018*Math.sin(clock*.6),dir:1,scale:wide?1.14:1.04}}
ctx.clearRect(0,0,W,H);coords=ocean?ocean.draw(quiet?clock*.48:clock,pose):fallbackOcean(ctx,W,H,clock,pose);if(mode==='play')lock(dt);glass();requestAnimationFrame(frame)}
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();ocean=null;stage.style.visibility='hidden';if(mode==='play')show('paused')});
requestAnimationFrame(frame);

const sourceDialog=$('reference');
$('frames').onclick=()=>{
 const img=sourceDialog.querySelector('img');
 if(!img.hasAttribute('src'))img.src=img.dataset.file;
 menu.close();sourceDialog.showModal();
};
