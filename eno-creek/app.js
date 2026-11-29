(function(root){
'use strict';
const G=root.EnoGarden,T=root.CKTheory,A=root.CKArt;
if(!G||!T||!A){document.body.textContent='A game file did not load. Refresh the page.';return}
const $=id=>document.getElementById(id);
const SCREENS=['title','setup','rx','frame','play','done'];
const LIMIT=Object.freeze({cameraMs:30*60*1000,idleMs:5*60*1000,touchMs:60*60*1000,titleMs:3*60*1000,poseMs:125,frameGap:500,drawMs:50,motionMs:1200,voiceMs:7000,soundMs:15000,maxCanvas:1280});
const ui={screen:'title',mode:'ambient',placement:'front',voice:false,sound:false,notice:'',rest:false,needsReframe:false,calStage:'start'};
const garden={current:G.create(2031),title:G.create(1917),lastStep:0,lastDraw:0,started:performance.now(),pulseAt:-1e9};
const camera={generation:0,stream:null,model:null,pending:null,wake:null,status:'off',mirror:true,lastInfer:0,lastVideo:-1,lastValid:0,framedAt:0,started:0,lastActive:0,view:null,viewAt:0,viewCheck:true,frameWidth:0,frameHeight:0,settleUntil:0};
const movement={config:null,start:null,cycle:null,samples:[],lastMeasure:null,anchors:Array(33).fill(null),smooth:Array(33).fill(null),lastMotion:-1e9,preserve:0};
const runtime={raf:0,generation:0,lastSpeech:-1e9,soundContext:null,drop:null,lastSound:-1e9,soundSource:null,lastStatus:'',lastFrame:'',lastChip:''};
const video=$('video'),pose=$('pose'),pc=pose.getContext('2d'),edgeCanvas=document.createElement('canvas');
edgeCanvas.width=32;edgeCanvas.height=24;const ec=edgeCanvas.getContext('2d',{willReadFrequently:true});
if(!pc||!ec||SCREENS.some(id=>!$(id))){document.body.textContent='This browser cannot display the game.';return}
const jointLabels={knee:['Hip','Knee','Ankle'],slide:['Hip','Knee','Ankle'],march:['Shoulder','Hip','Knee'],ankle:['Knee','Ankle','Foot']};
const bodyChains=[[11,13,15],[12,14,16],[23,25,27],[24,26,28]];
function text(id,s){const e=$(id);if(e.textContent!==s)e.textContent=s}
function show(name){
 if(!SCREENS.includes(name))throw Error('Unknown screen');
 ui.screen=name;for(const id of SCREENS)$(id).hidden=id!==name;
 $('home').hidden=name==='title';runtime.lastStatus='';runtime.lastFrame='';
}
function speak(s,force=false){
 if(document.hidden||(!force&&!ui.voice))return;
 const n=performance.now();if(!force&&n-runtime.lastSpeech<LIMIT.voiceMs)return;
 try{
  const syn=root.speechSynthesis;if(!syn||!root.SpeechSynthesisUtterance){if(force)text('voice','Voice unavailable');return}
  if(force)syn.cancel();else if(syn.speaking)return;
  const u=new root.SpeechSynthesisUtterance(s);u.lang='en-US';u.rate=.88;u.volume=.76;
  u.onerror=()=>text('voice','Voice unavailable');syn.speak(u);runtime.lastSpeech=n;
 }catch(e){if(force)text('voice','Voice unavailable')}
}
function cancelSpeech(){try{root.speechSynthesis?.cancel()}catch(e){console.warn('Speech stop failed',e)}}
function initSound(){
 if(!ui.sound)return;
 try{
  if(!runtime.soundContext){
   const C=root.AudioContext||root.webkitAudioContext;if(!C)throw Error('Audio unsupported');
   const a=new C();runtime.soundContext=a;
   const n=Math.round(a.sampleRate*.38),buffer=a.createBuffer(1,n,a.sampleRate),d=buffer.getChannelData(0);let f=0,seed=773;
   for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;f=f*.82+.18*(seed/2147483648-1);const t=i/n;d[i]=f*Math.min(1,t*28)*Math.pow(1-t,2.8)}
   runtime.drop=buffer;
  }
  runtime.soundContext.resume().catch(e=>{ui.sound=false;text('sound','Sound unavailable');console.info('Audio blocked',e)});
 }catch(e){ui.sound=false;text('sound','Sound unavailable');console.info('Audio unsupported',e)}
}
function stopDrop(){if(runtime.soundSource){try{runtime.soundSource.stop()}catch(e){console.info('Sound already stopped',e)}runtime.soundSource=null}}
function dropSound(t){
 const a=runtime.soundContext;
 if(!ui.sound||!a||a.state!=='running'||!runtime.drop||document.hidden||t-runtime.lastSound<LIMIT.soundMs||runtime.soundSource)return;
 try{
  const src=a.createBufferSource(),lp=a.createBiquadFilter(),gain=a.createGain();
  src.buffer=runtime.drop;lp.type='bandpass';lp.frequency.value=1150;lp.Q.value=.45;gain.gain.value=.12;
  src.connect(lp).connect(gain).connect(a.destination);
  runtime.soundSource=src;src.onended=()=>{if(runtime.soundSource===src)runtime.soundSource=null};
  runtime.lastSound=t;src.start();
 }catch(e){runtime.soundSource=null;console.info('Drop sound unavailable',e)}
}
function resetMotion(){movement.anchors.fill(null);movement.smooth.fill(null);movement.samples.length=0;movement.lastMeasure=null;camera.framedAt=0;camera.lastValid=0;G.setBody(garden.current,[])}
function releaseWake(){const w=camera.wake;camera.wake=null;if(w)w.release().catch(e=>console.info('Wake lock release failed',e))}
async function acquireWake(){
 if(!camera.stream||camera.wake||document.hidden||!navigator.wakeLock?.request)return;
 const g=camera.generation;
 try{const w=await navigator.wakeLock.request('screen');if(g!==camera.generation||!camera.stream){await w.release();return}camera.wake=w;w.addEventListener('release',()=>{if(camera.wake===w)camera.wake=null})}
 catch(e){console.info('Wake lock unavailable',e)}
}
function stopCamera(){
 camera.generation++;const s=camera.stream;camera.stream=null;
 if(s)for(const track of s.getTracks())try{track.stop()}catch(e){console.warn('Track stop failed',e)}
 video.srcObject=null;camera.status='off';camera.lastVideo=-1;camera.lastInfer=0;camera.frameWidth=0;camera.frameHeight=0;camera.settleUntil=0;releaseWake();resetMotion();pc.clearRect(0,0,pose.width,pose.height);
}
function stopLoop(){runtime.generation++;cancelAnimationFrame(runtime.raf);runtime.raf=0}
function goHome(){
 stopCamera();stopLoop();stopDrop();cancelSpeech();ui.rest=false;ui.needsReframe=false;ui.notice='';movement.cycle=null;movement.config=null;movement.start=null;movement.preserve=0;
 garden.started=performance.now();garden.lastStep=0;garden.lastDraw=0;show('title');startLoop();
}
function setPlacement(p){
 if(!['front','rear','lap'].includes(p))return;ui.placement=p;
 for(const b of $('positions').querySelectorAll('button')){const yes=b.dataset.pos===p;b.classList.toggle('selected',yes);b.setAttribute('aria-pressed',String(yes))}
 $('setupArt').innerHTML=A.setup(p,$('exercise').value||'knee');
 text('setupTitle',p==='lap'?'Rest the phone on your lap.':p==='rear'?'A camera here. A creek on TV.':'Put the phone down.');
 text('setupText',p==='lap'?'Tap the water gently. The camera stays off; no exercise is measured.':p==='rear'?'Helper: mount the rear camera side-on; mirror the screen to a TV or let the helper view it.':'Helper: place the phone on a stable stand, then aim it at the comfortable player.');
 text('setupGo',p==='lap'?'Enter by touch':ui.mode==='guided'?'Choose exercise':'Open camera');
}
function setup(mode,pos='front'){
 ui.mode=mode;ui.rest=false;ui.notice='';ui.needsReframe=false;movement.preserve=0;
 show('setup');setPlacement(pos);speak('Ask a helper to place the phone. Adjust the camera, not the player.');
}
function placeCamera(target){const e=$('camera');$(target).appendChild(e);if(target==='frame')$(target).insertBefore(e,$(target).firstChild)}
function resizeCanvas(c){const r=c.getBoundingClientRect(),d=Math.min(root.devicePixelRatio||1,1.25),scale=Math.min(1,LIMIT.maxCanvas/Math.max(1,r.width*d,r.height*d));const w=Math.max(1,Math.round(r.width*d*scale)),h=Math.max(1,Math.round(r.height*d*scale));if(c.width!==w||c.height!==h){c.width=w;c.height=h}}
function makeGarden(){garden.current=G.create(2031);garden.started=performance.now();garden.lastStep=0;garden.lastDraw=0;movement.lastMotion=-1e9}
function startTouch(){
 stopCamera();makeGarden();ui.mode='touch';ui.rest=false;ui.notice='';ui.needsReframe=false;
 enterPlay();startLoop();
}
function enterPlay(){
 const touch=ui.mode==='touch';
 $('play').dataset.mode=ui.mode;
 $('liveSlot').hidden=touch;$('playSpace').classList.toggle('touch',touch);
 if(!touch)placeCamera('liveSlot');
 $('count').hidden=ui.mode!=='guided';$('progress').hidden=ui.mode!=='guided';
 text('end',touch?'Leave creek':'End camera');
 show('play');renderStatus();speak(touch?'Touch the water if you like. The creek is alive even when you rest.':'The creek is ready. Move only as approved. Rest whenever you need.');
}
function readRx(){
 const r=$('reps').value,h=$('hold').value;
 const cfg=r&&h!==''?T.prescription($('exercise').value,$('side').value,Number(r),Number(h)*1000):null;
 if(!cfg||!$('approved').checked){text('rxError','Enter the prescribed exercise, side, repetitions and hold. Confirm clinician approval.');return}
 movement.config=cfg;movement.preserve=0;makeGarden();startCamera();
}
function deadline(p,ms,msg){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(msg)),ms)})]).finally(()=>clearTimeout(timer))}
function loadModel(){
 if(camera.model)return Promise.resolve(camera.model);
 if(camera.pending)return camera.pending;
 const p=(async()=>{
  const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
  const v=await import(base+'/vision_bundle.mjs');
  if(!v.PoseLandmarker||!v.FilesetResolver)throw Error('Pose SDK did not load.');
  const files=await v.FilesetResolver.forVisionTasks(base+'/wasm');
  return v.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,minTrackingConfidence:.6,outputSegmentationMasks:false});
 })();
 camera.pending=p.then(m=>{camera.model=m;camera.pending=null;return m},e=>{camera.pending=null;throw e});
 camera.pending.catch(()=>{/* The camera request reports this rejection. */});return camera.pending;
}
function frameScreen(){
 placeCamera('frame');show('frame');camera.status='loading';ui.calStage='start';movement.start=null;movement.cycle=null;resetMotion();ui.needsReframe=false;ui.rest=false;camera.view=null;camera.viewAt=0;camera.viewCheck=true;
 $('capture').hidden=ui.mode!=='guided';$('capture').disabled=true;$('retry').hidden=true;runtime.lastChip='';
 text('frameTitle','Let the camera see you.');text('frameText','Helper: aim the phone until the needed joints are visible. Stay comfortable.');
 text('capture','Record start');text('frameError','');text('camLabel','Allow camera');renderChips(null);
}
function failCamera(g,msg){
 if(g!==camera.generation)return;
 stopCamera();stopLoop();show('frame');placeCamera('frame');text('camLabel','Camera off');text('frameTitle','Camera unavailable');text('frameError',msg);$('retry').hidden=false;$('capture').disabled=true;
 speak('Camera unavailable. Ask your helper to check the setup.');
}
async function startCamera(){
 if(ui.mode==='guided'&&!movement.config)return;
 stopCamera();stopLoop();const g=camera.generation;frameScreen();
 camera.started=camera.lastActive=performance.now();
 if(!root.isSecureContext||!navigator.mediaDevices?.getUserMedia){failCamera(g,'Use Chrome or Safari on this HTTPS page.');return}
 try{
  const request=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:ui.placement==='rear'?'environment':'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:20,max:24}}});
  request.then(m=>{if(g!==camera.generation)for(const t of m.getTracks())t.stop()},()=>{/* deadline reports the error */});
  const media=await deadline(request,30000,'Camera permission timed out.');
  if(g!==camera.generation)return;camera.stream=media;
  const track=media.getVideoTracks()[0];if(!track)throw Error('Camera has no video track.');
  camera.mirror=(track.getSettings?.().facingMode||(ui.placement==='rear'?'environment':'user'))!=='environment';
  video.classList.toggle('mirror',camera.mirror);video.srcObject=media;video.muted=true;
  track.addEventListener('ended',()=>{if(g===camera.generation){ui.notice='Camera disconnected. Your garden is safe.';if(ui.screen==='play')finish(false);else failCamera(g,'Camera disconnected. Retry.')}});
  text('camLabel','Live camera · loading body tracking');speak('Camera on. Ask your helper to aim the phone.');
  await deadline(video.play(),7000,'Camera preview did not start.');
  if(g!==camera.generation)return;acquireWake();startLoop();
  await deadline(loadModel(),45000,'Body tracking did not load. Retry or choose lap play.');
  if(g!==camera.generation)return;
  camera.status='ready';camera.lastInfer=0;camera.lastVideo=-1;text('camLabel','Find the body');
 }catch(e){
  failCamera(g,e?.name==='NotAllowedError'?'Camera permission denied. Allow it in browser settings and retry.':String(e?.message||'Camera unavailable.'));
 }
}
function renderChips(m){
 const names=ui.mode==='guided'?jointLabels[movement.config?.exercise]||[]:['Hip','Knee','Ankle'];
 const visible=m?.visible||[false,false,false],key=names.map((n,i)=>n+!!visible[i]).join('|');
 if(key===runtime.lastChip)return;runtime.lastChip=key;
 const row=$('joints');row.replaceChildren();
 for(let i=0;i<names.length;i++){const e=document.createElement('span');e.className=visible[i]?'ok':'';e.textContent=(visible[i]?'✓ ':'')+names[i];row.appendChild(e)}
}
function toBody(lm){
 const pts=Array(33).fill(null);
 if(!Array.isArray(lm)||lm.length<33)return pts;
 for(let i=0;i<33;i++)if(T.good(lm[i]))pts[i]={x:camera.mirror?1-lm[i].x:lm[i].x,y:lm[i].y};
 return pts;
}
function visibleBody(lm){
 if(!Array.isArray(lm)||lm.length<33)return {valid:false,visible:[false,false,false],ids:[]};
 const p=toBody(lm),left=[23,25,27].map(i=>!!p[i]),right=[24,26,28].map(i=>!!p[i]);
 const count=a=>a.filter(Boolean).length;
 const v=count(left)>=count(right)?left:right;
 const chain=bodyChains.find(ids=>ids.every(i=>!!p[i])&&Math.hypot(p[ids[0]].x-p[ids[2]].x,p[ids[0]].y-p[ids[2]].y)>.09);
 return {valid:!!chain,visible:v,ids:chain||[],body:p};
}
function drawPose(points,ids=[]){
 const w=video.videoWidth||640,h=video.videoHeight||480;if(pose.width!==w||pose.height!==h){pose.width=w;pose.height=h}
 pc.clearRect(0,0,w,h);const pairs=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]];
 for(const [a,b] of pairs){if(!points[a]||!points[b])continue;const active=ids.includes(a)&&ids.includes(b);pc.strokeStyle=active?'#edf1b5':'#b0dcca';pc.lineWidth=Math.max(3,w/(active?105:170));pc.lineCap='round';pc.beginPath();pc.moveTo(points[a].x*w,points[a].y*h);pc.lineTo(points[b].x*w,points[b].y*h);pc.stroke()}
 for(let i=11;i<33;i++){const p=points[i];if(!p)continue;pc.fillStyle=ids.includes(i)?'#f6efb8':'#c5e4bd';pc.beginPath();pc.arc(p.x*w,p.y*h,Math.max(3,w/150),0,6.283);pc.fill()}
}
function cameraShift(t){
 if(!camera.viewCheck||t-camera.viewAt<300)return false;camera.viewAt=t;
 try{
  ec.drawImage(video,0,0,32,24);const d=ec.getImageData(0,0,32,24).data,v=new Uint8Array(32*24);let n=0,changed=0;
  for(let y=0;y<24;y++)for(let x=0;x<32;x++){if(x>3&&x<28&&y>3&&y<20)continue;let k=(y*32+x)*4;v[n++]=(d[k]*.299+d[k+1]*.587+d[k+2]*.114)|0}
  if(camera.view)for(let i=0;i<n;i++)if(Math.abs(v[i]-camera.view[i])>34)changed++;
  const yes=!!camera.view&&changed/n>.48;camera.view=v;return yes;
 }catch(e){camera.viewCheck=false;console.warn('Camera-change heuristic unavailable; helper must verify framing.',e);return false}
}
function reframe(message){
 if(ui.mode!=='guided'||!movement.cycle)return;
 movement.preserve=movement.cycle.count;movement.cycle=T.reset(movement.cycle,'camera');ui.needsReframe=true;ui.rest=true;ui.notice=message;resetMotion();renderStatus();speak('Ask your helper to check the camera. Stay comfortable.');
}
function calibrationFrame(m,changed,t){
 renderChips(m);movement.lastMeasure=m;
 if(changed||!m.valid){movement.samples.length=0;$('capture').disabled=true; text('camLabel',changed?'Camera view changed':'Show required joints');text('frameError',changed?'Keep the phone stationary.':'Adjust the camera, not your body.');
  if(changed&&ui.calStage==='end'){movement.start=null;ui.calStage='start';text('capture','Record start');text('frameTitle','Record the starting position.')}return}
 movement.samples.push(m.value);if(movement.samples.length>T.LIMITS.maxSamples)movement.samples.shift();
 const reading=T.capture(movement.samples);$('capture').disabled=!reading;text('camLabel',reading?'Stable · ready':'Wait for a stable view');text('frameError','');camera.lastActive=t;
}
function capture(){
 if(ui.mode!=='guided'||ui.screen!=='frame'||camera.status!=='ready'||performance.now()-camera.lastInfer>350||!movement.lastMeasure?.valid)return;
 const reading=T.capture(movement.samples);if(!reading)return;
 if(ui.calStage==='start'){
  movement.start=reading;ui.calStage='end';movement.samples.length=0;$('capture').disabled=true;text('frameTitle','Record the approved endpoint.');text('frameText','Helper: record the clinician-approved range. Never increase movement for the camera.');text('capture','Record endpoint');speak('Record the approved endpoint. Do not move farther for the camera.');
 }else{
  const cal=T.calibration(movement.start,reading);if(!cal){text('frameError','The two positions are not distinguishable. Adjust the camera or use lap play. Do not move farther.');return}
  movement.cycle=T.create(movement.config,cal);if(!movement.cycle){text('frameError','Invalid calibration.');return}
  movement.cycle.count=movement.preserve;ui.needsReframe=false;ui.rest=false;ui.notice='';camera.lastActive=performance.now();enterPlay();
 }
}
function ambientMotion(points,t){
 if(ui.rest||ui.needsReframe)return;
 let strongest=null;
 for(let i=11;i<33;i++){
  const p=points[i];if(!p){movement.anchors[i]=null;movement.smooth[i]=null;continue}
  const old=movement.smooth[i],q=old?{x:old.x*.34+p.x*.66,y:old.y*.34+p.y*.66}:p;movement.smooth[i]=q;
  const a=movement.anchors[i];if(!a){movement.anchors[i]=q;continue}
  const d=Math.hypot(q.x-a.x,q.y-a.y);
  if(d>.22){movement.anchors[i]=q;continue}
  if(d>.014&&(!strongest||d>strongest.d))strongest={...q,d,id:i};
 }
 if(strongest&&t-movement.lastMotion>=LIMIT.motionMs){
  movement.lastMotion=t;camera.lastActive=t;
  for(let i=0;i<33;i++)movement.anchors[i]=movement.smooth[i];
  G.disturb(garden.current,strongest.x,strongest.y,.15);garden.pulseAt=t;dropSound(t);
 }
}
function guidedMotion(m,points,t,changed){
 const s=movement.cycle;if(!s||ui.rest||ui.needsReframe)return;
 if(changed){reframe('The camera view changed. Ask your helper to reframe.');return}
 const r=T.update(s,m.value,t,m.valid);movement.cycle=r.state;
 if(r.event==='lost'){ui.notice='Tracking interrupted. Return to the recorded start.';G.setBody(garden.current,[])}
 else if(r.event==='reset'||r.event==='hold-interrupted'){ui.notice='Return to your recorded start. Rest if needed.'}
 else if(m.valid)ui.notice='';
 if(r.event==='ready')speak(T.EXERCISES[movement.config.exercise].out);
 if(r.event==='endpoint'||r.event==='return'){
  const p=points[m.ids[1]];if(p){G.disturb(garden.current,p.x,p.y,0);garden.pulseAt=t;dropSound(t)}
  camera.lastActive=t;speak(r.event==='endpoint'&&r.state.phase==='HOLD'?'Hold only as prescribed.':'Return to the starting position.');
 }
 if(r.event==='rep'||r.event==='complete'){
  const p=points[m.ids[1]]||{x:.5,y:.6};G.completeCycle(garden.current,p.x,p.y,r.state.count,r.state.limit);garden.pulseAt=t;camera.lastActive=t;dropSound(t);
  if(r.event==='complete'){finish(true);return}
 }
}
function infer(t){
 if(!camera.stream||camera.status!=='ready'||!camera.model||video.readyState<2)return;
 if(video.videoWidth>0&&video.videoHeight>0){
  const different=camera.frameWidth>0&&(camera.frameWidth!==video.videoWidth||camera.frameHeight!==video.videoHeight);
  camera.frameWidth=video.videoWidth;camera.frameHeight=video.videoHeight;
  if(different)cameraOrientationChanged();
 }
 if(t<camera.settleUntil||t-camera.lastInfer<LIMIT.poseMs||video.currentTime===camera.lastVideo)return;
 const gap=camera.lastInfer>0&&t-camera.lastInfer>LIMIT.frameGap;
 camera.lastInfer=t;camera.lastVideo=video.currentTime;
 try{
  const result=camera.model.detectForVideo(video,t),lm=result?.landmarks?.[0]||null,stale=performance.now()-t>LIMIT.frameGap;
  const changed=cameraShift(t);
  const observed=ui.mode==='guided'?T.measure(lm,movement.config.exercise,movement.config.side,video.videoWidth,video.videoHeight):visibleBody(lm);
  const m=stale?{...observed,valid:false}:observed,points=toBody(lm);
  const valid=m.valid&&!changed&&!stale;
  drawPose(points,m.ids);$('camera').classList.toggle('ready',valid);
  text('camLabel',valid?'Body in view':changed?'Camera moved':'Adjust camera');
  if(valid){camera.lastValid=t;if(!camera.framedAt)camera.framedAt=t}
  else{camera.framedAt=0;movement.anchors.fill(null);movement.smooth.fill(null);G.setBody(garden.current,[])}
  if(ui.screen==='frame'){
   if(ui.mode==='guided'){if(gap)movement.samples.length=0;calibrationFrame({...m,valid},changed,t)}
   else{renderChips(m);text('frameError',valid?'':'Helper: adjust the phone until a limb is fully visible.');if(valid&&t-camera.framedAt>=650){camera.lastActive=t;enterPlay()}}
  }else if(ui.screen==='play'){
   G.setBody(garden.current,valid?points:[],ui.mode==='guided'?m.ids:[]);
   if(ui.mode==='guided')guidedMotion({...m,valid},points,t,changed);
   else if(valid)ambientMotion(points,t);
  }
 }catch(e){console.warn('Pose inference failed',e);if(ui.screen==='play'&&ui.mode==='guided'){reframe('Tracking failed.');stopCamera()}else if(ui.screen==='play'){ui.notice='Tracking failed. Your garden is still alive.';finish(false)}else failCamera(camera.generation,'Tracking failed. Retry camera.')}
}
function renderStatus(){
 if(ui.screen!=='play')return;
 let title='The creek listens.',hint='Move only as approved. Stillness is welcome.',note='Water continues, even in stillness.';
 if(ui.mode==='touch'){title='A small ripple.';hint='Tap anywhere on the water, or simply watch.';note='Lap play · no camera or exercise measurement.'}
 else if(ui.mode==='ambient'){
  if(ui.rest){title='Resting.';hint='The creek continues. Resume whenever ready.'}
  else if(performance.now()-camera.lastValid>1100){title='The creek waits.';hint='Ask a helper to adjust the camera. Stay comfortable.'}
  else if(performance.now()-movement.lastMotion<2200){title='Water responds.';hint='Watch the ripple travel outward.'}
  else{title='The creek settles.';hint='Rest or move gently whenever ready.'}
 }else{
  const s=movement.cycle,ex=T.EXERCISES[movement.config?.exercise];
  if(s){title=ui.needsReframe?'Reframe camera':ui.rest?'Resting':s.phase==='START'?'Return to start':s.phase==='OUT'?ex.out:s.phase==='HOLD'?'Hold as prescribed':s.phase==='RETURN'?ex.back:'Session complete';
   text('count',s.count+' / '+s.limit);$('fill').style.width=(ui.rest?0:s.progress*100)+'%'}
  hint=ui.notice||(ui.rest?'Completed repetitions are preserved.':'Only the prescribed movement counts.');
  note='Body tributaries · completed cycles restore habitat.';
 }
 text('playTitle',title);text('playHint',hint);text('fieldNote',note);text('rest',ui.needsReframe?'Reframe':ui.rest?'Resume':ui.mode==='touch'?'Make a ripple':'Rest');
}
function finish(complete){
 const count=movement.cycle?.count??movement.preserve;
 stopCamera();stopLoop();stopDrop();cancelSpeech();show('done');
 text('doneText',ui.mode==='guided'?count+' / '+movement.config.reps+' game-detected repetitions. Camera off. Not a medical assessment.':'Your garden remains. Camera off. Rest whenever you like.');
 $('done').querySelector('h2').textContent=complete?'Your creek is renewed.':'Leave it to grow.';
 resizeCanvas($('doneCanvas'));G.render($('doneCanvas'),garden.current);
 speak('Camera off. Rest comfortably.',ui.voice);
}
function rest(){
 if(ui.mode==='touch'){touch(.5,.55);return}
 if(ui.needsReframe){
  movement.preserve=movement.cycle?.count??movement.preserve;
  if(camera.stream&&camera.status==='ready'&&camera.model){
   frameScreen();camera.status='ready';camera.settleUntil=performance.now()+800;camera.lastActive=performance.now();camera.lastInfer=0;camera.lastVideo=-1;
   text('camLabel','Check the new camera view');startLoop();
  }else startCamera();
  return
 }
 ui.rest=!ui.rest;movement.anchors.fill(null);movement.smooth.fill(null);
 if(ui.mode==='guided'&&movement.cycle)movement.cycle=T.reset(movement.cycle,'rest');
 ui.notice='';if(!ui.rest)camera.lastActive=performance.now();renderStatus();speak(ui.rest?'Rest comfortably.':'Resume only when ready.');
}
function touch(x,y){
 if(ui.mode!=='touch'||ui.screen!=='play')return;
 const t=performance.now();if(t-movement.lastMotion<LIMIT.motionMs)return;
 movement.lastMotion=t;G.disturb(garden.current,x,y,.20);garden.pulseAt=t;dropSound(t);
}
function tick(t){
 const dt=garden.lastStep?Math.max(0,Math.min(.1,(t-garden.lastStep)/1000)):0;garden.lastStep=t;
 if(ui.screen==='title'){
  if(t-garden.started>LIMIT.titleMs){stopLoop();return}
  G.step(garden.title,dt);
  if(t-garden.lastDraw>=LIMIT.drawMs){resizeCanvas($('titleCanvas'));G.render($('titleCanvas'),garden.title);garden.lastDraw=t}
  return;
 }
 if(ui.screen==='play'){
  if(ui.mode==='touch'&&t-garden.started>LIMIT.touchMs){finish(false);return}
  G.step(garden.current,dt);
  if(t-garden.lastDraw>=LIMIT.drawMs){resizeCanvas($('world'));G.render($('world'),garden.current);garden.lastDraw=t;renderStatus()}
 }
 if(!['frame','play'].includes(ui.screen)||!camera.stream)return;
 if(t-camera.started>LIMIT.cameraMs||t-camera.lastActive>LIMIT.idleMs){if(ui.screen==='play')finish(false);else failCamera(camera.generation,'Camera off after inactivity. Retry when ready.');return}
 if(camera.status==='ready'&&camera.lastInfer>0&&t-camera.lastInfer>LIMIT.frameGap){
  G.setBody(garden.current,[]);movement.samples.length=0;movement.lastMeasure=null;camera.framedAt=0;movement.anchors.fill(null);movement.smooth.fill(null);
  if(ui.screen==='frame'){$('capture').disabled=true;text('camLabel','Waiting for fresh video')}
  else if(ui.mode==='guided'&&movement.cycle&&!ui.needsReframe){movement.cycle=T.reset(movement.cycle,'gap');ui.notice='Tracking interrupted. Return to the recorded start.'}
 }
 infer(t);
}
// Presentation resize is deliberately independent from camera movement.
function displayResized(){
 garden.lastDraw=0;
 if(ui.screen==='done'){const c=$('doneCanvas');resizeCanvas(c);G.render(c,garden.current)}
 else if(ui.screen==='title'&&!runtime.raf){const c=$('titleCanvas');resizeCanvas(c);G.render(c,garden.title)}
}
function cameraOrientationChanged(){
 if(!camera.stream||!['frame','play'].includes(ui.screen))return;
 camera.settleUntil=performance.now()+800;camera.view=null;camera.viewAt=0;
 resetMotion();pc.clearRect(0,0,pose.width,pose.height);
 if(ui.mode==='guided'){
  if(ui.screen==='play'){
   if(!ui.needsReframe)reframe('Phone orientation changed. Ask your helper to check the new view and record the positions again.');
  }else{
   movement.start=null;ui.calStage='start';$('capture').disabled=true;
   text('capture','Record start');text('frameTitle','Record the starting position.');text('frameText','Helper: check the new phone angle before recording.');
   text('frameError','Camera turned. Record both positions again.');
  }
 }else{ui.notice='Camera turned. Adjust the phone if needed.'}
 text('camLabel','Checking the new view');
}
function startLoop(){
 stopLoop();const g=runtime.generation;garden.lastStep=0;
 const loop=t=>{
  if(g!==runtime.generation)return;
  if(!document.hidden)tick(t);
  if(g===runtime.generation&&['title','frame','play'].includes(ui.screen))runtime.raf=requestAnimationFrame(loop);
 };
 runtime.raf=requestAnimationFrame(loop);
}
$('begin').onclick=()=>{stopLoop();setup('ambient')};$('lap').onclick=()=>{stopLoop();setup('ambient','lap')};$('guided').onclick=()=>{stopLoop();setup('guided')};
for(const b of $('positions').querySelectorAll('button'))b.onclick=()=>setPlacement(b.dataset.pos);
$('setupGo').onclick=()=>{if(ui.placement==='lap'){startTouch();return}if(ui.mode==='guided'){show('rx');$('exerciseArt').innerHTML=A.demonstration($('exercise').value||'knee');return}makeGarden();startCamera()};
$('setupVoice').onclick=()=>speak('Ask a helper to place the phone on a stable stand. Begin about five to eight feet away if useful. Adjust the phone until your limbs are visible. Use the front camera when the screen faces you, or the rear camera with a television or helper. For lap play, the camera stays off. Move only as approved and rest whenever needed.',true);
$('rxBack').onclick=()=>show('setup');$('exercise').onchange=()=>{$('exerciseArt').innerHTML=A.demonstration($('exercise').value||'knee')};$('rxGo').onclick=readRx;
$('capture').onclick=capture;$('retry').onclick=startCamera;$('frameBack').onclick=()=>{stopCamera();stopLoop();if(movement.preserve){finish(false);return}show(ui.mode==='guided'?'rx':'setup')};
$('rest').onclick=rest;$('end').onclick=()=>finish(false);$('home').onclick=goHome;$('again').onclick=goHome;
$('world').addEventListener('pointerup',e=>{const r=$('world').getBoundingClientRect();touch(T.clamp((e.clientX-r.left)/Math.max(1,r.width)),T.clamp((e.clientY-r.top)/Math.max(1,r.height)))});
$('voice').onclick=()=>{ui.voice=!ui.voice;$('voice').setAttribute('aria-pressed',String(ui.voice));text('voice',ui.voice?'Voice on':'Voice off');if(ui.voice)speak('Spoken instructions on.',true);else cancelSpeech()};
$('sound').onclick=()=>{ui.sound=!ui.sound;$('sound').setAttribute('aria-pressed',String(ui.sound));text('sound',ui.sound?'Sound on':'Sound off');if(ui.sound)initSound();else stopDrop()};
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopDrop();cancelSpeech();if(camera.stream){if(ui.screen==='play')finish(false);else failCamera(camera.generation,'Camera off because the page was interrupted.')}}else if(camera.stream)acquireWake()});
root.addEventListener('pagehide',()=>{stopCamera();stopLoop();stopDrop();cancelSpeech()});
G.completeCycle(garden.title,.46,.56,1,1);$('setupArt').innerHTML=A.setup('front');show('title');startLoop();
if(root.EnoDisplay)root.EnoDisplay.create({button:$('maximize'),label:$('maxLabel'),app:$('app'),note:$('displayNote'),onResize:displayResized,onOrientation:cameraOrientationChanged});
else{$('maximize').disabled=true;$('displayNote').hidden=false;text('displayNote','Fullscreen control did not load. You can still rotate your phone.');}
})(window);