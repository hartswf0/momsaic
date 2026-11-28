(function(root){
'use strict';
const LIMITS=Object.freeze({columns:12,rows:8,fish:12,bugs:7,seeds:44,drifters:44,ripples:12,maxLandmarks:33,maxDt:.1});
const LINKS=Object.freeze([[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[27,29],[29,31],[24,26],[26,28],[28,30],[30,32]]);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
function random(g){g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296}
function create(seed=2031){
 const g={seed:seed>>>0,t:0,cells:new Float32Array(LIMITS.columns*LIMITS.rows),growth:new Float32Array(LIMITS.columns*LIMITS.rows),fish:[],bugs:[],plants:[],drift:[],ripples:[],body:Array(33).fill(null),active:new Set(),trace:0};
 for(let i=0;i<g.cells.length;i++){g.cells[i]=.10+random(g)*.13;g.growth[i]=g.cells[i]*.4}
 for(let i=0;i<LIMITS.fish;i++)g.fish.push({x:random(g),y:.20+random(g)*.67,a:random(g)*Math.PI*2,speed:.016+random(g)*.035,phase:random(g)*6.28,kind:i%3});
 for(let i=0;i<LIMITS.bugs;i++)g.bugs.push({x:.12+random(g)*.76,y:.25+random(g)*.65,a:random(g)*6.28,speed:.008+random(g)*.016,phase:random(g)*6.28});
 for(let i=0;i<LIMITS.seeds;i++)g.plants.push({x:.07+random(g)*.86,y:.12+random(g)*.79,h:.5+random(g)*.8,phase:random(g)*6.28});
 for(let i=0;i<LIMITS.drifters;i++)g.drift.push({x:random(g),y:random(g),s:random(g),phase:random(g)*6.28});
 return g;
}
function cell(g,x,y){const i=Math.min(LIMITS.columns-1,Math.floor(clamp(x)*LIMITS.columns)),j=Math.min(LIMITS.rows-1,Math.floor(clamp(y)*LIMITS.rows));return j*LIMITS.columns+i}
function habitat(g,x,y){return g.growth[cell(g,x,y)]}
function health(g){let sum=0;for(let i=0;i<g.cells.length;i++)sum+=g.cells[i];return sum/g.cells.length}
function setBody(g,landmarks,ids=[]){
 const next=Array(33).fill(null);
 if(Array.isArray(landmarks)){
  for(let i=0;i<Math.min(33,landmarks.length);i++){const p=landmarks[i];if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)next[i]={x:p.x,y:p.y}}
 }
 g.body=next;g.active=new Set(ids.filter(i=>Number.isInteger(i)&&i>=0&&i<33).slice(0,33));
}
function disturb(g,x,y,amount=0){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(amount))return false;
 x=clamp(x);y=clamp(y);amount=clamp(amount,0,.45);
 if(g.ripples.length>=LIMITS.ripples)g.ripples.shift();
 g.ripples.push({x,y,age:0,amplitude:.55+amount});
 g.trace=Math.min(1,g.trace+.35);
 if(amount>0){
  for(let j=0;j<LIMITS.rows;j++)for(let i=0;i<LIMITS.columns;i++){
   const dx=(i+.5)/LIMITS.columns-x,dy=(j+.5)/LIMITS.rows-y,d=Math.hypot(dx,dy);
   const k=j*LIMITS.columns+i,falloff=Math.max(0,1-d/.46);
   g.cells[k]=Math.min(1,g.cells[k]+amount*falloff*falloff);
  }
 }
 return true;
}
function completeCycle(g,x,y,done,total){
 if(!Number.isInteger(done)||!Number.isInteger(total)||total<1||done<1||done>total)return false;
 // A prescribed cycle adds local habitat and establishes a nondecreasing global floor.
 disturb(g,x,y,.24);
 const floor=.15+.70*done/total;
 for(let i=0;i<g.cells.length;i++)g.cells[i]=Math.max(g.cells[i],floor);
 return true;
}
function updateAnimal(g,a,dt,swim){
 const step=.07,heading=a.a,left=heading-.78,right=heading+.78;
 const l=habitat(g,a.x+Math.cos(left)*step,a.y+Math.sin(left)*step),r=habitat(g,a.x+Math.cos(right)*step,a.y+Math.sin(right)*step);
 let turn=(r-l)*1.35+(random(g)-.5)*.8;
 for(let i=0;i<g.ripples.length;i++){
  const p=g.ripples[i],dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy);
  if(d>.025&&d<.32){const desired=Math.atan2(dy,dx),err=Math.atan2(Math.sin(desired-a.a),Math.cos(desired-a.a));turn+=err*.6*(1-p.age/4)}
 }
 a.a=(a.a+turn*dt+Math.PI*4)%(Math.PI*2);
 const speed=a.speed*(swim?.8+.25*Math.sin(g.t*.7+a.phase):.6);
 a.x+=Math.cos(a.a)*speed*dt;a.y+=Math.sin(a.a)*speed*dt;
 if(a.x<.045||a.x>.955){a.x=clamp(a.x,.045,.955);a.a=Math.PI-a.a}
 if(a.y<.13||a.y>.94){a.y=clamp(a.y,.13,.94);a.a=-a.a}
}
function step(g,dt){
 if(!Number.isFinite(dt)||dt<0)return false;dt=Math.min(dt,LIMITS.maxDt);
 g.t=(g.t+dt)%36000;g.trace*=Math.exp(-dt*.7);
 for(let i=0;i<g.cells.length;i++)g.growth[i]+=(g.cells[i]-g.growth[i])*(1-Math.exp(-dt*.18));
 for(let i=g.ripples.length-1;i>=0;i--){g.ripples[i].age+=dt;if(g.ripples[i].age>=4)g.ripples.splice(i,1)}
 for(const f of g.fish)updateAnimal(g,f,dt,true);
 for(const b of g.bugs)updateAnimal(g,b,dt,false);
 for(const p of g.drift){p.x=(p.x+dt*(.007+.009*p.s))%1;p.y=(p.y+dt*(.009+.005*Math.sin(g.t*.25+p.phase))+1)%1}
 return true;
}
function rgba(r,g,b,a){return 'rgba('+r+','+g+','+b+','+a+')'}
function oval(c,x,y,rx,ry,fill){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);c.fillStyle=fill;c.fill()}
function line(c,a,b,stroke,width){c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=stroke;c.lineWidth=width;c.lineCap='round';c.stroke()}
function mapped(p,w,h){return {x:w*(.08+.84*p.x),y:h*(.12+.80*p.y)}}
function drawFish(c,f,w,h,s,alpha,t){
 c.save();c.globalAlpha=alpha;c.translate(f.x*w,f.y*h);c.rotate(f.a);c.scale(s,s);
 c.fillStyle=['#d8d7a2','#b8d2be','#d5bb91'][f.kind];c.beginPath();c.moveTo(16,0);c.quadraticCurveTo(-1,-10,-15,0);c.quadraticCurveTo(-1,10,16,0);c.fill();
 c.beginPath();c.moveTo(-13,0);c.lineTo(-24,-7+Math.sin(t*3+f.phase)*2);c.lineTo(-22,7);c.closePath();c.fill();oval(c,11,-2,1.6,1.6,'#243d34');c.restore();
}
function drawBug(c,b,w,h,s,alpha){
 c.save();c.globalAlpha=alpha;c.translate(b.x*w,b.y*h);c.rotate(b.a);c.scale(s,s);oval(c,0,0,3.8,8,'#bba678');for(let i=-1;i<=1;i++){line(c,{x:-2,y:i*4},{x:-8,y:i*4-3},'#c0b08a',1.2);line(c,{x:2,y:i*4},{x:8,y:i*4-3},'#c0b08a',1.2)}c.restore();
}
function render(canvas,g){
 const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');if(!c||w<1||h<1)return false;
 const s=Math.max(.45,Math.min(w,h)/380),t=g.t;
 c.fillStyle='#203a33';c.fillRect(0,0,w,h);
 // Field of sediment and growing patches, painted independently rather than as a global level.
 const cw=w/LIMITS.columns,ch=h/LIMITS.rows;
 for(let j=0;j<LIMITS.rows;j++)for(let i=0;i<LIMITS.columns;i++){
  const k=j*LIMITS.columns+i,v=g.growth[k],x=(i+.5)*cw,y=(j+.5)*ch;
  const gr=c.createRadialGradient(x,y,0,x,y,Math.max(cw,ch)*.91);
  gr.addColorStop(0,rgba(Math.round(133-65*v),Math.round(108+43*v),Math.round(70+69*v),.32+.18*v));gr.addColorStop(1,'rgba(52,74,61,0)');c.fillStyle=gr;c.fillRect(x-cw*1.2,y-ch*1.2,cw*2.4,ch*2.4);
 }
 // Contour marks and drifting suspended sediment: slow, independent, no scrolling.
 c.lineWidth=.8*s;
 for(let i=0;i<19;i++){c.beginPath();let x=w*(i/18),a=Math.sin(i*.86)*w*.09;c.moveTo(x-w*.12,0);c.bezierCurveTo(x+a,h*.29,x-a-w*.12,h*.71,x+w*.05,h);c.strokeStyle='rgba(190,214,170,0.085)';c.stroke()}
 for(const p of g.drift){const v=habitat(g,p.x,p.y);oval(c,p.x*w,p.y*h,(.5+p.s*1.7)*s,(.5+p.s)*s,rgba(218,228,181,.09+.21*v))}
 for(const p of g.plants){const v=habitat(g,p.x,p.y);if(v<.13)continue;const x=p.x*w,y=p.y*h,len=(12+v*32)*p.h*s,lean=Math.sin(t*.48+p.phase)*4*s;c.save();c.globalAlpha=clamp(v*1.55);for(let j=-1;j<=1;j++){c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+j*len*.4+lean,y-len*.55,x+j*len*.45+lean,y-len);c.quadraticCurveTo(x+j*len*.16,y-len*.38,x,y);c.fillStyle=['#8bb078','#b2c89a','#679879'][j+1];c.fill()}c.restore()}
 for(let i=0;i<g.fish.length;i++){const f=g.fish[i],v=habitat(g,f.x,f.y),alpha=clamp((v-.12)*1.7+(i<2?.18:0));if(alpha>.025)drawFish(c,f,w,h,s*(.55+(i%4)*.12),alpha,t)}
 for(const b of g.bugs){const v=habitat(g,b.x,b.y);if(v>.27)drawBug(c,b,w,h,s*.83,clamp((v-.25)*1.7))}
 // Tracked bones are flowing tributaries, not a separate diagnostic overlay.
 for(const [a,b] of LINKS){if(!g.body[a]||!g.body[b])continue;const p=mapped(g.body[a],w,h),q=mapped(g.body[b],w,h),active=g.active.has(a)&&g.active.has(b);
  line(c,p,q,active?'#183b35c9':'#213f3a9c',(active?23:15)*s);line(c,p,q,active?'#90d8c4dd':'#80b6a6aa',(active?10:6)*s);
  const f=(t*.19+a*.113)%1;oval(c,p.x+(q.x-p.x)*f,p.y+(q.y-p.y)*f,(active?3.3:2.1)*s,(active?3.3:2.1)*s,'#ecf0c3');
 }
 for(let i=0;i<33;i++){const p=g.body[i];if(!p)continue;if(i<11)continue;const a=mapped(p,w,h),selected=g.active.has(i),r=(selected?7.5:4)*s;oval(c,a.x,a.y,r*1.9,r*1.35,'#c6e3b72a');oval(c,a.x,a.y,r,r*.75,selected?'#f1edb1':'#bddac0')}
 for(const p of g.ripples){const a=mapped(p,w,h),r=(9+p.age*42)*s,alpha=(1-p.age/4)*p.amplitude;c.save();c.globalAlpha=alpha;c.strokeStyle='#e7efc8';c.lineWidth=1.7*s;for(let j=0;j<3;j++){const rr=Math.max(.1,r-j*11*s);c.beginPath();c.ellipse(a.x,a.y,rr,rr*.63,0,0,Math.PI*2);c.stroke()}c.restore()}
 const vignette=c.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.25,w*.5,h*.5,Math.max(w,h)*.73);vignette.addColorStop(0,'#142d2600');vignette.addColorStop(1,'#122b2570');c.fillStyle=vignette;c.fillRect(0,0,w,h);
 return true;
}
root.EnoGarden=Object.freeze({LIMITS,create,step,disturb,completeCycle,setBody,health,habitat,render});
})(typeof window==='undefined'?globalThis:window);