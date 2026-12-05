import * as T from './three.module.min.js';
import {housingStops} from './material.js';

export function random(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
function paint(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function mesh(parent,geometry,material,x=0,y=0,z=0){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m}
const steel=(color,roughness=.42)=>new T.MeshStandardMaterial({color,roughness,metalness:.22});
const luminous=color=>new T.MeshBasicMaterial({color});
const profile=[[-2.22,.07,.065,.005],[-2.05,.11,.10,0],[-1.8,.16,.14,.01],[-1.48,.245,.20,.02],[-1.04,.34,.26,.03],[-.55,.415,.315,.05],[-.04,.465,.36,.055],[.44,.465,.37,.055],[.87,.399,.33,.06],[1.18,.35,.30,.045],[1.48,.27,.24,.055],[1.72,.17,.17,.055],[1.91,.075,.09,.035],[1.98,.02,.02,.015]];
function bodyGeometry(){
const p=[],u=[],idx=[],N=36;
profile.forEach(([x,h,w,offset],i)=>{for(let j=0;j<=N;j++){const a=2*Math.PI*j/N;p.push(x,Math.sin(a)*h+offset,Math.cos(a)*w);u.push(i/(profile.length-1),j/N);if(i&&j){const b=i*(N+1)+j;idx.push(b-N-2,b-1,b,b-N-2,b,b-N-1)}}});
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);g.computeVertexNormals();return g}
function skin(){
return paint(640,256,ctx=>{const rng=random(12);
for(let y=0;y<256;y++){const n=Math.sin(2*Math.PI*(1-y/256));const tone=n>.28?(n-.28)/.72:Math.max(0,-n);const ca=n>.28?[161,191,185]:[167,194,187],cb=n>.28?[28,62,68]:[228,222,202];ctx.fillStyle='rgb('+ca.map((v,k)=>Math.round(v+(cb[k]-v)*tone)).join(',')+')';ctx.fillRect(0,y,640,1)}
for(let i=0;i<12000;i++){let x=rng()*640,y=rng()*256;ctx.fillStyle=rng()<.54?'rgba(9,49,54,.13)':'rgba(245,250,218,.17)';ctx.fillRect(x,y,1+rng()*2.3,.9)}
for(let i=0;i<1050;i++){let x=rng()*598,y=rng()*256;let height=Math.sin(2*Math.PI*(1-y/256));if(height<.06||rng()>(height+.1)*.8)continue;ctx.fillStyle='rgba(15,39,49,'+(.45+rng()*.5)+')';ctx.beginPath();ctx.ellipse(x,y,.7+rng()*2.6,.6+rng()*1.55,rng(),0,7);ctx.fill()}
for(const y of [3,126,253]){ctx.strokeStyle='rgba(203,173,157,.55)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(50,y);ctx.bezierCurveTo(200,y+2,330,y-3,449,y+1);ctx.stroke()}
})}
function fin(parent,points,color,z=0){
const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();const geo=new T.ExtrudeGeometry(s,{depth:.025,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.014,bevelThickness:.01});return mesh(parent,geo,steel(color,.62),0,0,z)}
function stroke(parent,pts,color){const g=new T.BufferGeometry().setFromPoints(pts.map(p=>new T.Vector3(...p)));parent.add(new T.Line(g,new T.LineBasicMaterial({color})))}
export function salmon(){
const root=new T.Group(),g=bodyGeometry(),body=mesh(root,g,new T.MeshStandardMaterial({map:skin(),roughness:.32,metalness:.23}));const neutral=g.attributes.position.array.slice();
const tail=new T.Group();root.add(tail);tail.position.x=-2.14;
fin(tail,[[.10,.075],[-.26,.23],[-.68,.44],[-.62,.22],[-.47,.025],[-.60,-.22],[-.64,-.39],[-.26,-.23],[.10,-.075]],0x496969);
for(let n=0;n<10;n++){const sy=n<5?1:-1,dy=(n%5+1)*.078;stroke(tail,[[.015,0,.047],[-.26,sy*dy*.45,.047],[-.45-dy*.37,sy*dy,.047]],0x71918b)}
fin(root,[[-.76,.38],[-.53,.53],[-.12,.90],[.04,.90],[.22,.49]],0x476a6c);
fin(root,[[-1.65,.19],[-1.48,.37],[-1.3,.25]],0x537578);
fin(root,[[-1.48,-.17],[-1.45,-.44],[-1.08,-.33],[-.89,-.24]],0x647c75);
fin(root,[[-.34,-.31],[-.60,-.56],[-.38,-.52],[.02,-.36]],0x889188,.04);
for(const sign of [-1,1]){
const pec=fin(root,[[.96,-.065],[.82,-.20],[.36,-.42],[.46,-.20],[.72,-.055]],0x84938a,.27*sign);pec.rotation.x=-.22*sign;
const globe=(x,y,z,sz,mat)=>{const a=mesh(root,new T.SphereGeometry(1,16,10),mat,x,y,z);a.scale.set(...sz);return a};
globe(1.46,.137,.224*sign,[.099,.106,.05],steel(0xb5b493));globe(1.472,.14,.262*sign,[.068,.072,.026],steel(0x071b20));globe(1.492,.16,.285*sign,[.019,.02,.01],luminous(0xd2eee6));
stroke(root,[[1.04,.26,.267*sign],[.93,.17,.326*sign],[.92,-.015,.342*sign],[1.00,-.16,.300*sign],[1.13,-.225,.192*sign]],0x5e7773);
stroke(root,[[1.45,.007,.251*sign],[1.62,-.018,.209*sign],[1.80,-.024,.132*sign],[1.97,.005,.032*sign]],0x405757);
}
root.userData.swim=t=>{const a=g.attributes.position;for(let i=0;i<a.count;i++){const x=neutral[i*3],k=Math.max(0,(-x+.25)/2.4);a.setZ(i,neutral[i*3+2]+.25*k*k*Math.sin(t*4.1+x*.88))}a.needsUpdate=true;tail.position.z=.25*Math.sin(t*4.1-2.14*.88);tail.rotation.y=-.30*Math.cos(t*4.1-2.14*.88)};return root}
export function opticalNode(){
const root=new T.Group(),dark=steel(0x243438),chrome=steel(0x85979d),led=luminous(0x8ef7ff);
const map=paint(32,160,c=>{const gradient=c.createLinearGradient(0,0,0,160);housingStops.forEach(([t,rgb])=>gradient.addColorStop(t,'rgb('+rgb.join(',')+')'));c.fillStyle=gradient;c.fillRect(0,0,32,160)});
const coat=new T.MeshStandardMaterial({map,roughness:.38,metalness:.32,emissive:0x071831});
function cyl(r,h,m,x,y,z){return mesh(root,new T.CylinderGeometry(r,r,h,24),m,x,y,z)}
cyl(.31,1.94,dark,0,0,0);
for(const s of [-1,1]){const rail=mesh(root,new T.CapsuleGeometry(.134,1.68,4,14),coat,.24*s,0,.085);rail.scale.z=1.22}
cyl(.31,.09,chrome,0,.92,0);cyl(.12,.17,chrome,0,1.03,0);cyl(.024,8,dark,0,5.10,0);
for(let i=0;i<5;i++){mesh(root,new T.BoxGeometry(.22,.22,.065),steel(i%2?0x3d4c55:0x14262f),0,.45-i*.23,.30)}
for(const y of [.76,.66,-.74])for(const x of [-.07,.07])mesh(root,new T.SphereGeometry(.028,10,8),led,x,y,.31);
const lens=mesh(root,new T.SphereGeometry(.062,16,10),luminous(0x9bffb4),0,-.25,.352);lens.scale.z=.35;root.userData.aperture=lens;return root}
