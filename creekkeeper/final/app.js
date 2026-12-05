(function(root){
'use strict';
const T=root.CKTheory,A=root.CKArt;
if(!T||!A){document.body.textContent='Creekkeeper files did not load. Refresh the page.';return}
const $=id=>document.getElementById(id);
const screens=['title','setup','prescribe','calibrate','game','done'];
const MAX_SESSION_MS=30*60*1000,MAX_IDLE_MS=5*60*1000,INFER_MS=115;
const ui={screen:'title',placement:'front',voice:false,mode:null,notice:'',calStage:'start',preserve:0};
const sensor={generation:0,stream:null,model:null,modelPending:null,raf:0,wake:null,lastFrame:-1,lastInfer:-1,started:0,lastActivity:0,mirror:true,modelStatus:'idle',error:'',track:null};
const session={config:null,start:null,cal:null,cycle:null,samples:[],landmarks:[],measure:null,anchor:null,background:null,bgCheckAt:0,manualRest:false,needsReframe:false,pulseAt:-1e9,lastCue:'',lastSpeech:-1e9,touchCount:0,lastRender:0,worldHealth:0,backgroundUnavailable:false};
const fishScene=()=>$('scene').value==='lousewatch' && !!root.LousewatchScene;
let clearedAt=-Infinity,fishAudio=null;
function unlockFishAudio(){
 if(!ui.voice||!fishScene())return;
 try{const Context=root.AudioContext||root.webkitAudioContext;if(!Context)return;
 fishAudio??=new Context();fishAudio.resume().catch(()=>{});}catch{}
}
function countedFish(n){
 if(ui.voice&&fishScene()&&fishAudio)root.LousewatchScene.confirmed?.(fishAudio,fishAudio.destination,n);
}
function selectScene(){
 document.getElementById('app').classList.toggle('fish-world',fishScene());
 if(fishScene())root.LousewatchScene.load();
 setText('worldTitle',fishScene()?'Clear the salmon.':'Bring the creek back.');
 setText('sceneIntro',fishScene()?'Each completed repetition clears a salmon. In lap mode, a tap clears one.':'Move as approved. Watch the water, plants and animals respond.');
 world.setAttribute('aria-label',fishScene()?'Salmon and optical cleaning robot':'Watershed with the tracked body as branching water channels');
}
function drawFish(canvas,t,count,goal,progress,resting,pulseAge){
 root.LousewatchScene.draw(canvas.getContext('2d'),canvas.width,canvas.height,{time:t/1000,count,goal,progress,resting,pulseAge});
}
const video=$('video'),pose=$('pose'),world=$('world'),pc=pose.getContext('2d');
const borderCanvas=document.createElement('canvas');borderCanvas.width=32;borderCanvas.height=24;
const borderContext=borderCanvas.getContext('2d',{willReadFrequently:true});
const jointLabels={knee:['Hip','Knee','Ankle'],slide:['Hip','Knee','Ankle'],march:['Shoulder','Hip','Knee'],ankle:['Knee','Ankle','Foot']};
function assertDOM(){return screens.every(id=>!!$(id))&&!!video&&!!pc&&!!world&&!!borderContext}
if(!assertDOM()){document.body.textContent='A required screen did not load. Refresh the page.';return}
function setText(id,text){const e=$(id);if(e.textContent!==text)e.textContent=text}
function say(text,force=false){
 if(!force&&!ui.voice)return;
 if(!force&&performance.now()-session.lastSpeech<2500)return;
 try{
  const api=root.speechSynthesis;if(!api||!root.SpeechSynthesisUtterance){if(force)setText('voice','Voice unavailable');return}
  if(force)api.cancel();else if(api.speaking)return;
  const u=new root.SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.86;u.volume=.8;
  u.onerror=()=>{if(ui.voice)setText('voice','Voice unavailable')};
  api.speak(u);session.lastSpeech=performance.now();
 }catch(e){if(force)setText('voice','Voice unavailable')}
}
function stopSpeech(){try{root.speechSynthesis?.cancel()}catch(e){console.warn('Speech could not be cancelled',e)}}
function show(name){
 if(!screens.includes(name))throw Error('Unknown screen');
 ui.screen=name;
 for(const id of screens)$(id).hidden=id!==name;
 $('home').hidden=name==='title';
}
function cameraMirror(x){return sensor.mirror?1-x:x}
function moveCameraPanel(dest){$(dest).appendChild($('cameraDock'));$('cameraDock').classList.toggle('ready',false)}
function setPlacement(value){
 if(!['front','rear','lap'].includes(value))return;
 ui.placement=value;
 for(const b of $('placements').querySelectorAll('button')){const selected=b.dataset.choice===value;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))}
 $('setupArt').innerHTML=A.setup(value,$('exercise').value||'knee');
 setText('setupTitle',value==='lap'?'Phone on your lap.':value==='rear'?'Camera faces you. TV shows the creek.':'Put the phone down.');
 setText('setupText',value==='lap'?'Rest the phone securely on your lap. This is touch play; no camera or repetition counting.':value==='rear'?'Helper: mount the rear camera side-on. Start about 5–8 feet away, then adjust framing. Mirror to a TV.':'Helper: start about 5–8 feet away, side-on to the movement. Adjust the phone until the joints fit.');
 setText('setupNext',value==='lap'?'Play by touch':'Next');
}
function clearSession(keepConfig=false){
 clearedAt=-Infinity;
 session.start=null;session.cal=null;session.cycle=null;session.samples=[];session.landmarks=[];session.measure=null;session.anchor=null;session.background=null;session.backgroundUnavailable=false;session.bgCheckAt=0;session.manualRest=false;session.needsReframe=false;session.lastCue='';session.touchCount=0;session.worldHealth=0;session.pulseAt=-1e9;session.lastRender=0;
 if(!keepConfig)session.config=null;
}
function stopCamera(){
 sensor.generation++;cancelAnimationFrame(sensor.raf);sensor.raf=0;
 const media=sensor.stream;sensor.stream=null;
 if(media)for(const t of media.getTracks())try{t.stop()}catch(e){console.warn('Camera track stop failed',e)}
 video.srcObject=null;
 const lock=sensor.wake;sensor.wake=null;if(lock)lock.release().catch(e=>console.warn('Wake lock release failed',e));
 sensor.lastFrame=-1;sensor.lastInfer=-1;sensor.modelStatus='idle';
 pc.clearRect(0,0,pose.width,pose.height);
}
async function wake(){
 if(!sensor.stream||sensor.wake||document.hidden||!navigator.wakeLock?.request)return;
 const g=sensor.generation;
 try{
  const l=await navigator.wakeLock.request('screen');
  if(g!==sensor.generation||!sensor.stream){await l.release();return}
  sensor.wake=l;l.addEventListener('release',()=>{if(sensor.wake===l)sensor.wake=null});
 }catch(e){console.info('Screen wake lock unavailable',e)}
}
function goHome(){
 stopCamera();stopSpeech();ui.mode=null;ui.preserve=0;ui.notice='';clearSession();
 show('title');
}
function deadline(p,ms,label){
 let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms)})]).finally(()=>clearTimeout(timer));
}
function model(){
 if(sensor.model)return Promise.resolve(sensor.model);
 if(sensor.modelPending)return sensor.modelPending;
 // The only dynamic import is a pinned, public SDK. Loading is optional for touch play.
 const p=(async()=>{
  const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
  const v=await import(base+'/vision_bundle.mjs');
  if(!v.FilesetResolver||!v.PoseLandmarker)throw Error('Pose SDK unavailable');
  const files=await v.FilesetResolver.forVisionTasks(base+'/wasm');
  return v.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,minTrackingConfidence:.6,outputSegmentationMasks:false});
 })();
 sensor.modelPending=p.then(m=>{sensor.model=m;sensor.modelPending=null;return m},e=>{sensor.modelPending=null;throw e});
 sensor.modelPending.catch(()=>{/* the initiating camera request reports this error */});
 return sensor.modelPending;
}
function setCalError(msg){setText('calError',msg)}
function calibrationScreen(preserve=0){
 ui.mode='guided';ui.preserve=preserve;ui.calStage='start';
 session.start=null;session.cal=null;session.samples=[];session.measure=null;session.landmarks=[];session.anchor=null;session.background=null;session.backgroundUnavailable=false;session.bgCheckAt=0;session.needsReframe=false;session.manualRest=false;session.cycle=null;
 moveCameraPanel('calibrate'); // append below then place at top
 $('calibrate').insertBefore($('cameraDock'),$('calibrate').firstChild);
 $('capture').disabled=true;$('retry').hidden=true;
 setText('calTitle','Frame the movement.');setText('calText','Helper: aim at the required joints. '+T.EXERCISES[session.config.exercise].view+'.');setText('capture','Record start');setCalError('');
 show('calibrate');renderJoints(null);
}
function handleCameraError(g,msg){
 if(g!==sensor.generation)return;
 stopCamera();sensor.error=msg;setText('cameraLabel','Camera off');setCalError(msg);$('retry').hidden=false;$('capture').disabled=true;
 say('The camera is unavailable. Ask your helper to check the setup.');
}
async function startCamera(){
 if(!session.config)return;
 stopCamera();const g=sensor.generation;
 sensor.error='';sensor.modelStatus='loading';sensor.started=performance.now();sensor.lastActivity=sensor.started;
 setText('cameraLabel','Allow camera');setCalError('');$('retry').hidden=true;$('capture').disabled=true;
 if(!root.isSecureContext||!navigator.mediaDevices?.getUserMedia){handleCameraError(g,'Open the HTTPS game in Chrome or Safari.');return}
 let request;
 try{
  request=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:ui.placement==='rear'?'environment':'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:20,max:24}}});
  request.then(m=>{if(g!==sensor.generation)for(const t of m.getTracks())t.stop()},()=>{/* handled by deadline below */});
  const media=await deadline(request,30000,'Camera permission timed out.');
  if(g!==sensor.generation)return;
  sensor.stream=media;
  const track=media.getVideoTracks()[0];
  if(!track)throw Error('No video track was returned.');
  sensor.mirror=(track.getSettings?.().facingMode|| (ui.placement==='rear'?'environment':'user'))!=='environment';
  video.classList.toggle('mirror',sensor.mirror);video.muted=true;video.srcObject=media;
  track.addEventListener('ended',()=>{if(g===sensor.generation){if(ui.screen==='game'){requireReframe('Camera disconnected.');stopCamera()}else handleCameraError(g,'Camera disconnected. Retry with your helper.')}});
  setText('cameraLabel','Live camera · loading tracking');
  say('Camera on. Ask your helper to aim the phone at the required joints.');
  await deadline(video.play(),7000,'The camera preview could not start.');
  if(g!==sensor.generation)return;
  wake();
  // Camera is visible now; nothing counts while the model is unavailable.
  await deadline(model(),45000,'Body tracking did not load. Try again or use touch play.');
  if(g!==sensor.generation)return;
  sensor.modelStatus='ready';sensor.lastInfer=-1;sensor.lastFrame=-1;setText('cameraLabel','Find the required joints');
  startLoop();
 }catch(e){
  const msg=e?.name==='NotAllowedError'?'Camera permission denied. Allow it in browser settings, then retry.':e?.name==='NotFoundError'?'No camera found on this device.':String(e?.message||'Camera could not start.');
  handleCameraError(g,msg);
 }
}
function renderJoints(m){
 const names=jointLabels[session.config?.exercise]||[];
 const row=$('joints');
 // Three fixed chips, rebuilt only when their text changes.
 const key=names.map((n,i)=>n+String(!!m?.visible?.[i])).join('|');
 if(row.dataset.key===key)return;
 row.dataset.key=key;row.replaceChildren();
 for(let i=0;i<names.length;i++){const p=document.createElement('span');p.className='joint'+(m?.visible?.[i]?' ok':'');p.textContent=(m?.visible?.[i]?'✓ ':'')+names[i];row.appendChild(p)}
}
function drawPose(lm,m){
 const w=video.videoWidth||640,h=video.videoHeight||480;
 if(pose.width!==w||pose.height!==h){pose.width=w;pose.height=h}
 pc.clearRect(0,0,w,h);
 if(!lm||!m?.ids)return;
 const selected=m.ids;
 const links=[[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];
 function draw(a,b,active){if(!T.good(lm[a])||!T.good(lm[b]))return;pc.strokeStyle=active?'#d6f1a4':'#d4e0c676';pc.lineWidth=active?Math.max(4,w/100):Math.max(2,w/220);pc.lineCap='round';pc.beginPath();pc.moveTo(cameraMirror(lm[a].x)*w,lm[a].y*h);pc.lineTo(cameraMirror(lm[b].x)*w,lm[b].y*h);pc.stroke()}
 for(const pair of links)draw(pair[0],pair[1],false);
 for(let i=1;i<selected.length;i++)draw(selected[i-1],selected[i],true);
 for(const id of selected){const p=lm[id];if(!T.good(p))continue;pc.fillStyle='#eaf8b8';pc.beginPath();pc.arc(cameraMirror(p.x)*w,p.y*h,Math.max(4,w/115),0,Math.PI*2);pc.fill()}
}
function backgroundShift(now){
 // Conservative framing-change heuristic, not a camera-position or distance measurement.
 if(session.backgroundUnavailable||now-session.bgCheckAt<300)return false;session.bgCheckAt=now;
 try{
  borderContext.drawImage(video,0,0,32,24);
  const raw=borderContext.getImageData(0,0,32,24).data,edge=[];
  for(let y=0;y<24;y++)for(let x=0;x<32;x++){if(x>3&&x<28&&y>3&&y<20)continue;const k=(y*32+x)*4;edge.push((raw[k]*.299+raw[k+1]*.587+raw[k+2]*.114)|0)}
  const prev=session.background;session.background=edge;
  if(!prev||prev.length!==edge.length)return false;
  let n=0;for(let i=0;i<edge.length;i++)if(Math.abs(edge[i]-prev[i])>32)n++;
  return n/edge.length>.48;
 }catch(e){session.backgroundUnavailable=true;console.warn('Frame change check unavailable; helper must verify framing',e);return false}
}
function clearSamples(){session.samples=[];$('capture').disabled=true}
function captureFrame(m,t,changed){
 renderJoints(m);
 const good=m.valid&&!changed;
 $('cameraDock').classList.toggle('ready',good);
 if(!good){clearSamples();setText('cameraLabel',changed?'Camera view changed':m.reason==='small'?'Move phone closer':'Show required joints');setCalError(changed?'Keep the phone stationary.':m.reason==='small'?'Ask the helper to bring the phone closer.':'Adjust the phone, not your body.');if(changed&&ui.calStage==='end'){session.start=null;ui.calStage='start';setText('capture','Record start');setText('calTitle','Record the starting position.')}return}
 session.samples.push(m.value);if(session.samples.length>T.LIMITS.maxSamples)session.samples.shift();
 const reading=T.capture(session.samples);
 $('capture').disabled=!reading;setText('cameraLabel',reading?'Stable · ready to record':'Hold the recorded position comfortably');
 setCalError('');
}
function capture(){
 if(ui.screen!=='calibrate'||sensor.modelStatus!=='ready'||!session.measure?.valid||performance.now()-sensor.lastInfer>350)return;
 const reading=T.capture(session.samples);if(!reading){setCalError('Wait for a stable view.');return}
 if(ui.calStage==='start'){
  session.start=reading;ui.calStage='end';clearSamples();
  setText('calTitle','Record the approved endpoint.');setText('calText','Helper: record only the endpoint prescribed for this player. Never extend farther to satisfy the game.');setText('capture','Record endpoint');
  say('Record the approved endpoint. Do not move farther for the camera.');
 }else{
  const cal=T.calibration(session.start,reading);
  if(!cal){setCalError('The two positions are not distinguishable. Reposition the camera or use touch play; do not increase the range.');return}
  session.cal=cal;session.cycle=T.create(session.config,cal);
  if(!session.cycle){setCalError('The prescription or calibration is invalid.');return}
  session.cycle.count=ui.preserve;session.worldHealth=ui.preserve/session.config.reps;session.samples=[];session.manualRest=false;session.needsReframe=false;session.anchor=null;sensor.lastActivity=performance.now();
  if(ui.preserve>=session.config.reps){finish(true);return}
  moveCameraPanel('gameCam');$('gameCam').hidden=false;$('game').querySelector('.game-body').classList.remove('touch-mode');$('phases').hidden=false;show('game');renderGame();say('Return to your recorded starting position. The creek will respond when you move.');
 }
}
function requireReframe(reason){
 if(ui.mode!=='guided'||!session.cycle)return;
 session.cycle=T.reset(session.cycle,'camera');session.needsReframe=true;session.manualRest=true;session.landmarks=[];ui.notice=reason+' Ask your helper to reframe and record the positions again.';renderGame();
}
function processCycle(m,t,changed){
 if(!session.cycle||session.needsReframe||session.manualRest)return;
 if(changed){requireReframe('The camera view or lighting changed.');return}
 const result=T.update(session.cycle,m.value,t,m.valid);session.cycle=result.state;
 if(result.event==='lost'){ui.notice='Tracking interrupted. Rest while your helper checks the camera. Start again from the recorded position.';session.landmarks=[]}
 else if(result.event==='reset'){ui.notice='Return to your recorded start. Do not increase the movement.'}
 else if(result.event==='hold-interrupted'){ui.notice='Hold interrupted. Rest or return to your approved starting position.'}
 else if(result.event!=='none'||m.valid){ui.notice=''}
 if(result.event==='ready'){say(T.EXERCISES[session.config.exercise].out)}
 if(result.event==='endpoint'){sensor.lastActivity=t;session.pulseAt=t;if(session.cycle.phase==='HOLD')say('Hold only as prescribed.');else say('Return to your starting position.')}
 if(result.event==='return')say('Return to your starting position.');
 if(result.event==='rep'||result.event==='complete'){clearedAt=t;countedFish(session.cycle.count);sensor.lastActivity=t;session.pulseAt=t;session.worldHealth=session.cycle.count/session.cycle.limit;say(result.event==='complete'?'Session complete. Rest comfortably.':'Water clears. Rest whenever you need.')}
 if(result.event==='complete'){renderGame();finish(true);return}
 renderGame();
}
function infer(t){
 if(!sensor.stream||sensor.modelStatus!=='ready'||!sensor.model||video.readyState<2)return;
 if(t-sensor.lastInfer<INFER_MS||video.currentTime===sensor.lastFrame)return;
 const frameGap=sensor.lastInfer>=0&&t-sensor.lastInfer>T.LIMITS.maxGapMs;
 sensor.lastInfer=t;sensor.lastFrame=video.currentTime;
 if(frameGap&&ui.screen==='calibrate')clearSamples();
 try{
  const r=sensor.model.detectForVideo(video,t),lm=r?.landmarks?.[0]||null;
  const stale=performance.now()-t>T.LIMITS.maxGapMs;
  const observed=T.measure(lm,session.config.exercise,session.config.side,video.videoWidth,video.videoHeight);
  const m=stale?{...observed,valid:false,reason:'stale'}:observed;
  const changed=backgroundShift(t);
  session.measure=m;
  const valid=m.valid&&!changed;
  session.landmarks=valid?m.ids.map(id=>({id,x:cameraMirror(lm[id].x),y:lm[id].y})):[];drawPose(lm,m);
  if(valid&&session.anchor){if(Math.hypot(m.anchor.x-session.anchor.x,m.anchor.y-session.anchor.y)>.006)sensor.lastActivity=t}
  if(valid)session.anchor=m.anchor;else session.anchor=null;
  if(ui.screen==='calibrate')captureFrame(m,t,changed);
  else if(ui.screen==='game'){setText('cameraLabel',valid?'Joints tracked':changed?'View changed':'Tracking lost');$('cameraDock').classList.toggle('ready',valid);processCycle(m,t,changed)}
 }catch(e){
  session.measure=null;session.landmarks=[];clearSamples();
  if(ui.screen==='game')requireReframe('Body tracking failed.');
  else{setCalError('Body tracking failed. Retry the camera.');$('retry').hidden=false}
  stopCamera();console.warn('Pose inference failed',e);
 }
}
function renderGame(){
 if(ui.screen!=='game')return;
 if(ui.mode==='touch'){
  setText('gameTitle',session.touchCount>=5?(fishScene()?'Salmon cleared':'Creek restored'):(fishScene()?'Tap to clear a salmon':'Touch the water'));setText('count',session.touchCount+' / 5');setText('gameText','Touch play · no exercise measurement.');$('movement').style.width=(session.touchCount/5*100)+'%';return
 }
 const s=session.cycle;if(!s)return;
 const ex=T.EXERCISES[session.config.exercise];
 const title=session.needsReframe?'Camera needs adjustment':session.manualRest?'Resting':s.phase==='START'?'Return to start':s.phase==='OUT'?ex.out:s.phase==='HOLD'?'Hold as prescribed':s.phase==='RETURN'?ex.back:'Session complete';
 setText('gameTitle',title);setText('count',s.count+' / '+s.limit);
 setText('gameText',ui.notice||(session.manualRest?'Your completed repetitions are saved.':'Move only within your approved range. Rest whenever needed.'));
 $('movement').style.width=(session.manualRest||session.needsReframe?0:s.progress*100)+'%';
 const stages=['START','OUT','HOLD','RETURN'],chips=$('phases').children;
 for(let i=0;i<4;i++){chips[i].classList.toggle('active',!session.manualRest&&stages[i]===s.phase);chips[i].classList.toggle('past',stages.indexOf(s.phase)>i);if(i===2)chips[i].hidden=s.holdMs===0}
 setText('rest',session.needsReframe?'Reframe camera':session.manualRest?'Resume':'Rest');
}
function drawWorld(t){
 if(ui.screen!=='game'||t-session.lastRender<50)return;
 session.lastRender=t;const r=world.getBoundingClientRect(),d=Math.min(root.devicePixelRatio||1,1.25);
 const w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));
 if(world.width!==w||world.height!==h){world.width=w;world.height=h}
 if(fishScene()){
  const touch=ui.mode==='touch',resting=!touch&&(session.needsReframe||session.manualRest||!session.measure?.valid);
  drawFish(world,t,touch?session.touchCount:session.cycle?.count||0,touch?5:session.config.reps,resting?0:session.cycle?.progress||0,resting,(t-clearedAt)/1000);return
 }
 A.creek(world,{time:t,health:session.worldHealth,points:ui.mode==='guided'&&!session.manualRest?session.landmarks:[],progress:session.cycle?.progress||0,pulseAge:(t-session.pulseAt)/1000,lost:session.needsReframe||!!(ui.mode==='guided'&&!session.measure?.valid)});
}
function startLoop(){
 cancelAnimationFrame(sensor.raf);
 const g=sensor.generation;
 const loop=t=>{
  if(g!==sensor.generation||!['calibrate','game'].includes(ui.screen))return;
  if(document.hidden){sensor.raf=requestAnimationFrame(loop);return}
  if(sensor.stream&&(t-sensor.started>MAX_SESSION_MS||t-sensor.lastActivity>MAX_IDLE_MS)){if(ui.screen==='game')finish(false);else handleCameraError(g,'The camera turned off after inactivity. Retry when ready.');return}
  if(ui.mode==='guided'){
   if(ui.screen==='calibrate'&&sensor.lastInfer>=0&&t-sensor.lastInfer>500){session.measure=null;clearSamples();setText('cameraLabel','Waiting for a fresh camera frame')}
   if(sensor.stream&&sensor.modelStatus==='ready'&&t-sensor.lastInfer>700&&sensor.lastInfer>=0&&ui.screen==='game'&&!session.manualRest){session.cycle=T.reset(session.cycle,'gap');session.landmarks=[];session.measure=null;ui.notice='Tracking paused. Return to the recorded starting position.';renderGame()}
   infer(t);
  }
  drawWorld(t);
  if(g===sensor.generation&&['calibrate','game'].includes(ui.screen))sensor.raf=requestAnimationFrame(loop);
 };
 sensor.raf=requestAnimationFrame(loop);
}
function finish(complete){
 const done=ui.mode==='guided'?session.cycle?.count||ui.preserve:session.touchCount;
 const total=ui.mode==='guided'?session.config?.reps||0:5;
 stopCamera();stopSpeech();show('done');const canvas=$('doneWorld'),bounds=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.round(bounds.width));canvas.height=Math.max(1,Math.round(bounds.height));if(fishScene())drawFish(canvas,0,done,total,0,true,99);else A.creek(canvas,{time:0,health:session.worldHealth,points:[],progress:0,pulseAge:99,lost:false});
 setText('doneTitle',complete?(fishScene()?'Salmon cleared.':'Creek restored.'):'Enough for now.');
 setText('doneText',ui.mode==='guided'?done+' / '+total+' game-detected repetitions. This is not a medical assessment. Rest comfortably.':fishScene()?done+' / '+total+' salmon cleared by touch.':'The creek is here whenever you want to return.');
 say(complete?'Session complete. Rest comfortably.':'Camera off. Rest comfortably.',ui.voice);
}
function touchStart(){
 unlockFishAudio();
 stopCamera();clearSession();ui.mode='touch';ui.notice='';$('gameCam').hidden=true;$('game').querySelector('.game-body').classList.add('touch-mode');$('phases').hidden=true;
 setText('rest',fishScene()?'Clear one salmon':'Make a ripple');setText('end','Finish');show('game');renderGame();startLoop();
}
function touchEvent(){
 if(ui.mode!=='touch'||ui.screen!=='game')return;
 const now=performance.now();if(now-session.pulseAt<500)return;
 if(session.touchCount>=5)return;clearedAt=now;session.touchCount=Math.min(5,session.touchCount+1);countedFish(session.touchCount);session.worldHealth=session.touchCount/5;session.pulseAt=now;renderGame();if(session.touchCount===5)say(fishScene()?'The salmon are clear.':'The creek is restored.');
}
function rest(){
 if(ui.mode==='touch'){touchEvent();return}
 if(!session.cycle)return;
 if(session.needsReframe){const count=session.cycle.count;calibrationScreen(count);if(sensor.stream&&sensor.modelStatus==='ready'){startLoop()}else startCamera();return}
 session.manualRest=!session.manualRest;session.cycle=T.reset(session.cycle,'rest');session.landmarks=[];ui.notice='';
 if(!session.manualRest){sensor.lastActivity=performance.now();say('Return to your recorded starting position.')}else say('Rest comfortably.');
 renderGame();
}
function beginPrescription(){
 if(ui.placement==='lap'){touchStart();return}
 show('prescribe');$('prescribeArt').innerHTML=A.demonstration($('exercise').value||'knee');say('Helper: choose the exercise and repetitions already prescribed.');
}
function readPrescription(){
 unlockFishAudio();
 const ex=$('exercise').value,side=$('side').value,repsText=$('reps').value,holdText=$('hold').value;
 if(!repsText||holdText===''){setText('rxError','Enter prescribed repetitions and hold.');return}
 const config=T.prescription(ex,side,Number(repsText),Number(holdText)*1000);
 if(!config||!$('approved').checked){setText('rxError','Choose the approved exercise, side, count and hold; confirm the clinician’s prescription.');return}
 clearSession();session.config=config;ui.notice='';$('gameCam').hidden=false;setText('end','End');calibrationScreen(0);startCamera();
}
$('titleArt').innerHTML=A.title();$('setupArt').innerHTML=A.setup('front');$('prescribeArt').innerHTML=A.demonstration('knee');
if(new URLSearchParams(location.search).get('scene')==='lousewatch')$('scene').value='lousewatch';
$('scene').onchange=selectScene;selectScene();
$('begin').onclick=()=>{show('setup');setPlacement(ui.placement);say('Ask a helper to place the phone. Keep the player comfortable.')};
$('quickTouch').onclick=()=>{show('setup');setPlacement('lap')};
$('hearIntro').onclick=()=>say('Put the phone on a stable table or stand. Have a helper aim the camera at the required joints. Adjust the camera, not the player. A television can mirror the screen. Choose a prescribed exercise only with your clinician’s approval. Rest at any time. Touch play on your lap does not use a camera.',true);
$('voice').onclick=()=>{ui.voice=!ui.voice;if(ui.voice)unlockFishAudio();else fishAudio?.suspend().catch(()=>{});$('voice').setAttribute('aria-pressed',String(ui.voice));setText('voice',ui.voice?'Voice on':'Listen');if(ui.voice)say('Spoken instructions on.',true);else stopSpeech()};
$('home').onclick=goHome;$('again').onclick=goHome;
$('placements').querySelectorAll('button').forEach(b=>b.onclick=()=>setPlacement(b.dataset.choice));
$('setupNext').onclick=beginPrescription;$('rxBack').onclick=()=>show('setup');$('exercise').onchange=()=>{$('prescribeArt').innerHTML=A.demonstration($('exercise').value||'knee')};
$('cameraStart').onclick=readPrescription;$('capture').onclick=capture;
$('calBack').onclick=()=>{const partial=ui.preserve;stopCamera();if(partial>0){session.cycle={count:partial};finish(false)}else show('prescribe')};
$('retry').onclick=()=>{ui.calStage='start';session.start=null;session.samples=[];setText('capture','Record start');startCamera()};
$('rest').onclick=rest;$('end').onclick=()=>finish(ui.mode==='touch'&&session.touchCount===5);world.addEventListener('pointerup',touchEvent);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){stopSpeech();if(sensor.stream&&ui.screen==='game'){requireReframe('The app was interrupted.');stopCamera()}else if(sensor.stream&&ui.screen==='calibrate'){handleCameraError(sensor.generation,'The app was interrupted. Retry the camera.')}}else if(sensor.stream)wake()
});
root.addEventListener('pagehide',()=>{stopSpeech();stopCamera()});
show('title');
})(window);