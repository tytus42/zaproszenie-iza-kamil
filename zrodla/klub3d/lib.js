import * as T from 'three';
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
export const U={uT:{value:0},uBeat:{value:0},uBar:{value:0},uKick:{value:0},uBall:{value:0},uOpen:{value:0},uRes:{value:new T.Vector2(1,1)},uRefl:{value:null},uConf:{value:-99},uDrops:{value:[0,1,2,3].map(()=>new T.Vector3(0,0,-99))}};
export const C={pink:[1,.07,.36],blue:[.07,.22,1],cyan:[.03,.72,1],vio:[.46,.1,1],amb:[1,.42,.05],red:[1,.03,.05],warm:[1,.72,.42]};
export const v3=a=>`vec3(${a.map(x=>x.toFixed(3)).join(',')})`;
export const COMMON=`uniform float uT,uBeat,uBar,uKick,uBall,uOpen,uConf;uniform vec2 uRes;uniform vec3 uDrops[4];
#define PI 3.14159265
const vec3 PINK=${v3(C.pink)},BLUE=${v3(C.blue)},CYAN=${v3(C.cyan)},VIO=${v3(C.vio)},AMB=${v3(C.amb)},WARM=${v3(C.warm)};
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}
vec3 hue(float t){t=fract(t)*4.;vec3 a=t<1.?PINK:t<2.?VIO:t<3.?BLUE:CYAN,b=t<1.?VIO:t<2.?BLUE:t<3.?CYAN:PINK;return mix(a,b,smoothstep(.2,.8,fract(t)));}
`;
const VS=`varying vec3 P,N;varying vec2 v;flat varying float I;varying vec3 Lp;
varying vec3 IC;
VDECL
void main(){v=uv;vec3 p=position,n=normal;I=0.;IC=vec3(1.);
#ifdef USE_INSTANCING
I=float(gl_InstanceID);
#endif
#ifdef USE_INSTANCING_COLOR
IC=instanceColor;
#endif
VMAIN
Lp=p;vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
#endif
w=modelMatrix*w;P=w.xyz;P.y=abs(P.y);N=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
/* każdy materiał: main() liczy vec3 c (światło liniowe) i float a */
export function mat(body,o={}){
  const u={...U,...(o.u||{})}; const decl=Object.entries(o.u||{}).map(([k,x])=>{const q=x.value;const ty=typeof q==='number'?'float':q instanceof T.Vector2?'vec2':q instanceof T.Vector3||q instanceof T.Color?'vec3':q instanceof T.Vector4?'vec4':'sampler2D';return `uniform ${ty} ${k};`;}).join('');
  return new T.ShaderMaterial({uniforms:u,vertexShader:COMMON+decl+VS.replace('VDECL',o.vd||'').replace('VMAIN',o.vm||''),
    fragmentShader:`varying vec3 P,N;varying vec2 v;flat varying float I;varying vec3 Lp;
varying vec3 IC;
`+COMMON+decl+(o.vd||'')+(o.fd||'')+`void main(){vec3 cp=cameraPosition;vec3 V=normalize(cp-P);vec3 c=vec3(0.);float alp=1.;${body}
gl_FragColor=vec4(max(c,0.),alp);}`,
    side:o.side??T.DoubleSide,transparent:!!o.add||!!o.alpha,blending:o.add?T.AdditiveBlending:T.NormalBlending,depthWrite:!(o.add||o.alpha),depthTest:o.depth!==false});
}
export const FLOOR=`uniform sampler2D uRefl;
vec3 mirror(vec2 off,float lod){vec2 s=gl_FragCoord.xy/uRes+off;return textureLod(uRefl,clamp(s,.002,.998),lod).rgb;}`;
