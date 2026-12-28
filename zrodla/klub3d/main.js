/* Klub 3D: scena na żywo w WebGL2 (three.js, MIT). Szkło: optyka z LiquidDroid (Apache 2.0). */
import * as T from 'three';
import {stations} from './world.js';
import {Glass} from './glass.js';
import {Music} from './music.js';
import {U,mat,clamp,mix,smooth} from './lib.js';

const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv=document.getElementById('scena');
let R; try{ R=new T.WebGLRenderer({canvas:cv,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false}); }catch(e){}
if(!R||!R.capabilities.isWebGL2){ location.replace('../klub/'); throw new Error('brak WebGL2'); }
R.autoClear=false; R.toneMapping=T.NoToneMapping; R.outputColorSpace=T.LinearSRGBColorSpace;

const scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.05,90);
scene.background=null; cam.rotation.order='YXZ';
const W=stations(scene);

/* ---------- bufory ---------- */
const HF={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false};
let main,refl,down=[],up=[],w=0,h=0,scale=1;
const tri=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)));
tri.frustumCulled=false; const fs=new T.Scene(); fs.add(tri); const oc=new T.Camera();
const FV='varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const fx=(f,u)=>new T.ShaderMaterial({vertexShader:FV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
const mDown=fx('varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(min(c/8.,vec3(24.)),1.);}',{t:{value:null},px:{value:new T.Vector2()}});
const mUp=fx('varying vec2 v;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,v+vec2(-px.x*2.,0.)).rgb+texture2D(t,v+vec2(px.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,px.y*2.)).rgb+texture2D(t,v+vec2(0.,-px.y*2.)).rgb+2.*(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb);gl_FragColor=vec4(mix(texture2D(b,v).rgb,c/12.,k),1.);}',{t:{value:null},b:{value:null},px:{value:new T.Vector2()},k:{value:.62}});
const TONE='vec3 tone(vec3 c){c*=uExp;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);return pow(c,vec3(1./2.2));}';
const mOut=fx(`varying vec2 v;uniform sampler2D t,b;uniform float uExp,uT,uFade,uAb;uniform vec2 res;${TONE}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 c=v-.5;float r2=dot(c,c);vec2 o=c*r2*uAb;
 vec3 a=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b);vec3 g=vec3(texture2D(b,v+o).r,texture2D(b,v).g,texture2D(b,v-o).b);
 vec3 k=tone(a*.86+g*.27)*uFade;k*=1.-.55*smoothstep(.12,.75,r2);k+=(hs(v*res+fract(uT)*91.)-.5)*.022;gl_FragColor=vec4(k,1.);}`,
 {t:{value:null},b:{value:null},uExp:{value:1.15},uT:U.uT,uFade:{value:1},uAb:{value:.010},res:{value:new T.Vector2()}});
function pass(m,rt){ tri.material=m; R.setRenderTarget(rt); R.render(fs,oc); }
function size(){
  const W0=cv.clientWidth,H0=cv.clientHeight; if(!W0||!H0) return false;
  const d=Math.min(devicePixelRatio||1,2)*scale; w=Math.max(2,Math.round(W0*d)); h=Math.max(2,Math.round(H0*d));
  R.setSize(w,h,false); [main,refl,...down,...up].forEach(x=>x&&x.dispose());
  main=new T.WebGLRenderTarget(w,h,{...HF,depthBuffer:true,samples:scale>.8?4:0});
  refl=new T.WebGLRenderTarget(w>>1,h>>1,{...HF,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  down=[];up=[]; let a=w,b=h; for(let i=0;i<6;i++){ a=Math.max(2,a>>1); b=Math.max(2,b>>1); down.push(new T.WebGLRenderTarget(a,b,HF)); if(i<5) up.push(new T.WebGLRenderTarget(a,b,HF)); }
  U.uRes.value.set(w,h); U.uRefl.value=refl.texture; mOut.uniforms.res.value.set(w,h);
  cam.aspect=W0/H0; cam.fov=cam.aspect<.8?62:cam.aspect<1.3?56:50; cam.updateProjectionMatrix(); return true;
}

/* ---------- trasa kamery: punkty przypięte do treści strony ---------- */
let ready=false; const $=s=>document.querySelector(s); let keys=[];
function route(){
  const vh=innerHeight, y=(s,f)=>{const e=$(s); if(!e) return 0; const r=e.getBoundingClientRect(); return r.top+scrollY+r.height*f;};
  /* neon zawsze mieści się między napisem u góry a kartą z datą */
  const it=$('#intro').getBoundingClientRect().top, H0=cv.clientHeight, a0=$('.kicker').getBoundingClientRect().bottom-it+10, b0=$('.facts').getBoundingClientRect().top-it-14, tf=Math.tan(cam.fov*Math.PI/360), px=Math.max(120,b0-a0);
  const D0=Math.max(2.79*H0/(2*tf*px*.93),2.98*H0/(2*tf*Math.min(cv.clientWidth,900)*.88),4.6), y0=2.35+((a0+b0)/2-H0/2)/H0*2*tf*D0;
  const K=[]; const k=(at,zone,p,l,x)=>K.push({at:Math.max(0,at),zone,p,l,...x});
  k(0,'znak',[.1,1.75,D0],[.1,y0,0],{open:0});
  k(y('#intro',1)*.30,'znak',[0,1.75,D0*.9],[0,(y0+1.95)/2,0],{open:.06});
  k(y('#hello',0)-vh*.25,'znak',[0,1.6,1.2],[0,1.6,-6],{open:1});
  k(y('#hello',.5)-vh*.5,'znak',[.2,1.5,-6],[0,1.6,-14],{open:1});
  k(y('#kiedy',.5)-vh*.5,'znak',[-.25,1.45,-14],[0,1.6,-22],{open:1});
  k(y('#miejsce',.5)-vh*.5,'znak',[.2,1.5,-21],[0,1.6,-30],{open:1});
  k(y('#s1',0)-vh*.55,'znak',[0,1.6,-29],[0,2,-36],{open:1});
  k(y('#s1',0)-vh*.05,'sala',[0,1.5,10],[0,4.3,0]);
  k(y('#s1',1)-vh*.45,'sala',[-1.6,1.2,5.4],[.2,4.2,0]);
  k(y('#s2',0)-vh*.72,'sala',[-2.6,1.1,3.4],[.8,4.4,-1]);
  k(y('#s2',0)-vh*.1,'bar',[-2.4,1.55,3.5],[-.6,1.85,-1]);
  k(y('#s2',1)-vh*.35,'bar',[1.5,1.6,2.9],[.7,1.8,-1]);
  k(y('#s3',0)-vh*.72,'bar',[2.3,1.6,2.3],[1.6,1.8,-1]);
  k(y('#s3',0)-vh*.1,'basen',[0,1.15,3],[0,1.55,-10]);
  k(y('#s3',1)-vh*.35,'basen',[.5,.85,-5],[0,1.5,-18]);
  k(y('#s4',0)-vh*.72,'basen',[.2,.7,-9],[0,1.7,-20]);
  k(y('#s4',0)-vh*.1,'pokoj',[-.5,1.5,5.2],[.15,1.75,0]);
  k(y('#s4',1)-vh*.35,'pokoj',[.4,1.35,4.4],[.15,1.6,0]);
  k(y('#s5',0)-vh*.72,'pokoj',[.6,1.3,4.0],[.2,1.7,0]);
  k(y('#s5',0)-vh*.1,'ulica',[-1.6,1.2,10.2],[-.1,1.75,0]);
  k(y('#s5',1)-vh*.35,'ulica',[1.0,.8,9.0],[0,1.45,0]);
  k(y('#rsvp',0)-vh*.75,'ulica',[1.6,.75,8.6],[.3,1.5,0]);
  k(y('#rsvp',0)-vh*.1,'sala',[0,1.3,11],[0,4.6,0],{dim:.75});
  k(y('#rsvp',1)-vh*.9,'sala',[0,1.0,7],[0,4.8,-1],{dim:.62});
  k(y('#slub',0)-vh*.8,'sala',[0,1.0,6],[0,5,-1],{dim:.7});
  k(y('#slub',0)-vh*.35,'swiatelka',[0,1.6,6.5],[0,2.5,0]);
  k(y('#slub',1)-vh*.5,'swiatelka',[0,1.8,3.2],[0,2.2,-3]);
  k(y('footer',0)-vh*.55,'swiatelka',[0,1.9,2.4],[0,2.4,-3]);
  k(y('footer',0)-vh*.05,'znak',[0,1.75,7.2],[0,1.9,0],{open:0});
  k(document.documentElement.scrollHeight-vh,'znak',[0,1.75,6.1],[0,1.75,0],{open:0});
  for(let i=1;i<K.length;i++) if(K[i].at<=K[i-1].at) K[i].at=K[i-1].at+1; keys=K;
}
const A=new T.Vector3(),B=new T.Vector3(),P=new T.Vector3(),L=new T.Vector3(),SP=new T.Vector3(),SL=new T.Vector3(); let zone='',fade=1,dim=1,open=0,fresh=true;
function follow(y,dt){
  let i=0; while(i<keys.length-2&&y>=keys[i+1].at) i++; const a=keys[i],b=keys[i+1]; let t=clamp((y-a.at)/(b.at-a.at),0,1),z,f=1; const da=a.dim??1,db=b.dim??1;
  if(a.zone===b.zone){ const e=mix(t,smooth(t),.5); P.fromArray(a.p).lerp(A.fromArray(b.p),e); L.fromArray(a.l).lerp(B.fromArray(b.l),e); open=mix(a.open||0,b.open||0,e); dim=mix(da,db,e); z=a.zone; }
  else{ const s=t<.5?a:b, k=t<.5?t*2:(1-t)*2; P.fromArray(s.p); L.fromArray(s.l); A.copy(L).sub(P).normalize(); P.addScaledVector(A,(t<.5?1:-1)*k*1.4); f=1-smooth(clamp(k*1.25-.1,0,1)); open=s.open||0; dim=s.dim??1; z=s.zone; }
  const o=W.at[z]; P.add(o); L.add(o);
  if(z!==zone||fresh||RM){ zone=z; SP.copy(P); SL.copy(L); fresh=false; W.show(z); }
  else{ const q=1-Math.exp(-dt*9); SP.lerp(P,q); SL.lerp(L,q); }
  fade=f;
}
/* ---------- wskaźnik, dotyk, światło ---------- */
const ptr={x:0,y:0,sx:0,sy:0};
addEventListener('pointermove',e=>{ptr.x=e.clientX/innerWidth*2-1;ptr.y=e.clientY/innerHeight*2-1;},{passive:true});
const ray=new T.Raycaster(),v2=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3(); let drop=0,kick=0;
addEventListener('pointerdown',e=>{ if(e.target.closest('a,button,label,input,textarea')) return; kick=1;
  v2.set(e.clientX/innerWidth*2-1,1-e.clientY/cv.clientHeight*2); ray.setFromCamera(v2,cam); if(ray.ray.intersectPlane(floor,hit)){ U.uDrops.value[drop=(drop+1)%4].set(hit.x,hit.z,U.uT.value); } },{passive:true});
let lit=null; const lightsOn=()=>{ if(lit===null) lit=RM||!ready?-99:U.uT.value; };
{ const old=window.turnOnNeon; window.turnOnNeon=u=>{ old(u); lightsOn(); }; if(!document.documentElement.classList.contains('locked')) lightsOn(); }
window.klubParty=()=>{ U.uConf.value=U.uT.value; kick=2.2; };
document.getElementById('a1').addEventListener('change',()=>window.klubParty());

const music=new Music(document.getElementById('graj'));
const glass=new Glass(R,TONE,mOut.uniforms.uExp);
/* ---------- pętla ---------- */
let last=0,vs=0,ly=scrollY,n=0,ball=0,acc=[],tried=0,fixed=false;
function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden||!cv.clientWidth||!ready) { last=now; return; }
  const dt=Math.min(.1,(now-last)/1000||.016); const raw=now-last; last=now;
  tick(dt); n++;
  /* jakość dopasowuje się do telefonu */
  if(raw<200) acc.push(raw);
  if(acc.length>=45){ const av=acc.sort((x,y)=>x-y)[22]; acc=[];
    if(tried&&av>tried*.9&&!fixed){ fixed=true; if(av<36){ scale=1; size(); } }        // ekran i tak rysuje 30 klatek (oszczędzanie baterii): wracamy do pełnej ostrości
    else if(!fixed&&av>24&&scale>.45){ tried=av; scale=Math.max(.45,scale*.72); size(); }
    else tried=0; }
}
function tick(dt){
  U.uT.value+=RM?0:dt; const t=U.uT.value;
  const bt=music.beat(t); U.uBeat.value=RM?.3:Math.exp(-(bt%1)*4.2)*(music.on?1:.55); U.uBar.value=bt; kick*=Math.exp(-dt*2.2); U.uKick.value=kick;
  const y=scrollY; vs+=((y-ly)/Math.max(dt,.001)/900-vs)*Math.min(1,dt*6); ly=y; ball+=dt*(RM?0:.22+clamp(vs,-4,4)*.9); U.uBall.value=ball;
  follow(y,dt); ptr.sx+=(ptr.x-ptr.sx)*Math.min(1,dt*3); ptr.sy+=(ptr.y-ptr.sy)*Math.min(1,dt*3);
  A.copy(SL).sub(SP).normalize(); B.set(-A.z,0,A.x);
  cam.position.copy(SP); if(!RM){ cam.position.addScaledVector(B,ptr.sx*.16+Math.sin(t*.31)*.05); cam.position.y+=-ptr.sy*.07+Math.sin(t*.43)*.03; }
  cam.lookAt(SL); if(!RM) cam.rotateZ(clamp(vs,-1.5,1.5)*-.012);
  U.uOpen.value=open; const s=lit===null?-1:t-lit; W.tick(t,dt,s,cam); draw();
}
function draw(){
  R.setRenderTarget(refl); R.setClearColor(0,1); R.clear(); W.mirror(true); R.render(scene,cam); W.mirror(false);
  R.setRenderTarget(main); R.clear(); R.render(scene,cam);
  let src=main; for(const d of down){ mDown.uniforms.t.value=src.texture; mDown.uniforms.px.value.set(1/src.width,1/src.height); pass(mDown,d); src=d; }
  for(let i=4;i>=0;i--){ mUp.uniforms.t.value=(i===4?down[5]:up[i+1]).texture; mUp.uniforms.b.value=down[i].texture; mUp.uniforms.px.value.set(.5/down[i+1].width,.5/down[i+1].height); pass(mUp,up[i]); }
  mOut.uniforms.uFade.value=fade*dim; if(scale>.6||n%2) glass.draw(down[1].texture,up[1].texture,down[2].texture,fade*dim,w,h,cv);
  mOut.uniforms.t.value=main.texture; mOut.uniforms.b.value=up[0].texture; pass(mOut,null);
}
let rw=0; const re=()=>{ if(cv.clientWidth!==rw){ rw=cv.clientWidth; size(); } route(); };
addEventListener('resize',re); new ResizeObserver(()=>route()).observe(document.body); addEventListener('load',route);
Promise.all([W.ready,document.fonts?document.fonts.ready:0]).then(()=>{ rw=cv.clientWidth; if(!size()){ const o=new ResizeObserver(()=>{ if(size()){ o.disconnect(); go(); } }); o.observe(cv); } else go(); });
function go(){ route(); ready=true; U.uT.value=3; if(!RM&&scrollY<innerHeight*.5) lit=U.uT.value-.1;  tick(.016); document.documentElement.classList.add('gotowe'); requestAnimationFrame(t=>{last=t;frame(t);}); }
window.__k={tick,keys:()=>keys,U,get scale(){return scale},set scale(v){scale=v;size();}};
