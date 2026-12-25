# Textures du donjon, entièrement calculées : relief -> normales + creux + couleur. Sorties : web/assets/sols.webp, reliefs.webp
import numpy as np
from PIL import Image
N=384; rng=np.random.default_rng(5); Y,X=np.mgrid[0:N,0:N]/N
fx=np.fft.fftfreq(N)*N; FX,FY=np.meshgrid(fx,fx); FR=np.hypot(FX,FY)
def bruit(f0,beta=1.6,seed=0):
    r=np.random.default_rng(seed).normal(size=(N,N)); S=np.fft.fft2(r)*np.where(FR<f0*.6,0,1/np.maximum(FR,f0)**beta); a=np.fft.ifft2(S).real; return (a-a.mean())/a.std()
def flou(a,s): return np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(np.pi*s*FR/N)**2)).real
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def voronoi(n,seed,jit=.9,grille=None,asp=1):
    r=np.random.default_rng(seed); gx=grille or n; gy=max(1,int(round(gx*asp))); P=[((i+.5+(r.random()-.5)*jit+(j%2)*.5*(1-jit))/gx,(j+.5+(r.random()-.5)*jit)/gy) for j in range(gy) for i in range(gx)]
    d1=np.full((N,N),9.); d2=d1.copy(); id=np.zeros((N,N),int)
    for k,(px,py) in enumerate(P):
        dx=np.abs(X-px%1); dx=np.minimum(dx,1-dx); dy=np.abs(Y-py%1); dy=np.minimum(dy,1-dy); d=np.hypot(dx*gx,dy*gy); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); id=np.where(m,k,id); d1=np.where(m,d,d1)
    return d1,d2,id,r.random(len(P)+1)
def briques(nx,ny,seed,j=.045,dec=.5,rb=.12):
    # pierres taillées : arêtes nettes à peine ondulées, coins ébréchés, joint étroit, biseau
    r=np.random.default_rng(seed); y=Y*ny; l=np.floor(y).astype(int); x=X*nx+(l%2)*dec; c=np.floor(x).astype(int)%nx; u=x-np.floor(x); v=y-l; w=flou(rng.normal(size=(N,N)),11); w=w/w.std()*.011+np.minimum(0,bruit(9,1.4,seed+500)+1.5)*.03
    ex=np.minimum(u,1-u)/nx*max(nx,ny)+w; ey=np.minimum(v,1-v)/ny*max(nx,ny)+w; e=np.minimum(ex,ey); e=np.where((ex<rb)&(ey<rb),rb-np.hypot(np.maximum(rb-ex,0),np.maximum(rb-ey,0)),e); k=j*.62; return ss(k,k+.045,e)*(.80+.20*ss(k+.03,k+.13,e)), r.random(nx*ny)[(l%ny)*nx+c]
def fissure(seed,n=3): # lézardes : lignes de niveau d'un bruit, là où un second bruit le permet
    a=np.abs(flou(bruit(2.2,2.4,seed),1.2)+.10*flou(bruit(12,1.6,seed+7),1)); return ss(.05,.015,a)*ss(-.2,.25,bruit(2,2.4,seed+1))
def C(h): return np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
L=[]
def couche(nom,h,rgb,force=1.0,creux=1.0):
    h=h.astype(float); gx=(np.roll(h,-1,1)-np.roll(h,1,1))*N/2; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*N/2; k=.055*force; n=np.dstack([-gx*k,-gy*k,np.ones((N,N))]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    cav=np.clip((h-flou(h,6))*1.3*creux+(h-flou(h,18))*.7*creux,-.55,.4); c=np.clip(rgb*(1+cav)[...,None],0,1); L.append((nom,c,np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,np.clip(h*.5+.25,0,1)])))
b1=bruit(2,1.7,1); b2=bruit(5,1.5,2); b3=bruit(16,1.2,3); b4=bruit(40,.8,4); gr=np.random.default_rng(9).normal(size=(N,N))
def terre(seed,c1,c2,c3,ng=7,am=1):
    d1,d2,i,r=voronoi(ng,seed,1.0); ga=ss(.02,.30,d2-d1)*(r[i]>.45)*ss(.75,.35,d1); h=.45+.13*bruit(3,1.7,seed+1)+.07*bruit(14,1.3,seed+2)+ga*.34*am+.02*gr
    c=mix(C(c1)*np.ones((N,N,3)),C(c2),np.clip(.5+.32*bruit(2,1.8,seed+3),0,1)); c=mix(c,C(c3)*(.75+.5*r[i])[...,None],ga*.85); return h,c*(1+.09*bruit(25,1,seed+4))[...,None]
h,c=terre(11,'#6b4a34','#7d583c','#8a7a70'); couche('terre',h,c,1.1)
h,c=terre(23,'#4a3529','#5a4030','#6a5c56',9); couche('dessus',h,c,1.0)
# or
h,c=terre(37,'#5c4030','#6b4a34','#7a6a60',6); d1,d2,i,r=voronoi(9,41,1.0); v=ss(.35,.9,bruit(3,1.8,42)+.35)*ss(.62,.2,d1)*(r[i]>.25); h=h+v*.45; c=mix(c,C('#f0b02a')*(.72+.5*r[i])[...,None],v); c=mix(c,C('#fff0a0'),v*ss(1.2,2.2,b3)*.8); couche('or',h,c,1.3)
# gemme
h,c=terre(51,'#4a3a4e','#5a4660','#6a5a78',6); d1,d2,i,r=voronoi(6,53,1.0); v=ss(.02,.12,d2-d1)*(r[i]>.35); fac=np.where(r[i]>.75,1,0); pal=np.array([C('#d64ad8'),C('#7a4aff'),C('#4ab8ff'),C('#ff6ab8')])[(r[i]*97).astype(int)%4]; h=h*.6+v*(.3+.5*(X*np.cos(r[i]*40)*6+Y*np.sin(r[i]*40)*6)%.4); c=c*(1-v[...,None])+pal*v[...,None]*(.8+.5*(((X+Y)*9+r[i]*7)%1))[...,None]; couche('gemme',h,c,1.0)
# roc
d1,d2,i,r=voronoi(5,61,1.0); h=.4+.3*ss(0,.25,d2-d1)*(.5+r[i])+.1*bruit(6,1.5,62)+.03*b3; c=C('#4a4756')*(.8+.35*r[i])[...,None]*(1+.1*b2)[...,None]; couche('roc',h,c,1.3)
# mur renforcé : appareil de pierre, bandeau haut et bas
b,r=briques(3,5,71); h=.25+.5*b+.05*b2*b+.03*b3; c=mix(C('#241d28')*np.ones((N,N,3)),mix(C('#7f716f')*np.ones((N,N,3)),C('#8d745f'),ss(.55,.95,r))*(.66+.5*r)[...,None],b)*(1+.06*b3)[...,None]; ban=ss(.105,.09,Y)+ss(.9,.915,Y); h=np.where(ban>.5,.78+.02*b3,h)*1.; ri=np.zeros((N,N)); 
for k in range(6): ri=np.maximum(ri,ss(.022,.014,np.hypot(np.minimum(np.abs(X-(k+.5)/6),1),Y-.05)))
c=mix(c,C('#5a4a52'),np.clip(ban,0,1)); h=h+ri*.3; c=mix(c,C('#d6a24a'),ri); couche('mur',h,c,1.1); HM,CM,BM,RM=h,c,b,r
# sol de terre
h,c=terre(83,'#5a4434','#69503c','#7a6c62',10,.6); couche('sol',h,c,.8)
# sol revendiqué : quatre dalles autour d'un médaillon
def dallage(seed):
    b,r=briques(2,2,seed,.026,0,.07); return .3+.42*b+.035*b2*b+.02*b3, mix(C('#1f1a24')*np.ones((N,N,3)),mix(C('#6f626c')*np.ones((N,N,3)),C('#75645c'),ss(.4,.9,r))*(.78+.34*r)[...,None],b)*(1+.06*b2+.03*b3)[...,None]
R=np.hypot(X-.5,Y-.5); A=np.arctan2(Y-.5,X-.5); h,c=dallage(91); couche('dalle',h,c,1.0)
def fin(c,k=.06): return c*(1+k*b3)[...,None]*(1+.05*b1)[...,None]
# coffre : losanges cloutés d'or
u=(X+Y)*2%1; v=(X-Y)*2%1; e=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); b=ss(.03,.1,e); h=.3+.4*b+.03*b3; c=mix(C('#c08a2a')*np.ones((N,N,3)),C('#7a5a32'),b); cl=ss(.1,.07,np.hypot(u-.5,v-.5)); h+=cl*.25; c=mix(c,C('#f2c446'),cl); couche('coffre',h,fin(c),1)
# dortoir : planches + paille
p=(X*5)%1; pid=np.floor(X*5).astype(int); rr=np.random.default_rng(3).random(5)[pid]; e=np.minimum(p,1-p); fibre=flou(np.random.default_rng(4).normal(size=(N,N)),1); fibre=np.fft.ifft2(np.fft.fft2(np.random.default_rng(4).normal(size=(N,N)))*np.exp(-(FY/3)**2)*np.exp(-(FX/60)**2)).real; fibre/=fibre.std(); h=.3+.35*ss(.02,.09,e)+.05*fibre; c=C('#7a5236')*(.75+.45*rr)[...,None]*(1+.13*fibre)[...,None]; c=mix(c,C('#2a1a12'),1-ss(.01,.05,e)); pa=ss(.8,1.3,bruit(9,1.2,33)); h+=pa*.12; c=mix(c,C('#c9a95a'),pa*.7); couche('dortoir',h,fin(c),1)
# limacière : mousse et boue
h=.4+.16*bruit(5,1.6,101)+.08*b3+.05*gr*.5; t=ss(-.3,.7,bruit(3,1.7,102)); c=mix(C('#5a4a2c')*np.ones((N,N,3)),C('#6f8a34'),t); c=mix(c,C('#a5bf4a'),t*ss(.6,1.6,b3)*.7); couche('limaciere',h+.15*t,c*(1+.12*b4)[...,None],1)
# cogne : sable, cercle peint, bord de bois
h=.45+.05*b2+.05*b3; c=C('#b08a5a')*(1+.07*b2+.05*b4)[...,None]; b,r=briques(4,4,111,.02,.5,.05); an=ss(.02,.0,np.abs(R-.36)-.03); c=mix(c,C('#b0402a'),an*(.65+.35*(b4>-1))); h+=an*.05; e=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y)); couche('cogne',h,c,.9)
# archives : tapis à motifs
e=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y)); u=(X*4)%1-.5; v=(Y*4)%1-.5; mo=ss(.02,.0,np.abs(np.abs(u)+np.abs(v)-.3)-.04); c=mix(C('#33346e')*np.ones((N,N,3)),C('#5a5cb0'),mo); fr=ss(.02,.0,np.abs(e-.07)-.018); tr=np.sin(X*N*np.pi/2)*np.sin(Y*N*np.pi/2); h=.45+.03*tr+.05*mo+.03*b2; couche('archives',h,fin(c,.05),.7)
# atelier : tôles rivetées
u=(X*2)%1; v=(Y*2)%1; e=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); h=.3+.35*ss(.02,.05,e)+.02*b3; c=mix(C('#22262c')*np.ones((N,N,3)),C('#6a7078')*(1+.08*b1)[...,None],ss(.02,.05,e)); ri=np.zeros((N,N)); 
for a in(.13,.87):
    for b_ in(.13,.87): ri=np.maximum(ri,ss(.05,.035,np.hypot(u-a,v-b_)))
di=ss(.0,.2,np.sin((X+Y)*2*np.pi*8)*np.sin((X-Y)*2*np.pi*8)-.35)*(e>.2); h+=ri*.25+di*.12; ro=ss(.6,1.7,b2)*.75; c=mix(c,C('#8a4a26'),ro); c=mix(c,C('#a8b0ba'),ri*.7); couche('atelier',h,fin(c),1)
# garde : pavés
d1,d2,i,r=voronoi(5,121,.45); b=ss(.05,.3,d2-d1); h=.25+.5*b+.03*b3; c=mix(C('#2a2c30')*np.ones((N,N,3)),C('#75828c')*(.7+.5*r[i])[...,None],b); couche('garde',h,fin(c),1.1)
# oubliettes : dalles humides et grille
b,r=briques(3,3,131,.03,.5,.08); h=.3+.35*b+.04*b2; c=mix(C('#1c201e')*np.ones((N,N,3)),C('#5a655e')*(.7+.5*r)[...,None],b); mo=ss(.5,1.5,bruit(4,1.7,133)); c=mix(c,C('#4a6a3a'),mo*.6); g=np.minimum(np.abs((X*7)%1-.5),np.abs((Y*7)%1-.5)); da=(np.abs(X-.5)<.2)&(np.abs(Y-.5)<.2); h=np.where(da,.15+.5*(g<.12),h); c=np.where(da[...,None],np.where((g<.12)[...,None],C('#59606a'),C('#0a0c0c')),c); couche('oubliettes',h,fin(c),1.1)
# persuasion : damier capitonné
q=((np.floor(X*4)+np.floor(Y*4))%2); u=(X*4)%1; v=(Y*4)%1; e=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); h=.3+.4*ss(0,.2,e)+.02*b3; c=np.where(q[...,None]>0,C('#7d2c63'),C('#b98fae')*.72); bo=ss(.1,.06,np.hypot(u-.5,v-.5)); c=mix(c*np.ones((N,N,3)),C('#d1a850'),bo); couche('persuasion',h,fin(c),.8)
# fosse
h,c=terre(141,'#3f3a2c','#4d4a36','#d8ceb0',8,.9); couche('fosse',h,c,1.1)
# autel : mosaïque rayonnante
s=np.floor((A/np.pi+1)*8); k=np.floor(R*9); z=((s+k)%2); ea=np.abs(((A/np.pi+1)*8)%1-.5); er=np.abs((R*9)%1-.5); e=np.minimum(.5-ea,.5-er); h=.35+.3*ss(.03,.12,e)+.03*b3; c=np.where(z[...,None]>0,C('#5a2f8a'),C('#2e2440')); c=mix(c*np.ones((N,N,3)),C('#c9a24a'),1-ss(.02,.09,e)); c=mix(c,C('#b06aff'),ss(.08,.05,R)); couche('autel',h,fin(c),.8)
# tripot : tapis vert à piques et cœurs
u=(X*3)%1-.5; v=(Y*3)%1-.5; q=((np.floor(X*3)+np.floor(Y*3))%2); lo=ss(.0,.03,.24-np.abs(u)-np.abs(v)); h=.45+.04*lo+.03*tr; c=mix(C('#1f6a4c')*np.ones((N,N,3)),np.where(q[...,None]>0,C('#c23a3a'),C('#123a2c')),lo); fr=ss(.02,.0,np.abs(np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y))-.05)-.015); couche('tripot',h,fin(c,.05),.7)
# pont : planches
p=(Y*6)%1; pid=np.floor(Y*6).astype(int); rr=np.random.default_rng(8).random(6)[pid]; e=np.minimum(p,1-p); fb=fibre.T; h=.2+.5*ss(.03,.12,e)+.05*fb; c=C('#8a643e')*(.7+.5*rr)[...,None]*(1+.13*fb)[...,None]; c=mix(c,C('#170e08'),1-ss(.03,.09,e)); cl=ss(.022,.014,np.hypot(np.minimum(np.abs(X-.1),np.abs(X-.9)),(p-.5)/6)); c=mix(c,C('#2a2a30'),cl); h+=cl*.15; couche('pont',h,fin(c),1)
# mur des héros : pierre blanche, liseré bleu
b,r=briques(2,4,151,.03,.5,.08); h=.3+.42*b+.03*b3; c=mix(C('#7a7a80')*np.ones((N,N,3)),C('#d8d2c2')*(.85+.22*r)[...,None],b); ban=ss(.13,.12,Y)*ss(.05,.06,Y); c=mix(c,C('#2f62b8'),ban); h+=ban*.15; couche('murheros',h,fin(c,.04),1)
b,r=briques(2,2,161,.02,0,.06); h=.4+.3*b+.02*b3; q=((np.floor(X*2)+np.floor(Y*2))%2); c=mix(C('#6a6a70')*np.ones((N,N,3)),np.where(q[...,None]>0,C('#cfc8b8'),C('#8f98ac')),b); couche('solheros',h,fin(c,.05),.8)
e=np.minimum(np.minimum(X,1-X),np.minimum(Y,1-Y)); ca=ss(.02,.035,e)*ss(.15,.135,e); h=.35+.3*ca+.04*b2+.03*b3; c=mix(C('#2b2430')*(1+.14*b1)[...,None],C('#5f525b')*np.ones((N,N,3)),ca); couche('hautmur',h,fin(c),1)
# variantes du dallage : sceau du Régisseur, dalle fendue
h,c=dallage(191); m=ss(.262,.25,R); an=ss(.262,.25,R)*ss(.205,.215,R); q=ss(.30,.29,R)*(1-m); h=h*(1-m)*(1-q*.6)+m*(.52+.22*an); c=mix(c,C('#19141d'),q); c=mix(c,C('#3b3039')*(1+.08*b2)[...,None],m); c=mix(c,C('#b98a4a'),an); fl=ss(.0,.012,.165-.075*np.abs(np.sin(A*2.5+np.pi*.75))-R); h=h+fl*.2; c=mix(c,C('#d6a24a'),fl); couche('dallesceau',h,c,1.0)
h,c=dallage(291); fi=fissure(292); h=h-fi*.4; c=mix(c,C('#1a151e'),fi*.9); mo=ss(.9,1.7,bruit(5,1.6,295))*ss(.62,.4,h); c=mix(c,C('#4b5a34'),mo*.8); couche('dallefendue',h,c,1.0)
# mur lambrissé des salles : la partie basse, grise, prend la couleur de la salle
v=(Y-.50)/.43; u=(X*2)%1; dans=(v>0)&(v<1); e=np.minimum(np.minimum(u,1-u)*.5,np.minimum(v,1-v)*.43); pan=dans*ss(.012,.022,e); cad=pan*ss(.075,.06,e); lo=ss(.0,.012,.085-np.abs(u-.5)*.5*1.1-np.abs(v-.5)*.43*.8)
h=np.where(dans,.35+.3*cad+.14*pan+.22*lo*pan+.012*fibre,HM); c=np.where(dans[...,None],mix(C('#17131a')*np.ones((N,N,3)),mix(C('#8f8f8f')*np.ones((N,N,3)),C('#c9c9c9'),np.clip(cad+lo,0,1)),pan)*(1+.05*fibre)[...,None],CM)
mou=ss(.455,.462,Y)*ss(.508,.50,Y); h=np.where(mou>.5,.82,h); c=mix(c,C('#8a6a3e')*(1+.05*b3)[...,None],mou); couche('murlambris',h,c,1.0)
# mur sculpté : une gueule de pierre qui dévisage les visiteurs
h=HM.copy(); c=CM.copy(); fx_=np.abs(X-.5); fy=Y-.52; vis=ss(.0,.05,1-np.hypot(fx_/.25,(fy)/.31)); y1=np.hypot((fx_-.105)/.07,(fy+.06+.25*(fx_-.1))/.045); yb=fy-.13+.9*fx_**2*3; bo=np.hypot(fx_/.17,yb/.075); nez=ss(.045,.0,np.hypot(fx_*1.3,(fy-.03)*.7)); cor=ss(.05,.0,np.hypot(fx_-.17-.12*(fy+.33),(fy+.27)*.45)); fr=ss(1.0,.93,np.maximum(fx_/.31,np.abs(fy)/.36)); h=np.where(fr>.5,.28+.03*b2,h); c=mix(c,C('#4a404a')*(1+.08*b2)[...,None],fr)
rel=vis*(.30+.18*np.sqrt(np.clip(1-(fx_/.25)**2-(fy/.31)**2,0,1)))+nez*.16+cor*.4*(1-vis); h=h+fr*rel; h-=fr*(ss(1.1,.8,y1)*.35+ss(1.05,.9,bo)*.35); zz=np.abs(((X*13)%1)-.5)*2; de=np.abs(yb)>.008+.045*zz; h+=fr*ss(1.05,.9,bo)*de*.25; c=mix(c,C('#857883')*(1+.06*b2)[...,None],fr*np.clip(vis+cor,0,1)); c=mix(c,C('#e2d6bc'),fr*ss(1.05,.9,bo)*de*.8); c=mix(c,C('#141016'),fr*ss(1.05,.9,bo)*(1-de)); sc=ss(.035,.0,np.abs((fy+.115)+.55*(fx_-.1)-.0))*(fx_>.03)*(fx_<.2)*fr; h+=sc*.2; c=mix(c,C('#5f5460'),sc*.7); c=mix(c,C('#ff9a3a'),fr*ss(.95,.6,y1)); couche('mursculpte',h,c,1.1)
# cirque : sable ratissé, piétiné et taché, cerclé de rouge
h=.42+.05*b2+.045*b3+.05*np.sin(R*2*np.pi*13+b1*1.1)*ss(.47,.40,R)+.02*gr; c=C('#a87c48')*(1+.09*b2+.05*b4)[...,None]; ta=ss(.9,1.7,bruit(5,1.6,402)); c=mix(c,C('#7a2a1c'),ta*.6); c=mix(c,C('#8a6236'),ss(.5,1.5,-b2)*.45); an=ss(.012,.0,np.abs(R-.44)-.02); c=mix(c,C('#b8452a')*(1+.1*b4)[...,None],an*.75); h+=an*.05; couche('arene',h,c,.9)
K=6; n=len(L); rows=-(-n//K); a=np.zeros((rows*N,K*N,3)); r=a.copy()
for i,(nom,c,m) in enumerate(L): y,x=divmod(i,K); a[y*N:(y+1)*N,x*N:(x+1)*N]=c; r[y*N:(y+1)*N,x*N:(x+1)*N]=m
f=lambda z:Image.fromarray((np.clip(z,0,1)*255+.5).astype(np.uint8)); f(a).save('web/assets/sols.webp',quality=86,method=4); f(r).save('web/assets/reliefs.webp',quality=88,method=4); f(a).resize((K*220,rows*220)).save('.lab/t.png'); print([x[0] for x in L],rows)
