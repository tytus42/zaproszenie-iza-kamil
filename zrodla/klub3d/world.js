import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {U,C,mat,FLOOR,COMMON,clamp,mix,smooth} from './lib.js';
const TX='../zasoby/3d/'; const ld=new T.TextureLoader(); const waits=[];
const tex=n=>{ let ok; waits.push(new Promise(r=>ok=r)); const t=ld.load(TX+n,()=>ok(),undefined,()=>ok()); t.colorSpace=T.NoColorSpace; t.anisotropy=4; t.generateMipmaps=true; t.minFilter=T.LinearMipmapLinearFilter; return t; };
const M=(g,m,p=[0,0,0],r=[0,0,0])=>{const o=new T.Mesh(g,m);o.position.set(...p);o.rotation.set(...r);o.frustumCulled=false;return o;};
const plane=(w,h,a=1,b=1)=>new T.PlaneGeometry(w,h,a,b), box=(a,b,c)=>new T.BoxGeometry(a,b,c);
const inst=(g,m,n,f,col)=>{const o=new T.InstancedMesh(g,m,n),q=new T.Object3D(),c=new T.Color();for(let i=0;i<n;i++){q.position.set(0,0,0);q.rotation.set(0,0,0);q.scale.set(1,1,1);f(q,i);q.updateMatrix();o.setMatrixAt(i,q.matrix);if(col){c.setRGB(...col(i));o.setColorAt(i,c);}}o.frustumCulled=false;return o;};
const neon=(c,k=1)=>mat(`float d=abs(dot(normalize(N),V));c=uC*(1.7+.4*uBeat)*uK+vec3(1.)*pow(d,4.)*1.5*uK;`,{u:{uC:{value:new T.Color(...c)},uK:{value:k}}});
const path=(pts,r,closed=false,seg=120)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed,'catmullrom',.5),seg,r,8,closed);
const line=(pts,r)=>mergeGeometries(pts.slice(1).map((p,i)=>new T.TubeGeometry(new T.LineCurve3(new T.Vector3(...pts[i]),new T.Vector3(...p)),1,r,8,false)));

/* ściana z neonem: światło każdej litery wypalone osobno, więc każdą można zapalić osobno */
function signWall(name,W,H,bx,cols,opt={}){
  const u={tL:{value:tex(name+'-light.jpg')},tT:{value:tex(name+'-tube.jpg')},bx:{value:new T.Vector4(bx[0],1-bx[3],bx[2],1-bx[1])},on:{value:new T.Vector3()},c0:{value:new T.Color(...cols[0])},c1:{value:new T.Color(...cols[1])},c2:{value:new T.Color(...cols[2])},half0:{value:0}};
  if(opt.amb) u.tA={value:tex(name+'-amb.jpg')};
  const f=`vec2 w=v;vec3 l=texture2D(tL,w).rgb;l=l*l;vec2 q=(w-bx.xy)/(bx.zw-bx.xy);vec3 t=vec3(0.);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)t=texture2D(tT,q).rgb;
   vec3 o=on*(1.+.12*uBeat);c=(c0*.93+.05)*l.r*o.r+(c1*.93+.05)*l.g*o.g+(c2*.93+.05)*l.b*o.b;c*=.62;
   ${opt.amb?'float am=texture2D(tA,w).r;am*=am;c+=am*vec3(.62,.6,.9)*(.020+.022*(1.-min(on.r+on.g,1.)))*(1.-.8*max(t.r,max(t.g,t.b)));':''}
   c*=smoothstep(0.,.16,w.x)*smoothstep(1.,.84,w.x);vec3 k=smoothstep(.55,1.,t),e=smoothstep(.02,.4,t);float un=max(e.r,max(e.g,e.b));c+=un*vec3(.022,.02,.026)*(.5+k.r+k.g+k.b);
   c+=c0*e.r*o.r*2.1+c1*e.g*o.g*2.1+c2*e.b*o.b*2.1+vec3(1.)*(k.r*o.r+k.g*o.g+k.b*o.b)*1.25;`;
  return {u,m:mat(f,{u}),W,H};
}
function halves(s,g){ /* dwie połowy ściany rozsuwane na boki */
  const out=[]; for(const k of [0,1]){ const a=plane(s.W/2,s.H); const uv=a.attributes.uv; for(let i=0;i<uv.count;i++) uv.setX(i,uv.getX(i)*.5+k*.5); const o=M(a,s.m,[(k-.5)*s.W/2,s.H/2-.9,0]); g.add(o); const e=M(box(.05,s.H,.34),mat('c=mix(PINK,VIO,smoothstep(0.,4.,P.y))*(.6+2.4*uOpen)*step(.01,uOpen);'),[k?.0:0,s.H/2-.9,-.18]); g.add(e); out.push([o,e,k]); } return out; }

const wet=(lod,ex='')=>FLOOR+`vec3 wetf(vec3 P,float d){vec2 q=P.xz;float n1=fbm(q*.9),n2=ns(q*7.),n3=ns(q*vec2(3.,9.)+4.);vec2 o=(vec2(n2,n3)-.5)*vec2(.012,.03)*(1.+d*.12);float pud=smoothstep(.36,.62,n1);vec3 r=mix(mirror(o*3.,${lod}+1.6),mirror(o,${lod}),pud);return r*mix(.32,.78,pud);}${ex}`;
const LED=`float gi(float i){float k=i/7.;float w=fract(k-uBar*.25);return .22+1.5*pow(1.-w,6.)+.5*uBeat;}`;

export function stations(scene){
  const Z={}, at={}, tk={}; const zone=(n,x)=>{const g=new T.Group();g.position.x=x;g.visible=false;scene.add(g);Z[n]=g;at[n]=new T.Vector3(x,0,0);return g;};
  const floors=[]; const floor=(g,geo,m,p=[0,0,0])=>{const o=M(geo,m,p,[-Math.PI/2,0,0]);g.add(o);floors.push(o);return o;};

  /* ===== 1. ściana z neonem i tunel LED ===== */
  { const g=zone('znak',0); const s=signWall('znak',8.55,7.52,[0.33825,0.38267045454545456,0.6865,0.7536931818181818],[C.pink,C.pink,[.16,.34,1]],{amb:true}); const hv=halves(s,g);
    const N=18,sp=1.9,tw=1.55,th=3.0,r=.35,pts=[]; const cr=(x,y,a)=>{for(let i=0;i<=8;i++){const b=a+i/8*Math.PI/2;pts.push([x+Math.cos(b)*r,y+Math.sin(b)*r,0]);}};
    cr(tw-r,th-r,0);cr(-tw+r,th-r,Math.PI/2);cr(-tw+r,.02+r,Math.PI);cr(tw-r,.02+r,Math.PI*1.5);
    const fr=path(pts,.024,true,260);
    g.add(inst(fr,mat(`float e=gi(I);vec3 h=hue(I*.07-uBar*.02);float d=abs(dot(normalize(N),V));c=h*(.35+1.7*e)+vec3(1.)*pow(d,7.)*(.05+1.1*e);`,{fd:LED}),N,(q,i)=>q.position.set(0,0,-1.4-i*sp)));
    /* ściany tunelu łapią światło najbliższych ramek */
    const wl=mat(`float z=(-P.z-1.4)/${sp.toFixed(1)};float i0=floor(z);for(int k=-1;k<=2;k++){float i=i0+float(k);if(i<0.||i>${N-1}.)continue;float d=(z-i)*${sp.toFixed(1)};float w=1./(1.+d*d*9.);vec3 h=hue(i*.07-uBar*.02);c+=h*w*gi(i)*.75;}
      float pan=smoothstep(.0,.03,abs(fract(v.y*3.)-.5)*.5);c*=.55+.45*pan;vec3 R=reflect(-V,normalize(N));c*=(.10+.55*pow(1.-abs(dot(normalize(N),V)),2.5))*(.8+.35*fbm(P.zy*2.));c+=vec3(.002,.0015,.004);`,{fd:LED});
    const Ln=N*sp+2; g.add(M(plane(Ln,th+.3),wl,[-tw-.12,th/2,-Ln/2],[0,Math.PI/2,0]),M(plane(Ln,th+.3),wl,[tw+.12,th/2,-Ln/2],[0,-Math.PI/2,0]),M(plane(tw*2+.3,Ln),wl,[0,th+.12,-Ln/2],[Math.PI/2,0,0]));
    const inner=new T.Group(); inner.add(...g.children.slice(-4)); g.add(inner);
    g.add(M(plane(2.6,2.6),mat('float d=length(v-.5)*2.;c=mix(VIO,PINK,.5+.5*sin(uT*.4))*exp(-d*d*5.)*1.6*uOpen;',{add:true}),[0,1.6,-Ln+.3]));
    /* ściana LED nad wejściem: korektor w rytm muzyki */
    g.add(M(plane(9,5),mat(`vec2 q=vec2(P.x*3.6,(P.y-3.3)*7.);vec2 id=floor(q),f=abs(fract(q)-.5);float cx=abs(id.x+.5);float hh=(3.+9.*ns(vec2(cx*.55,uBar*1.0))+7.*uBeat*exp(-cx*.12))*(1.-cx*.028);float on=step(id.y,hh);float led=smoothstep(.46,.36,f.x)*smoothstep(.44,.3,f.y);c=mix(CYAN,mix(VIO,PINK,clamp(id.y/14.,0.,1.)),clamp(id.y/5.,0.,1.))*led*(on*1.1+.012)*step(0.,id.y)+vec3(.002);c*=uOpen;`),[0,5.6,-1.2])); inner.add(g.children[g.children.length-1]);
    /* zakurzone światło w szczelinie */
    floor(g,plane(26,54),mat(`float d=length(P-cp);c=wetf(P,d)*(1.-smoothstep(5.,30.,d)*.6);c+=vec3(.0025,.002,.004)*(.5+fbm(P.xz*3.));`,{fd:wet('1.2')}),[0,0,-18]);
    tk.znak=(t,dt,s2)=>{ const o=smooth(clamp(U.uOpen.value,0,1)); hv.forEach(([m,e,k])=>{const sx=(k?1:-1)*o*3.6;m.position.x=(k-.5)*s.W/2+sx;e.position.x=sx+(k?.03:-.03);e.visible=o>.005;}); inner.visible=o>.002;
      const f=(a,d)=>{const x=s2-a;if(s2<0||x<0)return 0;if(x>d)return 1;const q=Math.floor(x*17);return (Math.sin(q*12.9898+a*7)*43758.5453%1+1)%1>.48?.95:.06;};
      const w=k=>1-.09*Math.max(0,Math.sin(t*.9+k*2)*Math.sin(t*3.1+k)); s.u.on.value.set(f(.25,.9)*w(0),f(.95,.8)*w(1),f(1.55,.7)*w(2)); };
  }

  /* ===== 2. parkiet ===== */
  const BALL=`const vec3 BC=vec3(BX,5.1,0.);
   vec3 spots(vec3 p,vec3 n){vec3 d=p-BC;float L=length(d);d/=L;float cs=cos(uBall),sn=sin(uBall);vec3 e=vec3(d.x*cs-d.z*sn,d.y,d.x*sn+d.z*cs);float la=asin(clamp(e.y,-1.,1.))/PI*15.;float row=floor(la);float nn=max(4.,floor(30.*cos((row+.5)/15.*PI)));float lo=(atan(e.z,e.x)/(2.*PI)+.5)*nn+h1(row)*3.;vec2 id=vec2(floor(lo),row);vec2 f=vec2((fract(lo)-.5)*30./nn*cos((row+.5)/15.*PI)*1.,fract(la)-.5);float r=length(f-(vec2(h2(id),h2(id+9.))-.5)*.34);float s=smoothstep(.2,.07,r)*step(.35,h2(id+3.));vec3 c=hue(h2(id+5.)*1.0);c=mix(c,vec3(1.,.95,1.),step(.72,h2(id+7.))*.8);return c*s*(max(0.,dot(-d,n))*.8+.2)*(1.+uBeat*1.2+uKick)*22./(L*L+6.);}`;
  const beams=[]; let party;
  { const X=60,g=zone('sala',X); const ball=BALL.replace('BX',X.toFixed(1));
    const wash=`vec3 wash(vec3 p){vec3 q=p-vec3(${X}.,0.,0.);float n=fbm(vec2(atan(q.z,q.x)*2.,q.y*.4));return (PINK*exp(-dot(q.xz-vec2(-8.,-9.),q.xz-vec2(-8.,-9.))*.02)+BLUE*exp(-dot(q.xz-vec2(8.,-8.),q.xz-vec2(8.,-8.))*.02)*1.3+VIO*exp(-dot(q.xz-vec2(0.,-14.),q.xz-vec2(0.,-14.))*.02))*(.05+.05*uBeat+.12*uKick)*(.6+.8*n);}`;
    const wallM=mat(`vec3 n=normalize(N);if(dot(n,V)<0.)n=-n;float al=.55+.35*fbm(P.xy*vec2(1.6,1.6)+P.z);float pn=smoothstep(.0,.02,abs(fract((P.x+P.z)*.5)-.5))*smoothstep(0.,.02,abs(fract(P.y*.5)-.5));c=(spots(P,n)*1.3+wash(P))*al*(.55+.45*pn);`,{fd:ball+wash});
    const w=20,h=8.4,d=34; [[0,h/2,-d/2+4,0,w],[-w/2,h/2,0,Math.PI/2,d],[w/2,h/2,0,-Math.PI/2,d]].forEach(([x,y,z,r,l])=>g.add(M(plane(l,h),wallM,[x,y,z],[0,r,0]))); g.add(M(plane(w,d),wallM,[0,h,0],[Math.PI/2,0,0]));
    /* kratownica */
    const tr=mat('float e=pow(1.-abs(dot(normalize(N),V)),2.);c=vec3(.012,.011,.016)+spots(P,normalize(N))*.35+(PINK+BLUE)*.04*e;',{fd:ball}); for(const z of [-4,2.6]) for(const [y,q] of [[7.3,0],[6.9,.25],[6.9,-.25]]) g.add(M(new T.CylinderGeometry(.035,.035,18,6),tr,[0,y,z+q],[0,0,Math.PI/2]));
    /* kula */
    const bm=mat(`vec3 n0=normalize(Lp);float N0=26.,la=asin(clamp(n0.y,-1.,1.)),y=(la/PI+.5)*N0,j=floor(y),lc=((j+.5)/N0-.5)*PI,nn=max(4.,floor(2.*N0*cos(lc))),x=(atan(n0.z,n0.x)/(2.*PI)+.5)*nn,i=floor(x),lo=((i+.5)/nn-.5)*2.*PI;vec2 id=vec2(i,j);
       vec3 tn=vec3(cos(lc)*cos(lo),sin(lc),cos(lc)*sin(lo));tn=normalize(tn+(vec3(h2(id),h2(id+3.),h2(id+8.))-.5)*.10);float cs=cos(uBall),sn=sin(uBall);vec3 wn=vec3(tn.x*cs+tn.z*sn,tn.y,-tn.x*sn+tn.z*cs);vec3 r=reflect(-V,wn);
       vec3 e=vec3(.012)+.05*vec3(.5,.55,.8)*ns(r.xy*4.+r.z*3.);vec3 l;
       l=normalize(vec3(-.8,.45,.5));e+=PINK*(pow(max(dot(r,l),0.),40.)*16.+pow(max(dot(r,l),0.),5.)*.35);l=normalize(vec3(.85,.3,.5));e+=BLUE*(pow(max(dot(r,l),0.),40.)*20.+pow(max(dot(r,l),0.),5.)*.55);
       l=normalize(vec3(.1,.95,.3));e+=vec3(1.,.95,1.)*pow(max(dot(r,l),0.),60.)*14.;l=normalize(vec3(-.2,-.6,.8));e+=VIO*(pow(max(dot(r,l),0.),24.)*7.+pow(max(dot(r,l),0.),4.)*.4);l=normalize(vec3(.5,-.1,-.9));e+=CYAN*pow(max(dot(r,l),0.),30.)*9.;
       vec2 q=abs(fract(vec2(x,y))-.5);float g=smoothstep(.485,.44,max(q.x,q.y));c=e*(.08+g)*(1.+uBeat*.5+uKick);`);
    g.add(M(new T.SphereGeometry(1.35,64,48),bm,[0,5.1,0]),M(new T.CylinderGeometry(.018,.018,2.2,6),tr,[0,7.5,0]));
    g.add(M(new T.PlaneGeometry(11,11),mat('vec2 q=v-.5;float r=length(q)*2.,a=atan(q.y,q.x);float s=pow(ns(vec2(a*9.+uBall*2.,2.)),5.)*2.+pow(ns(vec2(a*21.-uBall*3.,7.)),7.)*3.;c=hue(a/6.28+uT*.03)*s*smoothstep(.22,.27,r)*pow(max(0.,1.-r),2.2)*(.5+.6*uBeat+uKick);',{add:true}),[0,5.1,-.2]));
    /* ruchome głowy ze snopami światła */
    const cone=new T.CylinderGeometry(.05,1.05,9,28,1,true); cone.translate(0,-4.5,0);
    const cm=mat(`float t=1.-v.y;float f=abs(dot(normalize(N),V));float n=.55+.9*fbm(vec2(P.x*.7+P.z*.7,P.y*.8-uT*.25));c=IC*pow(f,2.6)*pow(1.-t,1.35)*n*(.30+.55*uBeat+uKick*.9);`,{add:true});
    const bmesh=inst(cone,cm,10,(q,i)=>{q.position.set((i%5-2)*3.4,7.1,i<5?-4:2.6);},i=>[C.pink,C.blue,C.vio,C.cyan,C.pink][(i+(i>4?2:0))%5]); g.add(bmesh);
    const hm=mat('c=vec3(.01)+IC*2.6*step(.3,-normalize(N).y)*(.5+uBeat+uKick);'); const heads=inst(new T.SphereGeometry(.17,16,10),hm,10,(q,i)=>q.position.set((i%5-2)*3.4,7.1,i<5?-4:2.6),i=>[C.pink,C.blue,C.vio,C.cyan,C.pink][(i+(i>4?2:0))%5]); g.add(heads);
    /* lasery */
    const lg=plane(.05,24); lg.translate(0,12,0); const lm=mat('float x=abs(v.x-.5)*2.;c=mix(CYAN,PINK,step(9.5,I))*exp(-x*x*9.)*(1.1-v.y)*(.35+.9*uBeat+uKick)*(.6+.6*ns(vec2(v.y*18.-uT*2.,I)));',{add:true}); const las=inst(lg,lm,20,()=>{}); g.add(las);
    const q=new T.Object3D(),dir=new T.Vector3(),up=new T.Vector3(0,1,0);
    party=(t)=>{ const b=U.uBar.value; for(let i=0;i<10;i++){ q.position.set((i%5-2)*3.4,7.1,i<5?-4:2.6); const ph=i*.7; q.rotation.set(Math.sin(b*PI2/16+ph)*.55+(i<5?-.15:-.35),0,Math.sin(b*PI2/8+ph*1.3)*.6-(i%5-2)*.12); q.scale.setScalar(1); q.updateMatrix(); bmesh.setMatrixAt(i,q.matrix); } bmesh.instanceMatrix.needsUpdate=true;
      for(let i=0;i<20;i++){ const s=i<10?-1:1,k=(i%10)/9-.5; q.position.set(s*8.6,1.1,-11); dir.set(-s*(.55+k*.5+Math.sin(b*PI2/16)*.25),.32+Math.sin(b*PI2/12+k*3+s)*.2,1).normalize(); q.quaternion.setFromUnitVectors(up,dir); q.scale.setScalar(1); q.updateMatrix(); las.setMatrixAt(i,q.matrix); } las.instanceMatrix.needsUpdate=true; };
    const PI2=Math.PI*2; tk.sala=party;
    /* podłoga LED */
    floor(g,plane(20,34),mat(`vec2 q=P.xz-vec2(${X}.,0.);vec2 id=floor(q),f=abs(fract(q)-.5);float d=length(P-cp);float gr=smoothstep(.495,.455,max(f.x,f.y));float s=floor(uBar);float on=step(.62,h2(id+floor(s*.5)*1.7));float rg=pow(.5+.5*sin(length(id-vec2(0.,-2.))*1.1-uBar*PI*.5),6.);vec3 h=hue(h2(id+2.)*.55+uBar*.02);
      vec3 em=h*(on*(.16+.5*uBeat)+rg*.55*(.5+uBeat)+uKick*.7)*(1.-.75*smoothstep(0.,.5,max(f.x,f.y)))*gr;vec3 r=mirror((vec2(ns(P.xz*5.),ns(P.zx*5.+3.))-.5)*.012,.8);float fr=.28+.5*pow(1.-max(V.y,0.),4.);c=em*exp(-d*.05)+r*fr*gr+spots(P,vec3(0.,1.,0.))*.42;`,{fd:FLOOR+ball}));
  }

  /* ===== 3. bar ===== */
  { const g=zone('bar',120); const sh=[1.32,1.98,2.64];
    g.add(M(plane(11,3.6),mat(`float y=P.y;float k=0.;for(int i=0;i<4;i++){float s=1.32+.66*float(i);float d=s+.62-y;k+=exp(-abs(y-s)*7.)*step(s-.02,y)*1.4;}float x=(P.x-120.)*.35;vec3 a=mix(PINK,VIO,.5+.5*sin(x*1.6+uT*.25));c=a*(.05+k*.42)*(.88+.25*uBeat);c+=mix(a,vec3(1.),.25)*exp(-abs(fract((y-1.32)/.66)*.66)*42.)*step(1.31,y)*.9;c*=smoothstep(3.7,3.2,y);`),[0,2.4,-1.32]));
    const pr=[[[.046,0],[.048,.02],[.048,.2],[.043,.235],[.018,.29],[.016,.37],[.019,.375],[.019,.395],[0,.395]],[[.052,0],[.056,.02],[.05,.17],[.022,.24],[.018,.33],[.022,.335],[.022,.36],[0,.36]],[[.038,0],[.04,.015],[.04,.24],[.03,.3],[.014,.36],[.013,.42],[.016,.425],[.016,.44],[0,.44]],[[.06,0],[.063,.02],[.063,.13],[.056,.155],[.02,.18],[.02,.225],[.027,.23],[.027,.27],[0,.27]]];
    const hs=[.395,.36,.44,.27], tint=[[.16,.62,.2],[1,.42,.05],[.75,.85,1],[.85,.2,.05],[.1,.55,.7],[1,.75,.3],[.95,.15,.4]];
    pr.forEach((p,k)=>{ const ge=new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),22);
      const bm=mat(`vec3 n=normalize(N);float d=abs(dot(n,V)),y=Lp.y/uH;float x=(P.x-120.)*.35;vec3 bk=mix(PINK,VIO,.5+.5*sin(x*1.6+uT*.25))*.62+vec3(.05,.03,.045);float lv=step(y,.28+.4*h1(I+${k}.*13.));vec3 tr=mix(vec3(.75)+.25*IC,IC*1.15,lv);c=bk*tr*(.05+1.15*pow(d,1.7))*(.5+.9*exp(-Lp.y*5.));
        vec3 sx=normalize(cross(V,vec3(0.,1.,0.)));float s=dot(n,sx);c+=vec3(.8,.5,.7)*(exp(-pow((s-.62)/.05,2.))*.55+exp(-pow((s+.72)/.035,2.))*.35)*step(y,.93);float lb=step(.14,y)*step(y,.42)*step(.22,h1(I*3.+${k}.));vec3 lc=mix(vec3(.02,.015,.03),vec3(.5,.45,.4),step(.6,h1(I+4.)))*(.35+.4*d);lc+=vec3(.5,.35,.2)*(1.-smoothstep(.0,.012,abs(y-.36)))*d*.6;c=mix(c,lc+bk*.03,lb);c=mix(c,vec3(.03,.02,.02)+vec3(.7,.5,.25)*pow(d,6.)*.25,step(.92,y));`,{u:{uH:{value:hs[k]}}});
      const pos=[]; for(let s=0;s<3;s++) for(let i=0;i<48;i++) if((i*7+s*3+(i>>2))%4===k) pos.push([-4.6+i*.192+(Math.sin(i*9.1+s)*.018),sh[s]+.012,-1.08+Math.sin(i*3.7+s)*.04]);
      g.add(inst(ge,bm,pos.length,(q,i)=>{q.position.set(...pos[i]);q.scale.setScalar(1.28+.1*Math.sin(i*5.));q.rotation.y=i;},i=>tint[(i*5+k*2)%7])); });
    const shelf=mat('c=vec3(.01,.008,.012)+mix(PINK,vec3(1.),.45)*step(.98,normalize(N).z)*1.9*(1.+.3*uBeat);'); sh.forEach(y=>g.add(M(box(10.6,.028,.34),shelf,[0,y,-1.09])));
    /* lada */
    const gl=FLOOR; const bt=`vec3 br(vec2 p){float k=0.;for(int i=0;i<3;i++)k+=exp(-pow((p.y-.55-.75*float(i))*5.,2.));float x=(p.x-120.)*.35;return mix(PINK,VIO,.5+.5*sin(x*1.6+uT*.25))*(.1+k*.8);}`;
    g.add(M(box(11,.09,1.0),mat(`vec3 n=normalize(N);if(n.y>.5){vec2 q=P.xz;float w=(ns(q*vec2(2.,9.))-.5)*.05+(fbm(q*3.)-.5)*.12;vec3 r=reflect(-V,vec3(w,1.,w));float t=(-1.32-P.z)/min(r.z,-.05);vec3 h=P+r*t;float blk=.55+.45*step(.38,h2(floor(vec2((h.x-120.)/.192,h.y/.66))));c=br(vec2(h.x,h.y-1.05))*blk*(.16+.7*pow(1.-max(dot(n,V),0.),3.))*1.4+vec3(.006,.004,.006);}else{c=vec3(.006)+PINK*exp(-abs(P.y-1.0)*40.)*.9*step(n.y,.5)*step(.5,n.z);}`,{fd:bt}),[0,1.05,.35]));
    g.add(M(plane(11,1.05),mat(`float r=abs(fract(P.x*3.2)-.5);c=(PINK*.8+VIO*.5)*exp(-(1.02-P.y)*3.2)*.5*(.35+.65*smoothstep(.05,.3,r))+vec3(.002);`),[0,.52,.86]));
    /* drinki na ladzie */
    const cup=new T.LatheGeometry([[.0,0],[.055,.004],[.05,.012],[.008,.02],[.007,.12],[.02,.135],[.1,.235],[.098,.238],[.016,.142]].map(a=>new T.Vector2(...a)),40), lq=new T.CylinderGeometry(.078,.012,.066,36), cc=[C.pink,C.cyan,C.amb,C.vio,C.pink,C.cyan];
    const gm=mat('float d=abs(dot(normalize(N),V));c=vec3(.9,.8,1.)*(pow(1.-d,3.)*.9+.015)+PINK*.05;',{add:true}), lm=mat('float d=abs(dot(normalize(N),V));c=IC*(.7+1.1*Lp.y*9.+.6*uBeat)*(.5+.6*d)+vec3(1.)*pow(1.-d,4.)*.3;');
    const px=[-1.9,-1.15,-.1,.55,1.5,2.05]; g.add(inst(lq,lm,6,(q,i)=>{q.position.set(px[i],1.095+.184,.42+Math.sin(i*4)*.16);q.scale.setScalar(1.15);},i=>cc[i]),inst(cup,gm,6,(q,i)=>{q.position.set(px[i],1.095,.42+Math.sin(i*4)*.16);q.scale.setScalar(1.15);}));
    /* neon: kieliszek nad barem */
    const mg=new T.Group(); mg.position.set(.4,3.05,-1.15); mg.scale.setScalar(.92); mg.add(M(line([[-.42,.62,0],[.42,.62,0],[0,.18,0],[-.42,.62,0]],.017),neon(C.pink)),M(line([[0,.18,0],[0,-.22,0]],.017),neon(C.pink)),M(line([[-.2,-.23,0],[.2,-.23,0]],.017),neon(C.pink)),M(path([[.1,.5,0],[.17,.57,0],[.24,.5,0],[.17,.43,0]],.016,true,40),neon([.15,1,.25])),M(line([[-.12,.36,0],[.42,.78,0]],.012),neon(C.cyan))); mg.position.y=3.45; g.add(mg);
    g.add(M(plane(11,3),mat('vec2 q=vec2(P.x-120.4,P.y-3.65);c=(PINK*.55+CYAN*.12)*exp(-dot(q,q)*1.7)*.5*(.6+.5*fbm(P.xy*6.));'),[0,4.9,-1.33]));
    floor(g,plane(16,14),mat('c=wetf(P,length(P-cp));',{fd:wet('1.8')}),[0,0,2]);
    tk.bar=()=>{};
  }

  /* ===== 4. basen ===== */
  { const X=180,g=zone('basen',X); const ca=`float caus(vec2 p){float t=uT*.55;vec2 q=p;float k=0.;for(int i=0;i<3;i++){float f=float(i);q+=vec2(sin(q.y*1.7+t+f),cos(q.x*1.6-t*1.1+f*2.))*.55;k+=abs(sin(q.x*1.35+f)*cos(q.y*1.45-f));}return pow(clamp(1.25-k*.55,0.,1.),4.);}`;
    const wm=mat(`vec3 n=normalize(N);vec2 q=abs(n.x)>.5?P.zy:P.xy;float ti=smoothstep(0.,.03,abs(fract(q.x*1.6)-.5))*smoothstep(0.,.03,abs(fract(q.y*1.6)-.5));vec3 s=vec3(.012,.012,.02);s+=CYAN*(caus(q*1.3)*.6+.06)*exp(-P.y*.75);float z=P.z;s+=(PINK*exp(-pow(P.y-3.4,2.)*1.6)*.28+VIO*.03);c=s*(.55+.45*ti)*(.8+.4*fbm(q*2.));`,{fd:ca});
    const w=9,h=4.4,d=30; g.add(M(plane(d,h),wm,[-w/2,h/2,-d/2+5],[0,Math.PI/2,0]),M(plane(d,h),wm,[w/2,h/2,-d/2+5],[0,-Math.PI/2,0]),M(plane(w,d),wm,[0,h,-d/2+5],[Math.PI/2,0,0]),M(plane(w,h),mat(`vec2 q=P.xy-vec2(${X}.,2.1);float a=q.y-.2-sin(q.x*3.4+uT*.6)*.16,b=q.y+.22-sin(q.x*3.4+uT*.6)*.16;float e=smoothstep(2.6,1.7,abs(q.x));c=(PINK*exp(-abs(a)*2.6)+CYAN*exp(-abs(b)*2.6))*.36*e*(.5+.7*fbm(P.xy*4.))+CYAN*.1*exp(-P.y*1.2)*(.4+caus(P.xy*1.4));`,{fd:ca}),[0,h/2,-d+5]));
    /* neonowe fale płyną */
    const wv=(c,o)=>{const pts=[];for(let i=0;i<=60;i++)pts.push([-2.1+i*.07,0,0]);const m=neon(c);m.vertexShader=m.vertexShader.replace('Lp=p;',`p.y+=sin(p.x*3.4+uT*.6)*.16;Lp=p;`);return M(path(pts,.035,false,160),m,[0,2.1+o,-d+5.12]);}; g.add(wv(C.pink,.2),wv(C.cyan,-.22));
    /* listwy na suficie i łuki */
    const st=neon(C.pink,.9),sc=neon(C.cyan,.9); g.add(M(box(.05,.05,d-2),st,[-3.1,h-.06,-d/2+5]),M(box(.05,.05,d-2),st,[3.1,h-.06,-d/2+5]));
    for(let i=0;i<5;i++){ g.add(M(line([[-w/2+.1,0,0],[-w/2+.1,h-.1,0],[w/2-.1,h-.1,0],[w/2-.1,0,0]],.03),i%2?sc:neon(C.vio,.9),[0,0,-2-i*5])); }
    /* koła do pływania */
    const rg=mat(`float a=atan(Lp.y,Lp.x)/(2.*PI)*8.;vec3 b=mix(uC,vec3(.9,.85,.95),step(.5,fract(a)));vec3 n=normalize(N);float f=pow(1.-abs(dot(n,V)),3.);c=b*(CYAN*.55*max(0.,.45-n.y)+PINK*.42*max(0.,n.y)+vec3(.05))+f*(PINK+CYAN)*.35;`,{u:{uC:{value:new T.Color(1,.12,.35)}}}); const r1=M(new T.TorusGeometry(.5,.17,18,44),rg,[-1.35,.1,-5.5]),r2=M(new T.TorusGeometry(.42,.145,18,44),rg,[1.75,.09,-10]); g.add(r1,r2);
    floor(g,plane(w,d),mat(`vec2 q=P.xz;float t=uT;vec2 n=vec2(0.);n+=vec2(cos(q.x*1.9+t*.9+sin(q.y*1.1)),cos(q.y*2.3-t*.8))*.35;n+=vec2(cos(q.x*4.7-t*1.4+q.y*1.7),cos(q.y*5.3+t*1.6-q.x))*.24;n+=vec2(ns(q*7.+t*.8)-.5,ns(q*7.3-t*.7+9.)-.5)*.55;
       for(int i=0;i<4;i++){float a=t-uDrops[i].z;if(a<0.||a>5.)continue;vec2 r=q-uDrops[i].xy;float l=length(r),w=l-a*1.7;n+=normalize(r+.0001)*sin(w*11.)*exp(-w*w*5.)*exp(-a*.8)*2.2;}
       float d=length(P-cp);vec3 nn=normalize(vec3(n.x*.09,1.,n.y*.09));float f=.05+.95*pow(1.-max(dot(nn,V),0.),4.);vec3 rf=mirror(vec2(n.x*.028,n.y*.075)/(1.+d*.05),.6);
       vec2 u=q-V.xz/max(V.y,.12)*.7+n*.12;float ti=smoothstep(.0,.05,abs(fract(u.x*1.2)-.5))*smoothstep(.0,.05,abs(fract(u.y*1.2)-.5));float lg=exp(-pow(abs(q.x-${X}.)-4.3,2.)*.35);vec3 bd=vec3(.0,.17,.26)*(.35+1.1*lg)+vec3(.02,.55,.7)*caus(u*1.15)*(.35+.9*lg);bd*=.72+.28*ti;
       c=bd*(1.-f)*exp(-d*.045)+rf*f*1.15;`,{fd:FLOOR+ca}),[0,0,-d/2+5]);
    tk.basen=t=>{ r1.position.y=.1+Math.sin(t*1.1)*.025; r1.rotation.set(-Math.PI/2+Math.sin(t*.9)*.05,Math.cos(t*.8)*.05,t*.12); r2.position.y=.09+Math.sin(t*1.3+2)*.02; r2.rotation.set(-Math.PI/2+Math.cos(t*1.1)*.05,Math.sin(t*.7)*.05,-t*.1); r1.position.x=-1.35+Math.sin(t*.13)*.25; };
  }

  /* ===== 5. pokój na piętrze ===== */
  { const X=240,g=zone('pokoj',X); const s=signWall('zzz',6.4,5.24,[.35227,.26389,.70318,.695],[C.vio,C.vio,[.62,.2,1]]); g.add(M(plane(s.W,s.H),s.m,[0,s.H/2-.5,0]));
    /* unoszące się iskierki */
    g.add(inst(plane(.03,.03),mat('float d=length(v-.5)*2.;c=mix(VIO,PINK,h1(I))*exp(-d*d*4.)*(.4+1.1*pow(.5+.5*sin(uT*.8+I*2.),3.));',{add:true,vm:'float a=fract(h1(I)+uT*.012*(1.+h1(I+3.)));p.y+=a*3.6;p.x+=sin(uT*.3+I*1.7)*.18;'}),90,(q,i)=>q.position.set((Math.sin(i*12.9)*.5)*4.2,0,.3+((i*7.7)%31)/31*3)));
    /* łóżko w cieniu */
    const bd=mat('vec3 n=normalize(N);if(dot(n,V)<0.)n=-n;vec3 l=vec3(240.6,2.6,.4)-P;float r=length(l);c=VIO*max(0.,dot(n,l/r)*.75+.25)*1.5/(1.+r*r*.55)+vec3(.003);'); const rb=(a,b,c,r)=>{const sh=new T.Shape();const x=a/2-r,y=c/2-r;sh.absarc(x,y,r,0,Math.PI/2);sh.absarc(-x,y,r,Math.PI/2,Math.PI);sh.absarc(-x,-y,r,Math.PI,Math.PI*1.5);sh.absarc(x,-y,r,Math.PI*1.5,Math.PI*2);const e=new T.ExtrudeGeometry(sh,{depth:b,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:4,curveSegments:8});e.rotateX(-Math.PI/2);return e;};
    g.add(M(rb(2.2,.16,1.5,.08),bd,[0,.12,1.0]),M(rb(2.1,.2,1.42,.16),bd,[0,.34,1.0]),M(rb(.8,.12,.42,.18),bd,[-.52,.62,.52],[.22,0,0]),M(rb(.8,.12,.42,.18),bd,[.52,.62,.52],[.22,0,0]),M(rb(2.3,.07,.95,.2),bd,[0,.6,1.35],[.02,0,0]));
    floor(g,plane(12,12),mat('c=wetf(P,length(P-cp))*.9;',{fd:wet('2.0')}),[0,0,4]);
    tk.pokoj=t=>{ const c=t*.55; const f=k=>.25+.8*smooth(clamp(1-Math.abs(((c-k*.33)%1+1)%1-.35)*2.6,0,1)); s.u.on.value.set(f(0),f(1),f(2)); };
  }

  /* ===== 6. taksówka w deszczu ===== */
  { const X=300,g=zone('ulica',X); const car=new T.Group();
    const body=new T.Shape(); body.moveTo(-2.2,.34); body.lineTo(-2.24,.62); body.quadraticCurveTo(-2.22,.86,-1.95,.9); body.lineTo(-1.28,.98); body.quadraticCurveTo(-.86,1.38,-.42,1.42); body.lineTo(.36,1.42); body.quadraticCurveTo(.78,1.4,1.16,.97); body.quadraticCurveTo(1.9,.9,2.14,.74); body.quadraticCurveTo(2.26,.6,2.22,.34); body.lineTo(1.78,.3); body.absarc(1.38,.32,.4,0,Math.PI,false); body.lineTo(-.98,.28); body.absarc(-1.38,.32,.4,0,Math.PI,false); body.lineTo(-2.2,.34);
    const bg=new T.ExtrudeGeometry(body,{depth:1.44,bevelEnabled:true,bevelSize:.07,bevelThickness:.14,bevelSegments:6,curveSegments:18}); bg.translate(0,0,-.72);
    const paint=mat(`vec3 n=normalize(N);if(dot(n,V)<0.)n=-n;vec3 r=reflect(-V,n);float f=pow(1.-max(dot(n,V),0.),3.);vec3 e=AMB*pow(max(0.,1.-abs(r.y-.25)*3.),2.)*.5*(.4+ns(r.xz*5.+uT*.05))+PINK*.35*smoothstep(.2,.9,-r.x)*step(-.2,r.y)+BLUE*.45*smoothstep(.2,.9,r.x)*step(-.2,r.y);c=vec3(.9,.40,.02)*(.018+.05*max(n.y,0.))+e*(.12+1.0*f);float ck=step(.5,fract((Lp.x+floor(Lp.y*16.)*.0625*1.)*8.));if(abs(Lp.y-.76)<.0625&&abs(n.z)>.6)c+=vec3(.035)*step(.5,fract(floor(Lp.x*16.)*.5+floor((Lp.y-.76)*16.)*.5));c+=AMB*exp(-length(Lp-vec3(0.,1.62,0.))*3.2)*1.1*max(n.y+.4,0.);`);
    car.add(M(bg,paint));
    const win=new T.Shape(); win.moveTo(-1.12,1.0); win.quadraticCurveTo(-.78,1.32,-.42,1.34); win.lineTo(.34,1.34); win.quadraticCurveTo(.68,1.32,1.0,1.0); win.lineTo(-1.12,1.0); const wg=new T.ShapeGeometry(win,14); const wmt=mat('vec3 r=reflect(-V,vec3(0.,0.,1.));c=vec3(.004,.004,.008)+vec3(.016,.010,.028)*(.3+ns(vec2(Lp.x*3.+uT*.2,Lp.y*8.)))+AMB*.05*smoothstep(1.05,1.34,Lp.y)+vec3(.0)*r;c*=smoothstep(.0,.02,abs(Lp.x+.04)-.02);'); car.add(M(wg,wmt,[0,0,.868]));
    const wh=[]; for(const x of [-1.38,1.38]){ const w=M(new T.CylinderGeometry(.34,.34,.2,36),mat('vec3 n=normalize(N);float r=length(Lp.xz);float sp=smoothstep(.3,.6,abs(sin(atan(Lp.z,Lp.x)*3.5)));c=vec3(.006);if(abs(Lp.y)>.095)c+=vec3(.22,.17,.13)*sp*smoothstep(.25,.23,r)*smoothstep(.03,.06,r)*.6+vec3(.3,.22,.15)*(1.-smoothstep(.0,.014,abs(r-.235)));'),[x,.34,.79],[Math.PI/2,0,0]); car.add(w); wh.push(w); }
    /* TAXI na dachu */
    const cv=document.createElement('canvas'); cv.width=512; cv.height=160; const tt=new T.CanvasTexture(cv); tt.colorSpace=T.NoColorSpace; const pt=()=>{const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,512,160);x.fillStyle='#000';x.font='700 128px Montserrat,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('TAXI',256,88);tt.needsUpdate=true;}; pt(); document.fonts&&document.fonts.load('700 128px Montserrat','TAXI').then(pt);
    const lb=mat('float k=1.;if(abs(normalize(N).z)>.6)k=texture2D(tt,vec2(clamp((Lp.x+.36)/.72,0.,1.),clamp((Lp.y+.115)/.23,0.,1.))).r;c=mix(vec3(.06,.02,.0),AMB*3.2+vec3(.9,.7,.3),k);',{u:{tt:{value:tt}}}); car.add(M(box(.74,.24,.2),lb,[-.04,1.62,.05]));
    /* reflektory */
    const lampF=neon([1,.85,.62],1.6),lampR=neon([1,.02,.03],1.1); car.add(M(box(.07,.09,.3),lampF,[2.2,.66,.55]),M(box(.07,.09,.3),lampF,[2.2,.66,-.55]),M(box(.05,.07,.36),lampR,[-2.27,.74,.55]),M(box(.03,.05,.3),lampR,[-2.2,.74,.86]));
    const hb=new T.CylinderGeometry(.1,1.5,7,24,1,true); hb.translate(0,-3.5,0); const hl=mat('float f=abs(dot(normalize(N),V));c=vec3(1.,.8,.55)*pow(f,2.)*pow(v.y,2.2)*.26*(.7+.6*fbm(vec2(P.x*1.5-uT*.6,P.y*2.)));',{add:true}); car.add(M(hb,hl,[2.2,.66,.4],[0,0,Math.PI/2+.06]));
    g.add(car);
    /* miasto w tle: bokeh */
    const bc=[C.amb,C.red,C.warm,C.cyan,C.pink,C.warm,C.amb]; g.add(inst(new T.CircleGeometry(.5,36),mat('float d=length(v-.5)*2.;c=IC*(.22+.30*smoothstep(.75,.97,d))*smoothstep(1.,.93,d)*(.75+.35*sin(uT*.9+I*2.1));',{add:true}),150,(q,i)=>{const h=k=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x);};const r=.18+h(1)**2*1.15;q.position.set((h(2)-.5)*20,.3+h(3)**1.8*6.5,-7-h(4)*5);q.scale.setScalar(r);},i=>{const c=bc[(i*5+(i>>3))%7],k=.35+((i*31)%13)/13*.9;return c.map(x=>x*k);}));
    g.add(M(plane(60,34),mat('c=mix(vec3(.02,.008,.03),vec3(.0,.002,.008),smoothstep(0.,6.,P.y))+AMB*.03*exp(-P.y*.7);'),[0,17,-13]));
    /* deszcz */
    g.add(inst(plane(.007,.55),mat('c=vec3(.75,.65,.85)*(1.-abs(v.x-.5)*2.)*v.y*.16+AMB*.10*exp(-length(P.xy-vec2(300.,1.6))*.8);',{add:true,vm:'float a=fract(h1(I)-uT*(1.5+h1(I+2.)*.7));p.y+=a*7.;p.x+=a*.35;'}),260,(q,i)=>q.position.set(((i*61)%127)/127*9-4.5,0,-2.5+((i*17)%53)/53*7.6)));
    floor(g,plane(44,30),mat(`vec2 q=P.xz;vec2 n=vec2(0.);for(int i=0;i<3;i++){float s=1.6+float(i)*.9;vec2 id=floor(q*s),f=fract(q*s)-.5;float t=fract(uT*.9+h2(id+float(i)*7.));vec2 r=f-(vec2(h2(id+3.),h2(id+5.))-.5)*.5;float l=length(r),w=l-t*.42;n+=normalize(r+.001)*sin(w*60.)*exp(-w*w*900.)*(1.-t);}
      float d=length(P-cp),pu=smoothstep(.34,.6,fbm(q*.7+3.));vec2 o=(vec2(ns(q*9.),ns(q*9.+5.))-.5)*.02+n*.02*pu;c=mix(mirror(o*2.5,3.2)*.42,mirror(o,1.1)*.85,pu);c+=AMB*.012*fbm(q*14.);float ln=smoothstep(.06,.05,abs(q.y-2.6))*step(.45,fract((q.x+uT*0.)*.35));c+=vec3(.05,.04,.035)*ln*(1.-pu*.6);`,{fd:FLOOR}),[0,0,0]);
    let cx=-9,was=false; tk.ulica=(t,dt)=>{ if(!was){ cx=-8.5; was=true; } cx+=(-.1-cx)*Math.min(1,dt*1.15); car.position.x=cx; const sp=(-.1-cx)*1.15; wh.forEach(w=>{w.rotation.y-=sp*dt/.34;}); car.rotation.z=-clamp(sp*.004,0,.02); };
    tk.ulica.off=()=>{was=false;};
  }

  /* ===== 7. ślub: zasłona ze światełek ===== */
  { const X=360,g=zone('swiatelka',X); const n=46,m=24;
    g.add(inst(plane(.16,.16),mat('float d=length(v-.5)*2.;float tw=.45+.55*pow(.5+.5*sin(uT*(.7+h1(I)*1.6)+I*4.),2.);c=mix(WARM,vec3(1.,.93,.85),h1(I+1.)*.6)*(exp(-d*d*42.)*5.+exp(-d*d*7.)*.32)*tw*smoothstep(1.,.8,d);',{add:true,vm:'p.x+=sin(uT*.5+I*.13)*.015;'}),n*m*2,(q,i)=>{const l=i>=n*m?1:0,k=i%(n*m),s=k%n,j=(k/n)|0;q.position.set((s/(n-1)-.5)*(l?9:13)+Math.sin(s*7.3+l)*.11+Math.sin(j*3.1+s)*.025,5.6-j*.235-((s*13)%17)*.031-Math.sin(j*5.7+s*2.3)*.06,l?-1.4:-4.2);}));
    /* tkanina */
    g.add(M(plane(22,12,1,1),mat('float f=.5+.5*sin(P.x*7.+sin(P.y*.8+uT*.3)*.5);c=vec3(.75,.62,.6)*(.012+.05*f*f)*(1.+.6*exp(-P.y*.4))*smoothstep(9.,3.,P.y);'),[0,5.8,-4.8]));
    /* płatki */
    g.add(inst(new T.CircleGeometry(.03,10),mat('float d=abs(dot(normalize(N),V));c=vec3(.95,.72,.76)*(.10+.4*d);',{vm:'float a=fract(h1(I)-uT*.045*(1.+h1(I+2.)));float th=uT*(1.+h1(I+4.)*1.5)+I;mat2 r1=mat2(cos(th),-sin(th),sin(th),cos(th));p.yz=r1*p.yz;n.yz=r1*n.yz;p.xz=r1*p.xz;n.xz=r1*n.xz;p.y+=a*5.;p.x+=sin(uT*.6+I)*.25;'}),70,(q,i)=>{q.position.set(((i*41)%71)/71*6-3,0,-3+((i*23)%67)/67*7);q.scale.set(1,1.5,1);}));
    floor(g,plane(24,20),mat('c=wetf(P,length(P-cp))*1.1;',{fd:wet('1.4')}),[0,0,2]); tk.swiatelka=()=>{};
  }

  /* ===== konfetti przed kamerą ===== */
  const cf=inst(plane(.022,.034),mat(`float d=abs(dot(normalize(N),V));c=hue(h1(I)*4.)*(.25+.5*d)+vec3(1.)*pow(d,14.)*2.2;if(uT-uConf>7.)discard;`,{vm:`float a=uT-uConf,s=I<200.?-1.:1.;vec3 v0=vec3(-s*(.55+h1(I)*1.1),1.9+h1(I+1.)*2.4,-.5-h1(I+2.)*1.6);float k=1.6;vec3 q=vec3(s*.55,-1.05,-1.7)+v0*(1.-exp(-k*a))/k-vec3(0.,.62,0.)*max(0.,a-(1.-exp(-k*a))/k);q.x+=sin(a*2.+I)*.08;float th=a*(4.+h1(I+5.)*7.)+I;mat2 r1=mat2(cos(th),-sin(th),sin(th),cos(th));p.xy=r1*p.xy;p.yz=r1*p.yz;n.yz=r1*n.yz;p.xz=r1*p.xz;n.xz=r1*n.xz;p=p*step(a,7.)*step(0.,a)+q;`}),400,()=>{}); scene.add(cf);

  let cur=''; const world=Object.values(Z);
  return {at,ready:Promise.all(waits),
    show(z){ cur=z; for(const k in Z) Z[k].visible=k===z; for(const k in tk) if(k!==z&&tk[k].off) tk[k].off(); },
    mirror(on){ world.forEach(g=>g.scale.y=on?-1:1); floors.forEach(f=>f.visible=!on); cf.visible=!on&&U.uT.value-U.uConf.value<7; },
    tick(t,dt,s,cam){ tk[cur]&&tk[cur](t,dt,s); cf.position.copy(cam.position); cf.quaternion.copy(cam.quaternion); }};
}
