export function random(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
const rng=random(92);
export const school=Array.from({length:26},(_,i)=>({x:rng()*2-1,y:rng()*1.5-.69,z:-3-rng()*8,s:.12+rng()*.30,speed:.018+rng()*.032,phase:rng()*6.28,dir:i%3===0?-1:1}));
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
