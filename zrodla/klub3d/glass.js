import * as T from 'three';
import {U} from './lib.js';
/* Szkło nad żywą sceną. Optyka (zakrzywienie krawędzi, ton, połysk, światło pod palcem) przeniesiona z
   LiquidDroid, library/glass/src/lens.wgsl, Apache 2.0. Zmiany: GLSL, źródłem jest bieżąca klatka, dodane lekkie rozszczepienie barw. */
export class Glass{
  constructor(R,TONE,exp){ this.R=R; this.near=new Set();
    this.m=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{b1:{value:null},b2:{value:null},b3:{value:null},uExp:exp,uFade:{value:1},rect:{value:new T.Vector4()},scr:{value:new T.Vector2()},radius:{value:0},px:{value:1},tint:{value:new T.Vector3()},tinted:{value:0},veil:{value:0},contact:{value:new T.Vector3()}},
      vertexShader:'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 v;uniform sampler2D b1,b2,b3;uniform float uExp,uFade,radius,px,tinted,veil;uniform vec4 rect;uniform vec2 scr;uniform vec3 tint,contact;${TONE}
const vec3 L=vec3(.2126,.7152,.0722);
float roll(float d,float h){float k=1.-clamp(d/max(.0001,h),0.,1.);return k*k/(1.+sqrt(max(0.,1.-k*k)));}
float gloss(float d,float y){if(d>=8.)return 0.;float f=clamp(.5+(1.-d)/px,0.,1.);float q=d<1.?f*(1.-.75*max(0.,d)):0.;float k=q*clamp((y-.1736)/.8264,0.,1.);float e=clamp((y-.6157)/.3843,0.,1.)*clamp(1.-d*.125,0.,1.);return min(1.,k+e/(1.+11.33*(1.-e)));}
vec3 back(vec2 q){vec2 s=(rect.xy+q)/scr;s.y=1.-s.y;s=clamp(s,.003,.997);vec3 c=tinted>.5?texture2D(b2,s).rgb:mix(texture2D(b1,s).rgb,texture2D(b2,s).rgb,.55)*.8+texture2D(b3,s).rgb*.2;return tone(c*1.05)*uFade;}
void main(){vec2 sz=rect.zw,h=sz*.5,loc=vec2(v.x,1.-v.y)*sz-h;float r=min(radius,min(h.x,h.y));vec2 q=abs(loc)-h+r,o=max(q,0.);float len=length(o),ins=r-len-min(max(q.x,q.y),0.);
 vec2 n=sign(loc)*(len>.0001?o/max(len,.0001):(q.x>=q.y?vec2(1,0):vec2(0,1)));float a=clamp(.5+ins/px,0.,1.);if(a<=0.){gl_FragColor=vec4(0.);return;}
 float hs=min(h.x,h.y),bev=min(.5*hs,22.),k=1.-clamp(ins/bev,0.,1.),k2=k*k,sag=roll(ins,bev),pk=min(64.,hs),spot=0.,fr=0.;
 if(contact.z>.001){vec2 d=contact.xy-h-loc;float re=max(.5,min(1.5*hs,80.)),d2=dot(d,d)/(re*re);spot=contact.z*exp2(-.564*d2)*(1.-smoothstep(3.5,5.,d2));fr=spot*clamp(.5-dot(n,d)/re,0.,1.);}
 vec2 mv=n*(pk*sag*(1.+fr*.17)),b=loc+h;vec3 s=vec3(back(b-mv*1.12).r,back(b-mv).g,back(b-mv*.88).b);float y=dot(s,L);vec3 ch=s-y,c;
 if(tinted>.5)c=mix(s*.64+tint*(.36*y),tint,.8);else{float rd=y*(hs<=64.?.40:.62),g=1.-rd;c=vec3(.05+y*g*.72)+g*(1.45+.39*rd)*ch;c=mix(c,vec3(.03,.02,.05),veil);}
 float rf=gloss(ins,abs(n.y))*(tinted>.5?.52:1.);c=mix(c,c*.912+.19,rf);c+=.13*clamp(.5+(1.-ins)/px,0.,1.)*step(ins,1.5)*(1.-rf);c+=ch*k2*.35;
 float lit=clamp(spot*(tinted>.5?.085:.14)+fr*(.29*k2*k2+.23*rf),0.,1.);if(lit>0.){vec3 z=c-dot(c,L);c=mix(c,clamp((c+.5*z)/.25,0.,1.2),lit)+.035*spot*(z+.5);}
 c=clamp(c,0.,1.);gl_FragColor=vec4(c*a,a);}`,blending:T.NoBlending,premultipliedAlpha:true});
    this.tri=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)),this.m); this.tri.frustumCulled=false; this.s=new T.Scene(); this.s.add(this.tri); this.c=new T.Camera();
    this.io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting?this.near.add(e.target):this.near.delete(e.target)),{rootMargin:'60px 0px'});
    this.scan(); new MutationObserver(()=>this.scan()).observe(document.querySelector('.page'),{childList:true,subtree:true}); }
  scan(){ document.querySelectorAll('.glass').forEach(e=>{ if(!e._s){ e._s=1; this.io.observe(e); this.touch(e); } }); }
  touch(el){ const t=el._t={x:0,y:0,a:0,to:0}; if(!el.matches('a,button,label')) return; const at=e=>{const r=el.getBoundingClientRect();t.x=e.clientX-r.left;t.y=e.clientY-r.top;};
    el.addEventListener('pointerdown',e=>{at(e);t.to=1;}); el.addEventListener('pointermove',e=>{if(t.to||e.pointerType==='mouse'){at(e);t.to=Math.max(t.to,.55);}}); ['pointerup','pointercancel','pointerleave'].forEach(n=>el.addEventListener(n,()=>t.to=0)); }
  draw(b1,b2,b3,fade,w,h,cv){
    const u=this.m.uniforms,R=this.R,SW=cv.clientWidth,SH=cv.clientHeight,D=w/SW; u.b1.value=b1;u.b2.value=b2;u.b3.value=b3;u.uFade.value=fade;u.scr.value.set(SW,SH);u.px.value=1/D; R.setRenderTarget(null);
    for(const el of this.near){ if(!el.isConnected){ this.near.delete(el); continue; }
      const r=el.getBoundingClientRect(); if(r.width<2||r.bottom<0||r.top>SH) continue; const y0=Math.max(0,-r.top-20); const W=Math.min(w,Math.round(r.width*D)),H=Math.min(h,Math.round(r.height*D)); if(W<2||H<2) continue;
      const st=el._st||(el._st={}); if(st.cls!==el.className+(el.previousElementSibling&&el.previousElementSibling.checked)){ st.cls=el.className+(el.previousElementSibling&&el.previousElementSibling.checked); const cs=getComputedStyle(el); st.r=parseFloat(cs.borderTopLeftRadius)||0; st.v=parseFloat(cs.getPropertyValue('--veil'))||0; const m=/#(..)(..)(..)/.exec(cs.getPropertyValue('--tint')); st.t=m?[1,2,3].map(i=>parseInt(m[i],16)/255):null; }
      const t=el._t; t.a+=(t.to-t.a)*.2; u.rect.value.set(r.left,r.top,r.width,r.height); u.radius.value=Math.min(st.r,r.height/2); u.veil.value=st.v; u.tinted.value=st.t?1:0; if(st.t) u.tint.value.fromArray(st.t); u.contact.value.set(t.x,t.y,t.a);
      let c=el._c; if(!c||c.parentNode!==el){ c=el._c=document.createElement('canvas'); c.className='lens'; c.setAttribute('aria-hidden','true'); el.prepend(c); }
      if(c.width!==W||c.height!==H){ c.width=W;c.height=H; }
      R.setViewport(0,0,W/R.getPixelRatio(),H/R.getPixelRatio()); R.setScissorTest(true); R.setScissor(0,0,W,H); R.render(this.s,this.c); R.setScissorTest(false);
      const x=c.getContext('2d'); x.globalCompositeOperation='copy'; x.drawImage(R.domElement,0,R.domElement.height-H,W,H,0,0,W,H); el.classList.add('gl'); }
    R.setViewport(0,0,w,h); }
}
