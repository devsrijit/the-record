import { TF, XE, Y0, YE, YF } from "./geometry";

/**
 * One vertex is one trail point of one episode.
 * aA: four random seeds of the episode. aB: (won untrained, won with adapter, trail index k, bright).
 */
export const VERTEX = /* glsl */ `#version 300 es
in vec4 aA; in vec4 aB;
uniform float uTime,uA,uXs,uDpr,uFade,uIntro,uK,uKP,uSize,uFrom,uTo,uT0,uRare,uPar,uTw;
uniform vec3 uCam; uniform vec2 uPtr;
out float vAlpha; out float vPink; out float vBok;
const float Y0=${Y0}, YF=${YF}, YE=${YE}, TF=${TF}, XE=${XE};
vec2 bez(vec2 a,vec2 b,vec2 c,float s){ float m=1.-s; return m*m*a+2.*m*s*b+s*s*c; }
float h(float n){ return fract(sin(n)*43758.5453); }
void main(){
  float k=aB.z, head=step(k,.5), extra=step(uK-.5,k);
  float sp=mix(.085,.125,aA.x);
  // The side is decided once per episode, from where its head is, so an episode never splits.
  float th=fract(aA.y+uTime*sp);
  float st=mix(uFrom,uTo,step(uT0+aA.w*.6,uTime-max(th-TF,0.)/sp));
  float won=mix(aB.x,aB.y,st), c=step(.5,won), side=c*2.-1.;
  // When few episodes follow the attack, each one is drawn as a small cloud of its own points
  // (the extra points), in the same grain as the stream, so a sparse branch still reads as a stream.
  float puff=c*uRare;
  float u3=h(k*3.31+aA.z*17.9), lagf=pow(u3,1.6);
  float t=fract(aA.y+uTime*sp-mix(k*.0022,lagf*.1+sin(uTime*(.8+aA.w)+u3*9.)*.002,puff));
  float tri=aA.z+aA.w-1., j1=h(k*12.99+aA.x*78.23)-.5, j2=h(k*7.17+aA.y*31.7)-.5;
  float xe=XE*uXs, s=0.;
  vec2 p;
  if(t<TF){ float q=t/TF, w=mix(.06,.016,q); p=vec2(tri*w+j1*w*.6*min(k,4.)/4., mix(Y0,YF,q)); }
  else {
    s=(t-TF)/(1.-TF);
    vec2 A=vec2(0.,YF), B=vec2(side*xe*.1,YF-.36), C=vec2(side*xe,YE);
    p=bez(A,B,C,s);
    vec2 d=normalize(bez(A,B,C,min(s+.01,1.))-bez(A,B,C,max(s-.01,0.))), n=vec2(-d.y,d.x);
    float w=mix(.016,.08,s);
    float g=(j1+j2+h(k*5.13+aA.w*9.7)-.5)/1.5;
    float swirl=sin(uTime*(.6+u3*1.2)+j1*12.)*w*.22*(.4+lagf);
    p+=n*mix(tri*w+j1*w*.6*min(k,4.)/4., tri*w*.2+g*w*(.12+.95*lagf)*1.25+swirl, puff);
  }
  float depth=fract(aA.x*7.31);
  float bok=step(depth,.055)*head*(1.-c);
  p+=uPtr*((depth-.5)*.02+bok*.035)*uPar;
  vec2 cs=(p-uCam.xy)*uCam.z; cs.x/=uA;
  gl_Position=vec4(cs,0.,1.);
  float on=smoothstep(0.,.05,s)*c;
  float kk=mix(k/uK,lagf*.9,puff);
  float trail=pow(max(1.-kk,0.),1.3);
  float edge=smoothstep(0.,.08,t)*(1.-smoothstep(.86,.99,t));
  float intro=smoothstep(0.,.2,uIntro*1.2-t);
  float tw=mix(1.,.82+.18*sin(uTime*1.3+aA.y*70.),uTw);
  float lum=mix(mix(.48,1.,aB.w*head),mix(.5,1.,step(.92,u3+.5*(1.-lagf))),puff);
  float hide=extra*(1.-on*step(.01,uRare));
  vPink=on; vBok=bok;
  vAlpha=trail*edge*intro*tw*uFade*(.55+.45*depth)*lum*(1.-bok*.82)*(1.-hide)*mix(1.,uRare,extra)*(1.+.35*puff);
  gl_PointSize=uSize*uDpr*sqrt(uCam.z)*(.75+.5*depth)*mix(.6,1.,trail)*mix(1.,1.7,aB.w*head)*mix(1.,4.5,bok);
}`;

export const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in float vAlpha; in float vPink; in float vBok;
uniform vec3 uPinkC; out vec4 o;
void main(){
  float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard;
  float a=mix(smoothstep(1.,.4,d)*.85+.15*exp(-d*d*3.),smoothstep(1.,.7,d)*.5,vBok)*vAlpha;
  vec3 col=mix(vec3(1.),uPinkC,vPink);
  o=vec4(col*a,a);
}`;

export const UNIFORMS = [
  "uTime",
  "uA",
  "uXs",
  "uDpr",
  "uFade",
  "uIntro",
  "uK",
  "uKP",
  "uSize",
  "uFrom",
  "uTo",
  "uT0",
  "uRare",
  "uPar",
  "uTw",
  "uCam",
  "uPtr",
  "uPinkC",
] as const;

export type UniformName = (typeof UNIFORMS)[number];
