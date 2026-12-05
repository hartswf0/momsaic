// One pale sonar note, its harmonic, and a softer reflection in the water.
function ping(ctx, output, f, end, length, level, when=0) {
  const t=ctx.currentTime+when, osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.frequency.setValueAtTime(f,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+length);
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(level,t+.014);
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(gain).connect(output); osc.start(t); osc.stop(t+length+.01);
  osc.onended=()=>{osc.disconnect();gain.disconnect()};
}
export function clearCue(ctx, output, count) {
  const key=[294,330,392,440,494,587][Math.max(0,count-1)%6];
  ping(ctx,output,key,key*.995,.53,.14);
  ping(ctx,output,key*2.01,key*2,.21,.044);
  ping(ctx,output,key*1.5,key*1.498,.45,.049,.135);
}
export function makeWaterSound() {
  let ctx,master,bed,filter,focusGain,voice,waves,motion,enabled=true,playing=false,acquired=false;
  function setup() {
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return false;
    ctx=new Context();master=ctx.createGain();master.gain.value=.72;master.connect(ctx.destination);
    const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate), samples=buffer.getChannelData(0);
    let brown=0;
    for(let i=0;i<samples.length;i++){brown=(brown+(Math.random()*2-1)*.11)/1.055;samples[i]=brown}
    const edge=Math.floor(ctx.sampleRate*.1);
    for(let i=0;i<edge;i++){const mix=i/edge;samples[samples.length-edge+i]=samples[samples.length-edge+i]*(1-mix)+samples[i]*mix}
    waves=ctx.createBufferSource();waves.buffer=buffer;waves.loop=true;waves.loopStart=edge/ctx.sampleRate;
    filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=720;
    bed=ctx.createGain();bed.gain.value=0;waves.connect(filter).connect(bed).connect(master);waves.start();
    motion=ctx.createOscillator();motion.frequency.value=.105;const swell=ctx.createGain();swell.gain.value=160;
    motion.connect(swell).connect(filter.frequency);motion.start();
    voice=ctx.createOscillator();voice.frequency.value=245;focusGain=ctx.createGain();focusGain.gain.value=0;
    voice.connect(focusGain).connect(master);voice.start();return true;
  }
  function level(){
    if(!ctx)return;
    master.gain.setTargetAtTime(enabled&&!document.hidden ? .72:0,ctx.currentTime,.035);
    bed.gain.setTargetAtTime(playing && enabled ? .30 : 0,ctx.currentTime,.20);
    if(!playing||!enabled){focusGain.gain.setTargetAtTime(0,ctx.currentTime,.025);acquired=false}
  }
  return {
    async unlock(){try{if(!ctx&&!setup())return false;if(enabled&&ctx.state!=='running')await ctx.resume();level();return true}catch{return false}},
    enable(v){enabled=v;level()}, water(v){playing=v;level()},
    focus(amount){
      if(!ctx||!playing||!enabled)return;
      if(amount>0){voice.frequency.setTargetAtTime(245+amount*150,ctx.currentTime,.05);if(!acquired)focusGain.gain.setTargetAtTime(.047,ctx.currentTime,.06)}
      else if(acquired)focusGain.gain.setTargetAtTime(0,ctx.currentTime,.024);
      acquired=amount>0;
    },
    pulse(){if(ctx&&enabled){ping(ctx,master,875,360,.12,.10);ping(ctx,master,650,340,.18,.025,.075)}},
    cleared(n){if(ctx&&enabled)clearCue(ctx,master,n)},
    async sleep(){if(ctx){await ctx.suspend().catch(()=>{})}}
  };
}
