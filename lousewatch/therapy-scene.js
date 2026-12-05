// Both hosts own the camera, exercise state and count. This scene only paints them.
(() => {
  const base = document.currentScript.src;
  const clamp = n => Math.min(1, Math.max(0, n));
  let fish, node, soundModule;
  function confirmed(ctx, output, count) {
    if(!ctx || !output || !soundModule || ctx.state !== 'running') return false;
    soundModule.clearCue(ctx,output,count);return true;
  }
  function load() {
    if (fish) return;
    import(new URL('sound.js',base).href).then(m=>{soundModule=m}).catch(()=>{});
    fish = new Image(); node = new Image();
    fish.src = new URL('salmon.webp', base);
    node.src = new URL('node.png', base);
  }
  function swimmer(c, x, y, width, dir, time) {
    const frame = Math.floor(time * 5) % 8;
    c.save(); c.translate(x, y); c.scale(dir, 1);
    if (fish.naturalWidth) {
      const w = fish.width / 4, h = fish.height / 2, height = width * h / w;
      c.drawImage(fish, frame % 4 * w, Math.floor(frame / 4) * h, w, h, -width/2, -height/2, width, height);
    } else {
      c.fillStyle = '#a7c3bc'; c.beginPath(); c.ellipse(0, 0, width*.4, width*.088, 0, 0, Math.PI*2); c.fill();
      c.beginPath(); c.moveTo(-width*.35,0); c.lineTo(-width*.5,-width*.08); c.lineTo(-width*.5,width*.08); c.fill();
    }
    c.restore();
  }
  function draw(c, width, height, state) {
    load();
    const {time, count, goal, pulseAge, progress, resting} = state;
    const complete = count >= goal;
    const departing = count > 0 && pulseAge >= 0 && pulseAge < 1.2;
    const subject = departing ? count - 1 : count;
    const dir = subject % 2 ? -1 : 1;
    const size = Math.min(width*.80, height*2);
    const x = width*(.46+.024*Math.sin(time*.6)) + (departing ? dir*width*clamp((pulseAge-.36)/.84)**2 : 0);
    const y = height*(.57+.021*Math.sin(time*.8));
    const tx=x+dir*size*.08, ty=y-size*.012, nx=width*.86, ny=height*.27;
    c.save();
    const water=c.createLinearGradient(0,0,0,height);water.addColorStop(0,'#3e9b9f');water.addColorStop(.38,'#195769');water.addColorStop(1,'#051e30');
    c.fillStyle=water;c.fillRect(0,0,width,height);
    for(let i=0;i<8;i++){
      const px=width*((i*.19+.0015*time)%1.3-.12);
      c.fillStyle='rgba(165,236,224,.046)';c.beginPath();c.moveTo(px,0);c.lineTo(px+width*.035,0);c.lineTo(px-width*.15,height*.72);c.fill();
    }
    // Fish already cleared rejoin the distant school.
    for(let i=0;i<Math.min(12,count);i++){
      const fx=((time*.023+i*.171)%1.26-.13)*width, fy=height*(.21+(i%4)*.14);
      c.globalAlpha=.32;swimmer(c,fx,fy,size*(.13+i%3*.025),1,time+i);
    }
    c.globalAlpha=1;c.strokeStyle='#173c4c';c.lineWidth=Math.max(1,width*.003);
    c.beginPath();c.moveTo(nx,0);c.lineTo(nx,ny);c.stroke();
    const nh=Math.min(height*.36,width*.23),nw=nh*.42;
    if(node.naturalWidth)c.drawImage(node,nx-nw/2,ny-nh/2,nw,nh);
    else {c.fillStyle='#273e54';c.fillRect(nx-nw*.3,ny-nh*.45,nw*.6,nh*.9)}
    if(!complete||departing)swimmer(c,x,y,size,dir,time);
    if(!complete&&!departing&&!resting){
      const rad=Math.max(7,Math.min(height,width)*.043);c.fillStyle='#ffbc70';c.beginPath();c.ellipse(tx,ty,rad*.25,rad*.34,-.4,0,Math.PI*2);c.fill();
      c.lineWidth=1.8;c.strokeStyle='#ffd397';c.beginPath();c.arc(tx,ty,rad,0,Math.PI*2);c.stroke();
      if(progress>0){c.strokeStyle='#b4ffdf';c.lineWidth=3;c.beginPath();c.arc(tx,ty,rad+4,-Math.PI/2,-Math.PI/2+clamp(progress)*Math.PI*2);c.stroke()}
    }
    if(departing&&pulseAge<.4){
      c.globalAlpha=clamp(1-pulseAge/.4);c.strokeStyle='#aeffbf';c.lineWidth=3;c.beginPath();c.moveTo(nx,ny+nh*.1);c.lineTo(tx,ty);c.stroke();
      c.beginPath();c.arc(tx,ty,6+pulseAge*size*.15,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  window.LousewatchScene = {load, draw, confirmed};
})();
