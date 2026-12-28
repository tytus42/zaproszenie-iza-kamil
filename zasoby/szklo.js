/* Płynne szkło (liquid glass).
   Załamanie, krawędź i ton szkła przeniesione na WebGL z LiquidDroid (library/glass/src/lens.wgsl),
   https://github.com/NiladriHazra/LiquidDroid, licencja Apache 2.0 (zasoby/LICENSE-LiquidDroid.txt).
   Zmiany: GLSL zamiast WGSL, tylko powierzchnie Regular (ciemna) i Tinted, tło składane ze zdjęć strony. */
(function(){
  const SRC='img[data-lens]', PANE='.glass', BG=[6/255,4/255,10/255];
  const cv=document.createElement('canvas'), gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
  if(!gl) return;                                   // bez WebGL zostaje rozmycie z CSS
  const VS='attribute vec2 p;uniform vec4 q;varying vec2 v;void main(){v=p;vec2 s=q.xy+p*q.zw;gl_Position=vec4(s*2.-1.,0.,1.);}';
  const IMG='precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vec2(v.x,1.-v.y)).rgb,1.);}';
  const BLUR='precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-8;i<=8;i++){float f=float(i)/3.6;float g=exp(-.5*f*f);c+=g*texture2D(t,v+d*float(i)).rgb;w+=g;}gl_FragColor=vec4(c/w,1.);}';
  const LENS=`precision highp float;
varying vec2 v;uniform sampler2D t;uniform vec2 size;uniform float radius,density,tinted,veil;uniform vec3 milkc;uniform vec3 contact;
const vec3 L=vec3(.2126,.7152,.0722);
float rolloff(float d,float h){float k=1.-clamp(d/max(.0001,h),0.,1.);return k*k/(1.+sqrt(max(0.,1.-k*k)));}
float gloss(float depth,float vertical,float px){
  if(depth>=8.)return 0.;
  float fall=clamp(.5+(1.-depth)/px,0.,1.);
  float direct=depth<1.?fall*(1.-.75*max(0.,depth)):0.;
  float key=direct*clamp((vertical-.173648)/.826352,0.,1.);
  float dif=clamp((vertical-.615661)/.384339,0.,1.)*clamp(1.-depth*.125,0.,1.);
  return min(1.,key+dif/(1.+11.333333*(1.-dif)));
}
void main(){
  vec2 h=size*.5, loc=vec2(v.x,1.-v.y)*size-h; float r=min(radius,min(h.x,h.y));
  vec2 q=abs(loc)-h+r, o=max(q,0.); float len=length(o);
  float inside=r-len-min(max(q.x,q.y),0.);
  vec2 ax=q.x>=q.y?vec2(1.,0.):vec2(0.,1.);
  vec2 n=sign(loc)*(len>.0001?o/max(len,.0001):ax);
  float px=max(abs(n.x)+abs(n.y),.0001)/density, a=clamp(.5+inside/px,0.,1.);
  if(a<=0.){gl_FragColor=vec4(0.);return;}
  float hs=min(h.x,h.y), bevel=min(.5*hs,20.), k=1.-clamp(inside/bevel,0.,1.), k2=k*k;
  float sag=rolloff(inside,bevel), peak=min(60.,hs), spot=0., front=0.;
  if(contact.z>.001){
    vec2 d=contact.xy-h-loc; float reach=max(.5,min(1.5*hs,80.)), d2=dot(d,d)/(reach*reach);
    spot=contact.z*exp2(-.564*d2)*(1.-smoothstep(3.5,5.,d2)); front=spot*clamp(.5-dot(n,d)/reach,0.,1.);
  }
  vec2 s=(loc-n*(peak*sag*(1.+front*.17))+h)/size; vec2 e=.5/(size*density);
  vec3 rgb=texture2D(t,clamp(vec2(s.x,1.-s.y),e,1.-e)).rgb; float y=dot(rgb,L); vec3 ch=rgb-y, c;
  if(tinted>.5) c=mix(rgb*.64+milkc*(.36*y),milkc,.86);
  else{
    float red=y*(hs<=64.?.40:.65), gain=1.-red;
    c=vec3(.125+y*gain)+gain*(1.3+.39*red)*ch;
    c=mix(c,vec3(.092,.096,.115),veil);
  }
  float rf=gloss(inside,abs(n.y),px)*(tinted>.5?.52:1.);
  c=mix(c,c*.912+.147,rf);
  /* boki też łapią cienki refleks, żeby na czarnym tle było widać cały kształt */
  c+=.10*clamp(.5+(1.-inside)/px,0.,1.)*step(inside,1.5)*(1.-rf);
  float lit=clamp(spot*(tinted>.5?.085:.14)+front*(.29*k2*k2+.23*rf),0.,1.);
  if(lit>0.){vec3 sat=c-dot(c,L);vec3 dg=clamp((c+.5*sat)/.25,0.,1.2);c=mix(c,dg,lit)+.035*spot*(sat+.5);}
  gl_FragColor=vec4(clamp(c,0.,1.)*a,a);
}`;
  function prog(fs){const P=gl.createProgram();[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]].forEach(([k,s])=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(P,o);});
    gl.bindAttribLocation(P,0,'p');gl.linkProgram(P);const u={};return {use(){gl.useProgram(P);},u(n){return n in u?u[n]:(u[n]=gl.getUniformLocation(P,n));}};}
  const pi=prog(IMG),pb=prog(BLUR),pl=prog(LENS);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.disable(gl.BLEND);
  function tex(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]].forEach(([k,x])=>gl.texParameteri(gl.TEXTURE_2D,k,x));return t;}
  const buf=[0,1].map(()=>({t:tex(),f:gl.createFramebuffer(),w:0,h:0}));
  function fit(b,w,h){gl.bindTexture(gl.TEXTURE_2D,b.t);if(b.w!==w||b.h!==h){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);b.w=w;b.h=h;}gl.bindFramebuffer(gl.FRAMEBUFFER,b.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,b.t,0);}
  const photos=new Map();                          // jedna tekstura na plik
  function photo(img){let t=photos.get(img.currentSrc||img.src);if(t)return t;if(!img.complete||!img.naturalWidth)return null;
    t=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);photos.set(img.currentSrc||img.src,t);return t;}
  const quad=(p,x,y,w,h)=>{gl.uniform4f(p.u('q'),x,y,w,h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);};
  const imgs=()=>[...document.querySelectorAll(SRC)];
  function rgbOf(s){const m=/#(..)(..)(..)/.exec(s||'');return m?[1,2,3].map(i=>parseInt(m[i],16)/255):[1,1,1];}
  function render(el){
    const w=el.offsetWidth,h=el.offsetHeight; if(!w||!h||gl.isContextLost()) return;
    const D=Math.min(devicePixelRatio||1,2.5),W=Math.round(w*D),H=Math.round(h*D),r=el.getBoundingClientRect();
    const cs=getComputedStyle(el), sig=parseFloat(cs.getPropertyValue('--blur'))||3, tint=cs.getPropertyValue('--tint').trim();
    /* 1. tło pod szkłem */
    fit(buf[0],W,H);gl.viewport(0,0,W,H);gl.clearColor(BG[0],BG[1],BG[2],1);gl.clear(gl.COLOR_BUFFER_BIT);pi.use();
    const cx=r.left+r.width/2-w/2, cy=r.top+r.height/2-h/2;
    imgs().forEach(im=>{const b=im.getBoundingClientRect();if(!b.width||b.bottom<cy||b.top>cy+h||b.right<cx||b.left>cx+w)return;const t=photo(im);if(!t)return;gl.bindTexture(gl.TEXTURE_2D,t);
      quad(pi,(b.left-cx)/w,1-(b.bottom-cy)/h,b.width/w,b.height/h);});
    /* 2. rozmycie w dwóch przebiegach */
    pb.use();const st=sig*D/3.6;
    fit(buf[1],W,H);gl.bindTexture(gl.TEXTURE_2D,buf[0].t);gl.uniform2f(pb.u('d'),st/W,0);quad(pb,0,0,1,1);
    fit(buf[0],W,H);gl.bindTexture(gl.TEXTURE_2D,buf[1].t);gl.uniform2f(pb.u('d'),0,st/H);quad(pb,0,0,1,1);
    /* 3. soczewka */
    if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);pl.use();gl.bindTexture(gl.TEXTURE_2D,buf[0].t);
    gl.uniform2f(pl.u('size'),w,h);gl.uniform1f(pl.u('radius'),Math.min(parseFloat(cs.borderTopLeftRadius)||0,h/2));gl.uniform1f(pl.u('density'),D);
    gl.uniform1f(pl.u('tinted'),tint?1:0);gl.uniform1f(pl.u('veil'),parseFloat(cs.getPropertyValue('--veil'))||0);gl.uniform3fv(pl.u('milkc'),rgbOf(tint));
    const k=el._touch||{x:0,y:0,a:0};gl.uniform3f(pl.u('contact'),k.x,k.y,k.a);quad(pl,0,0,1,1);
    let c=el._glass;if(!c||c.parentNode!==el){c=el._glass=document.createElement('canvas');c.className='lens';c.setAttribute('aria-hidden','true');el.prepend(c);}
    if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
    const x=c.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(cv,0,0);el.classList.add('gl');
  }
  /* rysujemy tylko to, co jest blisko ekranu; reszta czeka */
  const near=new Set(),dirty=new Set();let raf=0;
  const flush=()=>{raf=0;[...dirty].forEach(e=>{dirty.delete(e);if(e.isConnected)render(e);});};
  const ask=e=>{if(!near.has(e))return;dirty.add(e);if(!raf)raf=requestAnimationFrame(flush);};
  const all=()=>near.forEach(ask);
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){near.add(e.target);ask(e.target);}else near.delete(e.target);}),{rootMargin:'500px 0px'});
  const ro=new ResizeObserver(all);
  function scan(){document.querySelectorAll(PANE).forEach(e=>{if(!e._seen){e._seen=true;io.observe(e);ro.observe(e);press(e);}else if(e._glass&&e._glass.parentNode!==e)ask(e);});}
  /* dotyk: światło pod palcem, jak w oryginale */
  function press(el){
    if(!el.matches('a,button,label'))return;
    const t=el._touch={x:0,y:0,a:0,to:0};let on=0;
    const step=()=>{t.a+=(t.to-t.a)*.22;if(Math.abs(t.to-t.a)<.01){t.a=t.to;on=0;}render(el);if(on)requestAnimationFrame(step);};
    const go=()=>{if(!on){on=1;requestAnimationFrame(step);}};
    const at=e=>{const r=el.getBoundingClientRect();t.x=e.clientX-r.left;t.y=e.clientY-r.top;};
    el.addEventListener('pointerdown',e=>{at(e);t.to=1;go();});
    el.addEventListener('pointermove',e=>{if(t.to){at(e);go();}});
    ['pointerup','pointercancel','pointerleave'].forEach(n=>el.addEventListener(n,()=>{t.to=0;go();}));
  }
  const fab=document.getElementById('fab');let sc=0;
  addEventListener('scroll',()=>{if(!sc&&fab.classList.contains('show')){sc=1;requestAnimationFrame(()=>{sc=0;render(fab);});}},{passive:true});
  fab.addEventListener('transitionend',()=>render(fab));
  imgs().forEach(i=>i.addEventListener('load',all));
  const form=document.getElementById('form');
  new MutationObserver(()=>{scan();all();}).observe(document.getElementById('rsvp'),{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
  form.addEventListener('change',()=>requestAnimationFrame(all));
  addEventListener('load',all);scan();
})();
