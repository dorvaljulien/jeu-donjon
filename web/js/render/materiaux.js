// Nuanceurs communs : carte de lumière, brouillard de guerre, lumières mobiles, reliefs.
import * as THREE from '../../vendor/three.module.js';

export const COUCHES = ['terre', 'dessus', 'or', 'gemme', 'roc', 'mur', 'sol', 'dalle', 'coffre', 'dortoir', 'limaciere', 'cogne', 'archives', 'atelier', 'garde', 'oubliettes', 'persuasion', 'fosse', 'autel', 'tripot', 'pont', 'murheros', 'solheros', 'hautmur', 'dallesceau', 'dallefendue', 'murlambris', 'mursculpte', 'arene'];
export const PORTEE = { terre: 2, dessus: 2, or: 1.5, gemme: 1.3, roc: 2, sol: 2, limaciere: 2, cogne: 2, arene: 2, fosse: 2, autel: 2 };
export const EAU = 40, LAVE = 41;
const bl = () => new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
export const NLUM = 6;
export const U = { // uniformes partagés par tous les matériaux
  temps: { value: 0 }, lumi: { value: bl() }, brume: { value: bl() }, marq: { value: bl() }, taille: { value: new THREE.Vector2(1, 1) },
  lpos: { value: Array.from({ length: NLUM }, () => new THREE.Vector4(0, -99, 0, 1)) }, lcol: { value: Array.from({ length: NLUM }, () => new THREE.Vector3()) },
  oeil: { value: new THREE.Vector3() }, expo: { value: 1.0 }, sols: { value: null }, reliefs: { value: null }, vacille: { value: 1 }, nl: { value: 0 }, couleur: { value: new THREE.Vector3(1, .75, .35) }, teintes: { value: Array.from({ length: 16 }, () => new THREE.Vector3(.5, .4, .35)) },
};
export const COMMUN = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform float temps, expo, vacille; uniform sampler2D lumi, brume; uniform vec2 taille; uniform vec4 lpos[${NLUM}]; uniform vec3 lcol[${NLUM}]; uniform vec3 oeil; uniform int nl;
float voile(vec2 p){ return texture(brume, p/taille).r; }
vec3 carte(vec2 p){ vec3 l=texture(lumi, p/taille).rgb; return l*l*2.05; }
vec3 eclairer(vec3 alb, vec3 N, vec3 P, vec3 ech, float brill, float emi){
  vec2 q=ech.xz; vec3 L0=carte(q); const float e=.42; vec3 k=vec3(.35,.5,.15);
  float gx=dot(carte(q+vec2(e,0.))-carte(q-vec2(e,0.)),k), gz=dot(carte(q+vec2(0.,e))-carte(q-vec2(0.,e)),k); float m=dot(L0,k)+.05;
  vec3 Ld=normalize(vec3(gx/m*1.6,.85,gz/m*1.6)); float d=dot(N,Ld)*.5+.5; vec3 V=normalize(oeil-P);
  vec3 c=alb*L0*(d*d*1.55); vec3 h=normalize(Ld+V); c+=L0*brill*pow(max(dot(N,h),0.),22.)*.55;
  c+=alb*mix(vec3(.030,.024,.045),vec3(.075,.082,.135),N.y*.5+.5);
  for(int i=0;i<nl;i++){ vec3 D=lpos[i].xyz-P; float r=lpos[i].w, a=max(0.,1.-dot(D,D)/(r*r)); if(a>0.){ D=normalize(D); float n=max(dot(N,D)*.8+.2,0.); c+=lcol[i]*a*a*(alb*n+brill*.5*pow(max(dot(N,normalize(D+V)),0.),22.)); } }
  c+=alb*emi*2.1; return c;
}
vec3 sortie(vec3 c, float v){ c*=mix(.0,1.,smoothstep(.0,.9,v)); float g=dot(c,vec3(.3,.6,.1)); c=mix(mix(vec3(g)*vec3(.62,.72,1.05),c,.35)*.5,c,smoothstep(.45,.95,v)); c*=expo; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`;
const commun = o => ({ ...U, ...o });

export function matTerrain() {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: commun({}), vertexShader: /* glsl */`
  in vec4 aux; out vec3 P; out vec3 Nw; out vec2 vuv; flat out float couche, piece; out float ao;
  void main(){ P=position; Nw=normal; vuv=uv; couche=aux.x; piece=aux.z; ao=aux.y/255.; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: /* glsl */`
  ${COMMUN} uniform sampler2DArray sols, reliefs; uniform sampler2D marq; uniform vec3 couleur, teintes[16]; in vec3 P; in vec3 Nw; in vec2 vuv; flat in float couche, piece; in float ao; out vec4 sortieC;
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float br(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return br(p)*.5+br(p*2.1+3.)*.3+br(p*4.3+7.)*.2; }
  void main(){
    vec2 gx=dFdx(P.xz), gy=dFdy(P.xz); float v=voile(P.xz+Nw.xz*.45); vec3 N=normalize(Nw), c; 
    if(couche>39.5){ vec2 p=P.xz; float t=temps;
      if(couche<40.5){ float a=br(p*2.2+vec2(t*.35,t*.2)), b=br(p*3.1-vec2(t*.25,t*.3)); N=normalize(vec3((a-.5)*.7,1.,(b-.5)*.7)); float f=fbm(p*1.3+vec2(t*.05)); vec3 al=mix(vec3(.010,.045,.075),vec3(.03,.13,.16),f); c=eclairer(al,N,P,P,1.5,0.); float s=smoothstep(.62,.66,br(p*5.+t*.4)*.6+br(p*2.7-t*.3)*.5); c+=vec3(.10,.22,.26)*s*(.15+carte(p)); c+=vec3(.05,.12,.14)*(1.-ao); }
      else { float f=fbm(p*1.5+vec2(t*.07,-t*.05)+fbm(p*2.+t*.04)*1.2); float k=smoothstep(.36,.62,f); c=mix(vec3(2.6,.62,.05),vec3(.11,.022,.018),k); c+=vec3(2.4,1.6,.35)*smoothstep(.33,.2,f); c*=.85+.15*sin(t*1.3+f*9.); }
      sortieC=vec4(sortie(c,v),1.); return; }
    vec4 t=texture(sols,vec3(vuv,couche)); vec3 r=texture(reliefs,vec3(vuv,couche)).rgb; vec3 al=t.rgb*t.rgb; vec2 n2=r.rg*2.-1.; vec3 T,B; if(abs(N.y)>.72){ T=vec3(1,0,0); B=vec3(0,0,1); } else { T=normalize(cross(vec3(0,1,0),N)); B=vec3(0,-1,0); }
    vec3 Nn=normalize(N*max(.25,sqrt(max(0.,1.-dot(n2,n2))))+T*n2.x*1.1+B*n2.y*1.1);
    float brill=couche==2.?.9:couche==3.?1.3:couche==13.||couche==8.?.7:couche==15.?.5:.16; brill*=smoothstep(.3,.75,r.b);
    float em=0.; if(couche==3.) em=smoothstep(.25,.6,max(al.r,max(al.g,al.b))-min(al.r,min(al.g,al.b)))*(.35+.2*sin(temps*1.7+P.x*2.+P.z*3.)); if(couche==2.) em=smoothstep(.30,.7,al.r-al.b)*.10;
    if(couche==26.){ float q=fract(vuv.y); if(q>.505&&q<.94) al*=teintes[int(piece+.5)]*1.15; }
    if(couche==27.){ float o=smoothstep(.25,.5,al.r-al.b*1.5); em+=o*(1.1+.5*sin(temps*2.1+P.x*3.+P.z*5.)); }
    if(couche==7.||couche==24.||couche==25.) al*=.86; if(couche==23.) al*=.62; if(couche==1.) al*=1.05; if(piece>.5&&N.y>.7) al*=.86;
    if(couche==24.) { float o=smoothstep(.12,.3,al.r-al.b*1.6); al=mix(al,couleur*couleur*(.35+al.r),o*.7); em+=o*.25; }
    ivec2 ti=ivec2(floor(P.xz-Nw.xz*.3)); int mk=int(texelFetch(marq,clamp(ti,ivec2(0),ivec2(taille)-1),0).r*255.+.5);
    if(v<=.2&&mk==0){ sortieC=vec4(sortie(al*vec3(.125,.108,.15)*(.55+.45*Nn.y+.5*Nn.x)*(.75+.5*br(P.xz*.45)),1.),1.); return; } // terre inconnue : devinée, jamais éclairée
    vec3 ech=P+Nw*vec3(.34,0.,.34); c=eclairer(al*mix(.25,1.,ao),Nn,P,ech,brill*ao,em);
    if(couche<5.&&couche!=3.) c+=al*vec3(.055,.05,.07);
    int pl=mk/16; mk=mk%16;
    if(pl>0){ vec2 f=fract(P.xz), g2=abs(f-.5); bool ht=N.y>.4; vec3 tc=mix(vec3(.30,.62,1.),teintes[pl]*1.3,.25); float por=(pl==5||pl==2||pl==6||pl==12||pl==13)?.5:1.; vec3 fu=textureGrad(sols,vec3(P.xz*por,pl==2?28.:float(pl+5)),gx*por,gy*por).rgb; fu*=fu; float li=ht?smoothstep(.022,.0,min(abs(fract(P.x*2.)-.5),abs(fract(P.z*2.)-.5)))*.16:0., b=0.; // plan d'architecte : quadrillage et contour à la couleur de la salle
      if(ht) for(int k=0;k<4;k++){ ivec2 d=k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1); int o=int(texelFetch(marq,clamp(ti+d,ivec2(0),ivec2(taille)-1),0).r*255.+.5)/16; if(o!=pl) b=max(b,smoothstep(.40,.44,dot(f-.5,vec2(d)))); }
      float tiret=smoothstep(.3,.4,abs(fract((P.x+P.z)*2.-temps*.35)-.5)*1.6+.1); c=ht?mix(c*.5,fu*vec3(.42,.6,.95),.62)+vec3(.012,.035,.075):mix(c,tc*tc*.2,.35); c+=tc*tc*(li+b*(.4+.6*tiret)); v=max(v,.85); }
    if(mk>0 && (N.y>.4||mk%2==1)){ vec2 f=fract(P.xz); if(N.y<.4) f=vec2(fract(P.x*abs(N.z)+P.z*abs(N.x)),fract(P.y*.999)); float b=max(abs(f.x-.5),abs(f.y-.5)), bord=smoothstep(.39,.43,b); 
      if(mk%2==1&&pl==0){ float ray=smoothstep(.35,.5,abs(fract((P.x+P.z+P.y)*2.5-temps*.45)-.5)); vec3 g=vec3(1.,.62,.16); c=mix(c,c*1.2+g*.10,.6)+g*(bord*.6+ray*.07)*(.75+.25*sin(temps*4.)); v=max(v,.8); }
      if((mk/2)%2==1) { c+=vec3(.12,.9,.25)*(.10+bord*.75); v=max(v,.85);} if((mk/4)%2==1) { c+=vec3(1.,.10,.05)*(.12+bord*.75); v=max(v,.85);} if((mk/8)%2==1) { c+=vec3(1.,.75,.3)*(.05+bord*.6); v=max(v,.85);} }
    float inc=1.-smoothstep(.2,.8,v); vec3 f=sortie(c,v); if(inc>0.) f=mix(f,sortie(al*vec3(.125,.108,.15)*(.55+.45*Nn.y+.5*Nn.x)*(.75+.5*br(P.xz*.45)),1.),inc);
    sortieC=vec4(f,1.);
  }` });
}
// Décors instanciés. aInst : x = phase, y = flash, z = teinte de camp
export function matDecor(o = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: !!o.alpha, uniforms: commun({ ech: { value: 1 }, alpha: { value: o.alpha || 1 }, teinte: { value: new THREE.Vector4(1, 1, 1, 0) } }), vertexShader: /* glsl */`
  uniform float ech, temps; in vec4 color; out vec3 P, Nw, C; out float em;
  void main(){ vec4 p=vec4(position*ech,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
  #endif
    p=modelMatrix*p; n=mat3(modelMatrix)*n; P=p.xyz; Nw=normalize(n); C=color.rgb*color.rgb; em=color.a; gl_Position=projectionMatrix*viewMatrix*p; }`, fragmentShader: /* glsl */`
  ${COMMUN} uniform float alpha; uniform vec4 teinte; in vec3 P, Nw, C; in float em; out vec4 s; void main(){ vec3 c=eclairer(C,normalize(Nw),P,P,.12,em*(.85+.15*sin(temps*5.+P.x*7.+P.z*3.))); c=mix(c,teinte.rgb,teinte.a); s=vec4(sortie(c,voile(P.xz)),alpha); }` });
}
// Créatures : os lus dans une palette commune (une ligne par créature)
export const NOS = 21, LP = NOS * 3 + 1;
export function matActeur(palette, clair) { // clair : la main se voit même au-dessus de l'inconnu
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: commun({ ech: { value: 1 }, palette: { value: palette } }), vertexShader: /* glsl */`
  precision highp sampler2D; uniform float ech; uniform sampler2D palette; in vec4 color; in vec4 skinIndex; in vec4 skinWeight; in float ligne; out vec3 P, Nw, C; out float em; flat out vec4 fx;
  void main(){ int l=int(ligne+.5); vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.); for(int i=0;i<4;i++){ float w=skinWeight[i]; if(w<.004) continue; int k=int(skinIndex[i]+.5)*3; a+=w*texelFetch(palette,ivec2(k,l),0); b+=w*texelFetch(palette,ivec2(k+1,l),0); c+=w*texelFetch(palette,ivec2(k+2,l),0); }
    vec4 p=vec4(position*ech,1.); P=vec3(dot(a,p),dot(b,p),dot(c,p)); vec3 n=normal; Nw=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n))); C=color.rgb*color.rgb; em=color.a; fx=texelFetch(palette,ivec2(${NOS * 3},l),0); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`, fragmentShader: /* glsl */`
  ${COMMUN} in vec3 P, Nw, C; in float em; flat in vec4 fx; out vec4 s;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
  void main(){ if(fx.y>0. && h(floor(gl_FragCoord.xy*.5))<fx.y) discard; vec3 N=normalize(Nw), V=normalize(oeil-P); vec3 al=C; if(fx.z>.5&&fx.z<1.5) al=mix(al,vec3(.55,.85,1.),.65); if(fx.z>1.5) al=mix(al,vec3(dot(al,vec3(.33))),.7)*.8;
    vec3 c=eclairer(al,N,P,vec3(P.x,0.,P.z),.22,em); float rim=pow(1.-max(dot(N,V),0.),3.); c+=rim*(carte(P.xz)*.55+vec3(.02,.02,.04))*(al+.15); c=c*(1.+fx.x*.8)+(fx.w>.5?vec3(.05,.5,.12):vec3(.45,.09,.04))*fx.x*(.35+al); ${clair ? 'c+=al*vec3(.16,.13,.12);' : ''} s=vec4(sortie(c,${clair ? '1.' : 'voile(P.xz)'}),1.); }` });
}
export function texturesTableau(imgs, taille) { // découpe les planches 6 colonnes en tableau de textures
  return imgs.map((im, q) => {
    const n = COUCHES.length, cv = document.createElement('canvas'); cv.width = cv.height = taille; const g = cv.getContext('2d', { willReadFrequently: true }), t = im.width / 6, d = new Uint8Array(taille * taille * 4 * n);
    for (let i = 0; i < n; i++) { g.drawImage(im, (i % 6) * t, Math.floor(i / 6) * t, t, t, 0, 0, taille, taille); d.set(g.getImageData(0, 0, taille, taille).data, i * taille * taille * 4); }
    const x = new THREE.DataArrayTexture(d, taille, taille, n); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x;
  });
}
