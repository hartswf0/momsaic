import * as T from './three.module.min.js';
import {salmon,opticalNode,random} from './models.js';
const rng=random(92);
const school=Array.from({length:50},(_,i)=>({x:rng()*2-1,y:rng()*1.5-.69,z:-3-rng()*8,s:.12+rng()*.30,speed:.018+rng()*.032,phase:rng()*6.28,dir:i%3===0?-1:1}));
const waterFragment=`
varying vec2 vUv;uniform float clock;uniform float aspect;
float wave(vec2 p){return sin(p.x+sin(p.y*.8)+sin(p.x*.6-p.y))*.5;}
void main(){vec2 uv=vUv;float t=clock*.17;vec2 p=vec2((uv.x-.5)*aspect,uv.y);
float shafts=.5+.5*sin(p.x*13.+uv.y*4.4+sin(p.x*8.+t*.5)+t*.21);
float s2=sin(p.x*33.+uv.y*10.0+sin(uv.y*2.+t*.22)+t*.28)*.5+.5;
float surf=exp(-pow((1.-uv.y)*9.,1.16));
float c=wave(vec2(p.x*38.+t,uv.y*100.-t))+wave(vec2(p.x*85.-t,uv.y*140.+t));
vec3 a=mix(vec3(.008,.068,.105),vec3(.09,.43,.54),pow(uv.y,1.4));
a+=vec3(.07,.22,.21)*pow(shafts,4.)*pow(uv.y,1.5)*(.3+s2*.7);
a+=vec3(.16,.31,.29)*surf*(.4+.6*smoothstep(.15,.78,c));
float halo=exp(-length((uv-vec2(.57,1.12))*vec2(aspect*.9,1.9))*3.);
a+=vec3(.10,.25,.20)*halo;
gl_FragColor=vec4(a,1.);}
`;
function shoalGeometry(){const s=new T.Shape();const pts=[[1,0],[.77,.11],[.35,.18],[.2,.28],[.12,.18],[-.35,.15],[-.73,.05],[-1,.21],[-.94,0],[-1,-.16],[-.74,-.04],[-.3,-.10],[-.05,-.18],[.08,-.13],[.55,-.12],[.87,-.06]];pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return new T.ShapeGeometry(s)}
export function createOcean(canvas){
let renderer;try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})}catch{return null}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,6,-6,.1,60);camera.position.z=12;
const bg=new T.Scene(),screenCam=new T.Camera(),sky=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{clock:{value:0},aspect:{value:1}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:waterFragment});
bg.add(new T.Mesh(new T.PlaneGeometry(2,2),sky));renderer.autoClear=false;
scene.add(new T.HemisphereLight(0xd2ffff,0x55868b,2.8));const sun=new T.DirectionalLight(0xfff8dd,3.1);sun.position.set(1,5,4);scene.add(sun);const back=new T.DirectionalLight(0x66dbff,2);back.position.set(-2,3,-3);scene.add(back);
const fish=salmon(),node=opticalNode();scene.add(fish,node);
const shadow=new T.InstancedMesh(shoalGeometry(),new T.MeshBasicMaterial({color:0x23566a,side:T.DoubleSide,transparent:true,opacity:.60,depthWrite:false}),school.length);shadow.frustumCulled=false;scene.add(shadow);
const temp=new T.Object3D(),world=new T.Vector3();
const net=[];for(let i=-40;i<40;i++){net.push(i*.85,-15,-13,i*.85+14,15,-13,i*.85,-15,-13,i*.85-14,15,-13)}
const netG=new T.BufferGeometry();netG.setAttribute('position',new T.Float32BufferAttribute(net,3));scene.add(new T.LineSegments(netG,new T.LineBasicMaterial({color:0x487d83,transparent:true,opacity:.12,depthWrite:false})));
let hw,hh,w,h;function size(W,H){w=W;h=H;hw=Math.max(3.35,Math.min(14,W/H*4.15));hh=hw*H/W;camera.left=-hw;camera.right=hw;camera.top=hh;camera.bottom=-hh;camera.updateProjectionMatrix();renderer.setSize(w,h,false);sky.uniforms.aspect.value=w/h}
function pixels(obj,v){world.copy(v);obj.localToWorld(world);world.project(camera);return {x:(world.x+1)*w/2,y:(1-world.y)*h/2}}
const marks=[new T.Vector3(-.57,.11,.32),new T.Vector3(.46,-.015,.375),new T.Vector3(.06,.24,.30)];
function draw(t,pose){
sky.uniforms.clock.value=t;
school.forEach((f,i)=>{const x=((f.x+1+t*f.speed*f.dir)%2.6+2.6)%2.6-1.3;temp.position.set(x*hw,(f.y+Math.sin(t*.28+f.phase)*.027)*hh,f.z);temp.scale.set(f.s*f.dir*(1+.14*Math.sin(t*2.1+i)),f.s,1);temp.rotation.z=.07*Math.cos(t*.4+f.phase)*f.dir;temp.updateMatrix();shadow.setMatrixAt(i,temp.matrix)});shadow.instanceMatrix.needsUpdate=true;
fish.position.set((pose.x*2-1)*hw,(1-pose.y*2)*hh,0);
const scale=Math.min(hw*.38,1.95)*pose.scale;fish.scale.set(scale*pose.dir,scale,scale);fish.rotation.set(.075*Math.sin(t*.76),.12*Math.sin(t*.68),pose.dir*.052*Math.sin(t*.9));fish.userData.swim(t);
node.position.set(hw*.77,hh*.29+Math.sin(t*.55)*.055,-1.6);node.scale.setScalar(Math.min(hw*.19,.92));node.rotation.set(.03,-.38+.09*Math.sin(t*.4),.04*Math.sin(t*.33));scene.updateMatrixWorld(true);
renderer.clear();renderer.render(bg,screenCam);renderer.clearDepth();renderer.render(scene,camera);
return {marks:marks.map(v=>pixels(fish,v)),origin:pixels(node.userData.aperture,new T.Vector3())}
}
return {size,draw}
}

// Canvas preserves the same hit testing and shift rules on devices without WebGL.
const salmonSheet = new Image();
salmonSheet.src = new URL('./salmon.webp', import.meta.url);
const nodeSprite = new Image();
nodeSprite.src = new URL('./node.png', import.meta.url);
export function fallbackOcean(ctx,w,h,t,pose){
const hw=Math.max(3.35,Math.min(14,w/h*4.15));
const unit=w/(2*hw);
const X=pose.x*w,Y=pose.y*h,S=Math.min(hw*.38,1.95)*unit*pose.scale;
ctx.save();ctx.fillStyle='rgba(32,84,101,.57)';
school.forEach(f=>{
 const x=(((f.x+1+t*f.speed*f.dir)%2.6+2.6)%2.6-1.3)*w*.5+w*.5,y=h*(.5-f.y*.5)+Math.sin(t*.3+f.phase)*6;
 ctx.save();ctx.translate(x,y);ctx.scale(f.dir*f.s*unit,f.s*unit);
 ctx.beginPath();ctx.moveTo(1,0);ctx.bezierCurveTo(.7,-.19,.18,-.24,-.7,-.045);ctx.lineTo(-1,-.21);ctx.lineTo(-.94,0);ctx.lineTo(-1,.17);ctx.lineTo(-.70,.05);ctx.bezierCurveTo(.1,.17,.67,.2,1,0);ctx.fill();ctx.restore();
});
const nx=w*.885,ny=h*.355-Math.sin(t*.55)*unit*.055,ns=Math.min(hw*.19,.92)*unit;
ctx.strokeStyle='#123b49';ctx.lineWidth=Math.max(1,ns*.044);ctx.beginPath();ctx.moveTo(nx,0);ctx.lineTo(nx,ny-ns);ctx.stroke();
if(nodeSprite.naturalWidth)ctx.drawImage(nodeSprite,nx-.48*ns,ny-1.2*ns,.96*ns,2.3*ns);
ctx.translate(X,Y);ctx.scale(pose.dir,1);ctx.rotate(-.045*Math.sin(t*.9));
if(salmonSheet.naturalWidth){
 const idx=Math.floor(t*4.1/(2*Math.PI)*8)%8,sw=salmonSheet.width/4,sh=salmonSheet.height/2;
 ctx.drawImage(salmonSheet,(idx%4)*sw,Math.floor(idx/4)*sh,sw,sh,-2.92*S,-1.05*S,5.04*S,1.8*S);
}
const trans=ctx.getTransform(),px=ctx.canvas.width/w,py=ctx.canvas.height/h;
const marks=[[-.57,-.11],[.46,.015],[.06,-.24]].map(([x,y])=>({x:(trans.a*x*S+trans.c*y*S+trans.e)/px,y:(trans.b*x*S+trans.d*y*S+trans.f)/py}));
ctx.restore();return {marks,origin:{x:nx-.08*ns,y:ny+.25*ns}}
}
