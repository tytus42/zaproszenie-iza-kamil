/* Własny, krótki motyw house składany w przeglądarce (bez plików i bez cudzej muzyki). Domyślnie wyłączony. */
const BPM=122,S=60/BPM;
export class Music{
  constructor(btn){ this.on=false; this.b=btn; if(btn) btn.onclick=()=>this.toggle(); document.addEventListener('visibilitychange',()=>{ if(this.x&&this.on){ document.hidden?this.x.suspend():this.x.resume(); } }); }
  beat(t){ return this.on&&this.x?(Math.max(0,this.x.currentTime-this.t0-.03))/S:t/S; }
  toggle(){
    if(!this.x){ const X=window.AudioContext||window.webkitAudioContext; if(!X) return; this.x=new X(); this.build(); }
    this.on=!this.on; this.b.setAttribute('aria-pressed',this.on); this.b.setAttribute('aria-label',this.on?'Wyłącz muzykę':'Włącz muzykę');
    const g=this.out.gain,n=this.x.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(g.value,n);
    if(this.on){ this.x.resume(); this.t0=n+.08; this.i=0; g.linearRampToValueAtTime(.55,n+.5); this.run(); }
    else{ g.linearRampToValueAtTime(0,n+.35); clearTimeout(this.h); setTimeout(()=>{ if(!this.on) this.x.suspend(); },450); }
  }
  build(){ const x=this.x; this.out=x.createGain(); this.out.gain.value=0; const c=x.createDynamicsCompressor(); c.threshold.value=-14; c.ratio.value=5; this.out.connect(c); c.connect(x.destination);
    this.duck=x.createGain(); this.duck.connect(this.out); this.dl=x.createDelay(1); this.dl.delayTime.value=S*.75; const f=x.createGain(); f.gain.value=.38; const lp=x.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2200; this.dl.connect(lp); lp.connect(f); f.connect(this.dl); lp.connect(this.duck);
    const b=this.nz=x.createBuffer(1,x.sampleRate*.5,x.sampleRate),d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }
  env(t,a,d,to){ const g=this.x.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(a,t+.004); g.gain.exponentialRampToValueAtTime(.0008,t+d); g.connect(to||this.out); return g; }
  noise(t,ty,f,a,d){ const s=this.x.createBufferSource(); s.buffer=this.nz; const q=this.x.createBiquadFilter(); q.type=ty; q.frequency.value=f; q.Q.value=.8; s.connect(q); q.connect(this.env(t,a,d)); s.start(t); s.stop(t+d+.02); }
  osc(t,f,ty,d,a,cut,to,det=0){ const o=this.x.createOscillator(); o.type=ty; o.frequency.value=f; o.detune.value=det; const q=this.x.createBiquadFilter(); q.type='lowpass'; q.frequency.setValueAtTime(cut,t); q.frequency.exponentialRampToValueAtTime(cut*.3,t+d); q.Q.value=4; const g=this.env(t,a,d,to); o.connect(q); q.connect(g); o.start(t); o.stop(t+d+.05); return g; }
  step(i,t){ const s=i%16,bar=Math.floor(i/16),sec=bar%16; const root=[45,41,48,43][bar%4],mid=n=>440*2**((n-69)/12),full=sec>=2;
    if(s%4===0){ const o=this.x.createOscillator(); o.frequency.setValueAtTime(160,t); o.frequency.exponentialRampToValueAtTime(44,t+.11); o.connect(this.env(t,.95,.32)); o.start(t); o.stop(t+.35); const g=this.duck.gain; g.setValueAtTime(.25,t); g.linearRampToValueAtTime(1,t+S*.55); }
    if(full&&s%8===4) this.noise(t,'bandpass',1700,.42,.16);
    if(s%4===2) this.noise(t,'highpass',7500,.24,.11); else if(full) this.noise(t,'highpass',9000,.07,.04);
    if([2,3,6,10,11,14].includes(s)) this.osc(t,mid(root-(s===11?0:12)),'sawtooth',.19,.42,520,this.duck);
    if(sec>=4&&[0,3,6,10,13].includes(s)){ const min=bar%4===0; const cut=900+1500*(.5+.5*Math.sin(bar*.4)); [12,min?15:16,19,min?22:23].forEach((k,j)=>{ const g=this.osc(t,mid(root+k),'sawtooth',.24,.075,cut,this.duck,j%2?7:-7); g.connect(this.dl); }); }
    if(sec>=8&&[0,6,12].includes(s)){ const m=[76,79,81,84,81,79][(bar*3+s/6)%6|0]; const g=this.osc(t,mid(m),'triangle',.35,.10,3200,this.duck); g.connect(this.dl); } }
  run(){ if(!this.on) return; const x=this.x,d=S/4; while(this.t0+this.i*d<x.currentTime+.18){ this.step(this.i,Math.max(x.currentTime,this.t0+this.i*d)); this.i++; } this.h=setTimeout(()=>this.run(),50); }
}
