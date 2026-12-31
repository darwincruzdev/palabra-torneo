"""Los fondos del parque: tres sitios, uno por semana, a cuatro horas del día.

Cada uno sale en cuatro piezas, que `FondoParque.tsx` pone una encima de otra:

  <sitio>_<hora>_cielo.png   el cielo, con su sol o su luna
  nube_<hora>_<n>.png        las nubes, que pasan entre el cielo y lo demás
  <sitio>_<hora>.png         todo lo que no se mueve, con el cielo hueco
  <sitio>_<hora>_mueve.png   seis fotogramas, uno debajo de otro, sólo con lo que
                             cambia: las aspas, el agua, el barco, las ramas

Las medidas van en píxeles del dibujo: 246 de ancho, con la y a cero en el
borde de arriba del boceto original. `PIE` es donde empieza a pisarse, y es lo
que la app hace coincidir con el suelo de las mascotas; por encima y por debajo
sobra dibujo para que llene cualquier pantalla.

Por donde se pisa sólo puede haber cosas planas o bajitas: las mascotas se
pintan siempre delante.

Al ejecutarlo rehace los PNG y `src/components/fondosParque.ts`.

Uso:  python fondos.py            todo, unos segundos
"""
import math
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'mascotas', 'casa'))
import lienzo  # noqa: E402
from lienzo import corre, guardar, mezcla, rgb  # noqa: E402

W, HOR, PIE = 246, 81, 97
# Lo que sobra por arriba y lo que llega por abajo, desde el cero del boceto.
DY, H = 104, 500
ALT = DY + H
ARB = (191, 95)
SOM = (179, 142, 50, 18)
# Donde crecen las flores, igual en los tres sitios: las mascotas van a olerlas.
PLANTAS = [(14, 128), (66, 120), (150, 122), (30, 186), (218, 208), (232, 262), (30, 290), (196, 300), (72, 262),
           (222, 352), (24, 372), (190, 402), (60, 436), (228, 462)]
FASES = 6
HORAS = ('amanecer', 'dia', 'atardecer', 'noche')


class Lienzo(lienzo.Lienzo):
    """El de la casa, con el cero corrido DY filas hacia abajo."""

    def __init__(self):
        super().__init__(W, ALT)
        self.Y = self.Y - DY

    # Con color, sólo se mira el trozo que ocupa la forma: el lienzo es muy alto.
    def _trozo(self, x0, y0, x1, y1):
        o = object.__new__(lienzo.Lienzo)
        f = slice(max(0, int(y0) + DY - 2), max(0, int(y1) + DY + 3)), slice(max(0, int(x0) - 2), max(0, int(x1) + 3))
        o.a, o.X, o.Y = self.a[f], self.X[f], self.Y[f]
        o.h, o.w = o.a.shape[:2]
        return o

    def rect(self, x0, y0, x1, y1, c=None):
        if c is None:
            return super().rect(x0, y0, x1, y1)
        lienzo.Lienzo.rect(self._trozo(x0, y0, x1, y1), x0, y0, x1, y1, c)

    def elip(self, cx, cy, rx, ry, c=None):
        if c is None:
            return super().elip(cx, cy, rx, ry)
        lienzo.Lienzo.elip(self._trozo(cx - rx, cy - ry, cx + rx, cy + ry), cx, cy, rx, ry, c)

    def poli(self, pts, c=None):
        if c is None:
            return super().poli(pts)
        xs, ys = zip(*pts)
        lienzo.Lienzo.poli(self._trozo(min(xs), min(ys), max(xs), max(ys)), pts, c)

    def punto(self, x, y, c):
        super().punto(x, int(math.floor(y)) + DY, c)

    def linea(self, x0, y0, x1, y1, c, g=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n):
            k = i / max(1, n - 1)
            x, y = int(round(x0 + (x1 - x0) * k)), int(round(y0 + (y1 - y0) * k))
            for a in range(g):
                for b in range(g):
                    self.punto(x + a, y + b, c)


BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
R=np.random.RandomState
def bay(): return np.tile(BAY,(ALT//4+1,W//4+1))[:ALT,:W]
def ruido(sem,esc,ey=None):
    ey=ey or esc; r=R(sem); gh,gw=int(ALT/ey)+3,int(W/esc)+3; g=r.rand(gh,gw)
    y=np.arange(ALT)/ey; x=np.arange(W)/esc; yi=y.astype(int); xi=x.astype(int); fy=(y-yi)[:,None]; fx=(x-xi)[None]
    fy=fy*fy*(3-2*fy); fx=fx*fx*(3-2*fx)
    a=g[yi][:,xi];b=g[yi][:,xi+1];c=g[yi+1][:,xi];d=g[yi+1][:,xi+1]
    return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
CIELO={'amanecer':['#7d9fd2','#a3b5dd','#cfc3df','#f3cdcf','#ffe6bd'],'dia':['#5fb0e6','#79c0ec','#97d0f0','#b7dff2','#d6edf2'],
 'atardecer':['#5d5a9c','#8f6aa6','#cc7f9c','#f0a184','#fbc98a'],
 'noche':['#10183a','#162149','#1d2c5a','#28396b','#34497c']}
CIELO_ROSA={'amanecer':['#8a94cf','#b0a8da','#dcbcdc','#f7cad0','#ffe8c6'],'dia':['#7cbfe8','#9acbec','#b9d7ee','#d9dff0','#f3e1ea'],'atardecer':['#6a5aa0','#a26bab','#dc84a6','#f6a796','#fdd0a0'],'noche':['#15163c','#1e1f4e','#2a2a62','#3a3876','#4d4786']}
def cielo(l,h,pal,ax=52):
    alto=mezcla(pal[h][0],'#000010',.07 if h=='noche' else .10); cs=[mezcla(alto,'#000010',.10),alto,*pal[h]]; n=len(cs); v=np.where(l.Y<0,2+l.Y/38,2+l.Y/(HOR+6)*(n-3))+(bay()-0.5)*0.55
    k=np.clip(np.round(v),0,n-1).astype(int)
    for i,c in enumerate(cs): l.pon((k==i)&(l.Y<HOR+8),c)
    r=R(5)
    if h=='noche':
        for _ in range(100):
            x,y=r.randint(0,W),r.randint(-DY,60); l.punto(x,y,['#f4f0d8','#9fb0dc','#c9d3f0'][r.randint(3)])
        for x,y in [(30,14),(108,22),(98,-16),(20,-40),(150,-58)]:
            for d in [(0,0),(1,0),(-1,0),(0,1),(0,-1)]: l.punto(x+d[0],y+d[1],'#f4f0d8')
        l.elip(ax,24,10,10,'#f5ecc4'); l.elip(ax-1,23,8.6,8.6,'#fff8dc'); l.elip(ax+3,27,2.4,2,'#e2d6a4'); l.elip(ax-3,19,1.6,1.4,'#e9dfb4')
    if h=='amanecer':
        l.elip(ax+6,60,15,15,'#ffeccb'); l.elip(ax+6,60,11,11,'#fff8e2')
    if h=='atardecer':
        l.elip(ax+6,62,13,13,'#fde2a0'); l.elip(ax+6,62,10.5,10.5,'#fff2c8')
def nube(l,x,y,e,h):
    c={'amanecer':('#fff3ea','#f3d3d6','#cdb6d6'),'dia':('#ffffff','#e3f0f7','#c3dcea'),'atardecer':('#ffdcc2','#f0b0a4','#c98aa6'),'noche':('#3e5185','#33457a','#2a3a6c')}[h]
    bol=[(-14,0,8,5),(-6,-4,8,8),(4,-6,9,9),(13,-2,8,6),(20,1,6,4)]
    m=np.zeros((ALT,W),bool)
    for a,b,rx,ry in bol: m|=l.elip(x+a*e,y+b*e,rx*e,ry*e)
    m&=l.Y<y+3.2*e; m|=l.rect(x-20*e,y+1.6*e,x+25*e,y+3.2*e)&l.elip(x+2*e,y+2*e,24*e,2.4*e)
    l.pon(m,c[1]); l.pon(m&~corre(m,-2,-3),c[2]); s=np.zeros_like(m)
    for a,b,rx,ry in bol: s|=l.elip(x+(a-1.4)*e,y+(b-1.6)*e,rx*e*.72,ry*e*.72)
    l.pon(m&s,c[0])
def lomas(l,y0,amp,f,fase,c,luz=None,amp2=0):
    y=y0-amp*np.sin(l.X*f+fase)-amp2*np.sin(l.X*f*2.7+fase*2)
    m=(l.Y>y)&(l.Y<HOR+14); l.pon(m,c)
    if luz: l.pon(m&(l.Y<y+2.2),luz)
    return y
def hierba(l,c,sem=3,desde=HOR):
    """c: de oscuro a claro, 5 tonos."""
    p=np.clip((l.Y-HOR)/244,0,1); n=ruido(sem,34,13)*.6+ruido(sem+1,13,6)*.4
    v=n*2.6+.9+(1-p)*.9+(bay()-.5)*.35; m=l.Y>desde
    k=np.clip(v.astype(int),0,4)
    for i in range(5): l.pon(m&(k==i),c[i])
    r=R(sem+9)
    for _ in range(720):  # matas, más grandes cuanto más cerca
        y=int(HOR+4+(H-HOR-6)*r.rand()**.85); x=r.randint(1,W-2); q=min(1,(y-HOR)/244); a=1+int(q*2.4+r.rand())
        osc=r.rand()<.5
        col=c[0] if osc else c[4]
        for dx,al in [(0,a),(-1,a-1),(1,a-1)] if a>1 else [(0,a)]:
            for j in range(al): l.punto(x+dx*(2 if a>2 and j==al-1 else 1),y-j,col)
def mancha(l,z,k,color,pasos=(1,.8,.58)):
    x,y,rx,ry=z
    for q in pasos:
        m=l.elip(x,y,rx*q,ry*q)|(l.elip(x,y,rx*q+3,ry*q+2)&(bay()>.6)); m&=l.Y>HOR
        l.a[m,:3]=(l.a[m,:3]*(1-k)+np.array(rgb(color)[:3])*k).astype(np.uint8)
def suave(ys,xs,yy):
    """La curva que pasa por los puntos, sin picos."""
    m=np.gradient(xs,ys); i=np.clip(np.searchsorted(ys,yy,'right')-1,0,len(ys)-2); d=ys[i+1]-ys[i]; t=np.clip((yy-ys[i])/d,0,1)
    return (2*t**3-3*t**2+1)*xs[i]+(t**3-2*t**2+t)*d*m[i]+(-2*t**3+3*t**2)*xs[i+1]+(t**3-t**2)*d*m[i+1]
def camino(l,pts,c,anchos,borde,luz,sem=8,losas=None):
    ys=np.array([p[1] for p in pts],float); xs=np.array([p[0] for p in pts],float)
    yy=np.arange(ALT)-DY
    t=np.linspace(0,1,len(pts)); tt=np.interp(yy,ys,t)
    cx=suave(ys,xs,yy)
    an=np.interp(yy,[ys[0],ys[-1]],anchos)
    ond=(ruido(sem,9,5)-.5)*5
    d=np.abs(l.X-cx[:,None])+ond*np.clip(.3+(yy-HOR)/270,.3,1.4)[:,None]; m=(d<an[:,None])&(l.Y>ys[0])&(l.Y<=ys[-1]+1)
    if losas: return m,cx,an
    l.pon((d<an[:,None]+1.6)&(l.Y>ys[0]),borde); l.pon(m,c)
    n=ruido(sem+2,12,5); l.pon(m&(n+(bay()-.5)*.25>.62),luz); l.pon(m&(d>an[:,None]-2)&(l.X>cx[:,None]),mezcla(c,borde,.45))
    r=R(sem)
    for _ in range(170):
        y=r.randint(int(ys[0])+3,H-2); x=int(cx[y+DY]+(r.rand()*2-1)*an[y+DY]*.8); q=min(1,(y-HOR)/244)
        l.rect(x,y,x+1+int(q*2.2),y+1,mezcla(c,borde,.6)); 
        if q>.4: l.punto(x,y-1,mezcla(c,'#ffffff',.4))
    return m,cx,an
def copa(l,bolas,c,sem=1,hoja=.16):
    """Copa de racimos: cada bola con su sombra, su medio y su luz. c: contorno, sombra, medio, claro, brillo"""
    r=R(sem); tot=np.zeros((ALT,W),bool); n=ruido(sem,3.2)
    for x,y,rx,ry in bolas: tot|=(((l.X-x)/rx)**2+((l.Y-y)/ry)**2+(n-.5)*.42)<=1
    cont=corre(tot,1,0)|corre(tot,-1,0)|corre(tot,0,1)|corre(tot,0,-1); l.pon(cont&~tot,c[0]); l.pon(tot,c[1])
    for x,y,rx,ry in bolas:
        d=lambda ox,oy,k:(((l.X-x-ox)/(rx*k))**2+((l.Y-y-oy)/(ry*k))**2+(n-.5)*.7)<=1
        l.pon(d(0,0,1)&tot,c[1]); l.pon(d(-1,-1.6,.88)&tot,c[2]); l.pon(d(-rx*.2,-ry*.3,.62)&tot,c[3]); l.pon(d(-rx*.3,-ry*.44,.32)&tot,c[4])
    ys,xs=np.where(tot); ys=ys-DY
    for i in r.choice(len(ys),int(len(ys)*hoja)//3,replace=False):
        x,y=xs[i],ys[i]; col=c[3] if r.rand()<.5 else c[1]
        l.punto(x,y,col); l.punto(x+1,y,col)
    return tot
def tronco(l,x,y,alto,g,c,osc,luz,ramas=()):
    for j in range(alto):
        q=j/alto; a=g*(1-.35*q)+ (3.6*(1-j/6)**2 if j<6 else 0); ox=math.sin(q*3)*1.6
        x0,x1=int(round(x+ox-a)),int(round(x+ox+a)); yy=y-j
        l.rect(x0-1,yy,x1+1,yy+1,osc); l.rect(x0,yy,x1,yy+1,c); l.rect(x0,yy,x0+max(1,int(a*.5)),yy+1,luz); l.rect(x1-max(1,int(a*.6)),yy,x1,yy+1,mezcla(c,osc,.55))
    r=R(3)
    for _ in range(alto//2):
        yy=y-r.randint(3,alto); xx=int(x+r.randint(-g+1,g)); l.rect(xx,yy,xx+1,yy+r.randint(2,4),osc)
    for (a,b,cx,cy,gr) in ramas: l.linea(a,b,cx,cy,osc,gr+1); l.linea(a,b,cx,cy,c,gr)
def flor(l,x,y,c,cen='#ffe9a0',tallo='#3c7a38',g=1):
    if g==0: l.punto(x,y,c); l.punto(x+1,y,c); return
    l.puntos([(x,y+1),(x,y+2),(x+1,y+2)] if g==1 else [(x,y+2),(x,y+3),(x,y+4),(x+1,y+4),(x-1,y+3)],tallo)
    l.puntos([(x-1,y),(x+1,y),(x,y-1),(x,y+1)],c); l.punto(x,y,cen)
    if g==2: l.puntos([(x-1,y-1),(x+1,y-1),(x-1,y+1),(x+1,y+1)],mezcla(c,'#000000',.14)); 
def mata(l,x,y,cols,n=7,sem=0,rx=9,ry=4,tallo='#3c7a38'):
    r=R(sem+int(x)*7+int(y)); q=(y-HOR)/244; ps=sorted([(y+(r.rand()*2-1)*ry,x+(r.rand()*2-1)*rx) for _ in range(n)])
    for yy,xx in ps: flor(l,int(xx),int(yy),cols[r.randint(len(cols))],tallo=tallo,g=0 if q<.08 else 1 if q<.5 else 2)
def flores(l,cols):
    for i,(x,y) in enumerate(PLANTAS): mata(l,x,y,cols[(i*7+i//4)%4],7+i%4,i+1)
def arbusto(l,x,y,e,c,sem=1): copa(l,[(x-6*e,y-3*e,6*e,4.5*e),(x+6*e,y-3*e,6*e,4.5*e),(x,y-5.5*e,7*e,5.6*e)],c,sem,.1)
TINTE={'amanecer':([.93,.90,.93],[14,8,20]),'atardecer':([1.0,.85,.78],[12,3,14]),'noche':([.36,.46,.68],[8,14,36])}
def grada(l,h):
    if h not in TINTE: return
    por,mas=TINTE[h]; m=l.a[...,3]>0
    l.a[m,:3]=np.clip(l.a[m,:3]*np.array(por)+mas,0,255).astype(np.uint8)
def halo(l,x,y,r,c='#ffd27a',k=.2,ry=None):
    """Luz en tres escalones. Donde sólo hay cielo queda a medio transparentar."""
    col=np.array(rgb(c)[:3])
    for q in (1,.72,.45):
        m=(((l.X-x)/(r*q))**2+((l.Y-y)/((ry or r)*q))**2+(bay()-.5)*.25)<=1
        lleno=m&(l.a[...,3]==255); hueco=m&(l.a[...,3]<255)
        l.a[lleno,:3]=np.clip(l.a[lleno,:3]+col*k,0,255).astype(np.uint8)
        a=l.a[hueco,3]/255.; l.a[hueco,:3]=col; l.a[hueco,3]=(255*(1-(1-a)*(1-k*1.2))).astype(np.uint8)
def bruma(l,h,y,alto=13,c='#fff0ea',fuerza=.42):
    """La niebla baja del amanecer, a jirones. Detrás de lo que esté cerca."""
    if h!='amanecer': return
    n=ruido(77,46,7); v=1-np.abs(l.Y-y)/alto; m=(v>0)&(v*.9+n*.7-.45>bay())&(l.a[...,3]==255)
    l.a[m,:3]=(l.a[m,:3]*(1-fuerza)+np.array(rgb(c)[:3])*fuerza).astype(np.uint8)
def encendida(h): return h in ('atardecer','noche')
def banco(l,x,y,m,o):
    for yy in (y-11,y-8): l.rect(x,yy,x+24,yy+2,m); l.rect(x,yy+2,x+24,yy+3,o)
    l.rect(x-1,y-5,x+25,y-3,mezcla(m,'#ffffff',.18)); l.rect(x-1,y-3,x+25,y-2,o)
    for k in (1,21): l.rect(x+k,y-11,x+k+2,y+1,o)
def farol(l,x,y,alto=30,on=False):
    o='#2b3040'; l.rect(x,y-alto,x+2,y,o); l.rect(x,y-alto,x+1,y,'#4a5268'); l.rect(x-1,y-2,x+3,y,o)
    l.rect(x-2,y-alto-7,x+4,y-alto,o); l.rect(x-1,y-alto-6,x+3,y-alto-1,'#ffe7a3' if on else '#cfe0e6'); l.rect(x-1,y-alto-8,x+3,y-alto-7,o); l.punto(x,y-alto-9,o); l.punto(x+1,y-alto-9,o)

# ------------------------------------------------------------------ las tres
V=['#4c8640','#5a9748','#68a64f','#78b558','#8cc566']
HOJAS=['#1f3d26','#2f6637','#43853f','#62a64a','#8cc75c']
def prado(h,f):
    l=Lienzo(); luces=[]
    lomas(l,62,6,.028,1.2,'#8fc0b4','#a3cfc0',2); lomas(l,69,5,.036,3.4,'#77b085','#8cc295',1.5)
    # pueblecito
    for x,y,a,t in [(96,68,9,'#c9604c'),(108,70,8,'#b8543f'),(84,71,7,'#d0744f')]:
        l.rect(x,y-6,x+a,y+2,'#f4ead2'); l.rect(x+a-2,y-6,x+a,y+2,'#d9c9a8'); l.poli([(x-1,y-6),(x+a+1,y-6),(x+a/2,y-11)],t); l.rect(x+2,y-4,x+4,y-2,'#6b7f94'); luces.append((x+2,y-4,2,2))
    l.rect(99,56,103,62,'#f4ead2'); l.poli([(98,56),(104,56),(101,48)],'#b8543f')
    for k in range(3):  # el humo de una chimenea
        q=(f/6+k/3)%1; l.elip(111+q*7,63-q*17,1+q*2.2,1+q*1.6,mezcla('#ffffff','#a3cfc0',.15+q*.5))
    lomas(l,76,3.5,.045,.4,'#62a05e','#7cb86c',1)
    # molino
    x,y=30,72; l.poli([(x-5,y+4),(x+5,y+4),(x+3,y-13),(x-3,y-13)],'#f4ead2'); l.poli([(x+1,y+4),(x+5,y+4),(x+3,y-13),(x+1,y-13)],'#d9c9a8'); l.poli([(x-4,y-13),(x+4,y-13),(x,y-19)],'#b8543f')
    for a in (35+15*f,125+15*f,215+15*f,305+15*f):
        ca,sa=math.cos(math.radians(a)),math.sin(math.radians(a)); l.linea(x,y-13,x+ca*13,y-13+sa*13,'#7a5a42'); l.linea(x+ca*4-sa*2,y-13+sa*4+ca*2,x+ca*13-sa*2,y-13+sa*13+ca*2,'#fff6e2',2)
    l.rect(x-1,y-1,x+1,y+4,'#7a5a42')
    for i,x in enumerate(range(-4,W+10,13)):
        if 56<x<74 or 160<x: pass
        arbusto(l,x+R(i).randint(-3,4),HOR+4,.62+R(i).rand()*.35,['#2c5a35','#3a7542','#4c8f49','#69a853','#83bd5f'],i)
    bruma(l,h,77)
    hierba(l,V,3,HOR+2)
    camino(l,[(118,HOR+2),(112,110),(96,150),(104,200),(134,255),(150,305),(142,360),(104,420),(92,H)],'#dcbf8a',(4,42),'#8a8a4c','#e9d2a2')
    # valla
    b,s='#fff8ea','#cdbfa6'
    for x0,x1 in [(-2,104),(132,W+2)]:
        for y in (87,92): l.rect(x0,y,x1,y+2,b); l.rect(x0,y+2,x1,y+3,s)
        for x in range(x0,x1,9): l.rect(x,83,x+3,98,b); l.rect(x+2,84,x+3,98,s); l.punto(x+1,82,b); l.rect(x,98,x+4,99,'#4c8640')
    banco(l,44,103,'#b57a48','#6b4630'); farol(l,74,104,30,encendida(h))
    mancha(l,SOM,.17,'#12301c')
    tronco(l,ARB[0],ARB[1]+4,44,6,'#8a5f3e','#4a3226','#a87a50',[(189,62,172,48,3),(193,64,212,50,3)])
    copa(l,[(160,48,18,13),(222,50,18,13),(174,56,16,11),(208,58,17,11),(191,54,18,12),(166,34,18,14),(216,34,19,15),(191,36,20,16),(178,22,17,13),(203,21,18,13),(191,15,15,10)],HOJAS,4)
    flores(l,[['#ff8fae','#fff3f0'],['#ffd95e','#fff3f0'],['#b79cff','#fff3f0'],['#ff9d6b','#ffd95e']])
    grada(l,h)
    if encendida(h):
        for a in luces: l.rect(a[0],a[1],a[0]+a[2],a[1]+a[3],'#ffdf8a')
        l.rect(73,68,77,73,'#ffe7a3'); halo(l,75,70,17,k=.13); halo(l,70,110,40,k=.10,ry=13)
    return l
def lago(h,f):
    l=Lienzo(); vaiven=(0,1,1,0,-1,-1)[f]
    def monte(pts,c,o,nieve,cima):
        m=l.poli(pts); l.pon(m,c); px,py=cima
        l.pon(m&(l.X>px+(l.Y-py)*.18+3*np.sin(l.Y*.5)),o)
        n=m&(l.Y<py+13+3.5*np.sin(l.X*.9)+2*np.sin(l.X*.37)); l.pon(n,nieve); l.pon(n&(l.X>px+(l.Y-py)*.18+2*np.sin(l.Y*.6)),mezcla(nieve,o,.38))
    monte([(-30,78),(38,30),(104,78)],'#8ba5c6','#7590b4','#f6fbff',(38,30)); monte([(120,78),(186,34),(260,78)],'#8ba5c6','#7590b4','#f6fbff',(186,34)); monte([(44,78),(112,22),(182,78)],'#7793b8','#627fa6','#ffffff',(112,22))
    r=R(2)
    for capa,(c,cl,y0) in enumerate([('#4f8c74','#5f9c80',70),('#3b7558','#4b8a63',74)]):
        for x in range(-4,W+6,5):
            a=8+r.randint(0,8)+capa*2; x2=x+r.randint(-2,3)
            for k in range(3):
                w=a*(.17+.08*k); yb=y0-a+a*(k+1)/3+1; l.poli([(x2-w,yb),(x2+w,yb),(x2,yb-a*.5)],c); l.poli([(x2-w,yb),(x2,yb),(x2,yb-a*.5)],cl)
        l.rect(0,y0,W,y0+5,c)
    # agua
    ag=l.Y>75; cs=['#8fd0e4','#6fbcdc','#56a6d0','#4a97c4']
    v=(l.Y-75)/9+(bay()-.5)*.6; k=np.clip(v.astype(int),0,3)
    for i,c in enumerate(cs): l.pon(ag&(k==i),c)
    ref=ag&(l.Y<80+2*np.sin(l.X*.3)); l.pon(ref,'#5c9f97')
    for i in range(70):
        x,y=r.randint(0,W),r.randint(79,112); n=r.randint(3,11); k=(f+i)%6; x+=(0,1,2,2,1,0)[k]; n=max(1,n-(0,1,3,5,3,1)[k]); l.rect(x,y,x+n,y+1,['#d5f1f6','#a9dcea','#4488b6'][r.randint(3)])
    bruma(l,h,84)
    # barquita
    x,y=116,86+(f in (2,3,4)); l.poli([(x-10,y),(x+10,y),(x+7,y+5),(x-7,y+5)],'#b5533f'); l.rect(x-10,y-1,x+10,y+1,'#f4ead2'); l.linea(x,y-17,x,y,'#6b4630'); l.poli([(x+1,y-17),(x+1,y-3),(x+10,y-3)],'#fff8ea'); l.poli([(x-1,y-14),(x-1,y-3),(x-7,y-3)],'#ffd2a0'); l.rect(x-8,y+6,x+9,y+7,'#3f7fae')
    # orilla
    ori=101+3*np.sin(l.X*.045+1)+1.5*np.sin(l.X*.11)-6*((l.X>150)*(l.X-150)/90)
    g=Lienzo(); hierba(g,V,12,HOR)
    l.pon(l.Y>ori-1.5,'#eafafc'); l.pon(l.Y>ori,'#e6cf98'); l.pon((l.Y>ori+2)&(bay()>.6),'#d3b87e'); m=l.Y>ori+8+2*np.sin(l.X*.2); l.a[m]=g.a[m]; l.pon(m&(l.Y<ori+10+2*np.sin(l.X*.2)),V[0])
    # embarcadero
    for x in (32,50): l.rect(x,88,x+3,103,'#5a3c2a')
    l.poli([(34,82),(50,82),(56,116),(30,116)],'#b98a58')
    for y in range(83,116,4): q=(y-82)/34; l.rect(int(34-4*q),y,int(50+6*q),y+1,'#7d5738')
    l.poli([(34,82),(35,82),(32,116),(30,116)],'#d8ab74')
    for x,y in [(31,92),(53,92),(28,112),(57,112)]: l.rect(x,y-7,x+3,y+4,'#6b4630'); l.rect(x,y-8,x+3,y-6,'#e0b67e')
    farol(l,21,117,28,encendida(h))
    for x0 in (4,12,122,134,232,240):
        for j in range(5):
            x=x0+j*2-4; a=9+(j*7+x0)%8; yb=int(ori[0,min(W-1,max(0,x))])+4; p=j%3-1+(vaiven if j%2==0 else 0); l.linea(x,yb,x+p,yb-a,'#4b8a4a')
            if j%2==0: l.rect(x+p,yb-a-4,x+p+2,yb-a,'#7a4c2e')
    for x,y in [(150,92),(162,97),(114,95)]: l.elip(x,y,4.5,1.8,'#4f9a56'); l.elip(x-1,y-.5,3,1,'#74b864'); l.puntos([(x,y-2),(x+1,y-2)],'#ffb3cc'); l.punto(x,y-3,'#ffe3ec')
    # losas
    for x,y,a in [(48,126,6),(56,137,7),(68,149,8),(84,162,9),(96,178,10),(104,197,11),(108,218,12),(118,241,13),(134,264,14),(150,289,15),(154,316,16),(148,346,17),(132,377,18),(112,408,18),(98,440,19),(96,474,19)]:
        l.elip(x,y+1.5,a,a*.38,'#46783c'); l.elip(x,y,a,a*.38,'#b9b6ac'); l.elip(x-a*.12,y-a*.07,a*.75,a*.24,'#d2cfc4')
    mancha(l,SOM,.17,'#12301c')
    # sauce
    tronco(l,ARB[0],ARB[1]+4,50,6,'#85664a','#46342a','#a5835e',[(189,60,170,40,3),(193,60,214,42,3)])
    S=['#24452c','#3d7340','#5a9549','#80b559','#a9d271']
    copa(l,[(166,36,18,13),(216,36,18,13),(191,34,20,15),(178,22,18,13),(204,22,18,13),(191,14,16,10)],S,6)
    r=R(11)
    for x in range(149,235,3):
        d=abs(x-191); y0=int(40-(1-(d/43)**2)*8); a=int(20+d*.75+r.randint(-5,6))
        if d<9: a=int(a*.55)
        y=y0
        for j in range(a):
            xx=x+int(round(math.sin(j*.13+x)*1.2+vaiven*max(0,j-6)/26)); c=S[1] if j%5>2 else S[2] if (x//3)%2 else S[3]
            l.punto(xx,y0+j,c); l.punto(xx+1,y0+j,S[1] if j%3 else S[2])
            if j%4==1: l.punto(xx-1,y0+j,S[4] if (x//3)%3==0 else S[3])
    flores(l,[['#fff3f0','#ffe07a'],['#8fb4ff','#fff3f0'],['#ff9fbd','#fff3f0'],['#ffd95e','#fff3f0']])
    grada(l,h)
    if encendida(h):
        col='#f5ecc4' if h=='noche' else '#ffe2a8'; r=R(4)
        for i,y in enumerate(range(78,100,2)): x=72+r.randint(-3,4)+(0,1,1,0,-1,-1)[(f+i)%6]; n=3+r.randint(0,6)+(f+i)%3; m=l.rect(x-n,y,x+n,y+1)&~l.poli([(34,82),(50,82),(56,116),(30,116)]); l.pon(m,col)
        l.rect(20,83,24,88,'#ffe7a3'); halo(l,22,85,17,k=.13); halo(l,24,122,38,k=.10,ry=12)
    return l
def cerezos(h,f):
    l=Lienzo()
    # el monte
    y=40+np.abs(l.X-92)**1.15*.42; y=np.maximum(y,42); m=(l.Y>y)&(l.Y<HOR+4); l.pon(m,'#93a3cf'); l.pon(m&(l.X>94+(l.Y-40)*.3+2*np.sin(l.Y*.7)),'#8292c2')
    n=m&(l.Y<53+3*np.sin(l.X*.55)+1.5*np.sin(l.X*1.3)); l.pon(n,'#fdf9ff'); l.pon(n&(l.X>95+(l.Y-40)*.3),'#d9d6ee')
    lomas(l,72,4,.04,2.4,'#a3b6c0','#b4c6cb',1.5)
    # pagoda
    x=36
    for i,(a,y) in enumerate([(13,74),(11,64),(9,54)]):
        l.rect(x-a*.6,y-6,x+a*.6,y+2,'#f6e6d6'); l.rect(x-a*.6,y-6,x-a*.6+1,y+2,'#b5463f'); l.rect(x+a*.6-1,y-6,x+a*.6,y+2,'#b5463f'); l.rect(x-1,y-4,x+2,y+1,'#8a4038')
        l.poli([(x-a,y-5),(x+a,y-5),(x+a*.55,y-9),(x-a*.55,y-9)],'#4b4d70'); l.rect(x-a-1,y-6,x+a+1,y-5,'#363857'); l.punto(x-a-2,y-7,'#363857'); l.punto(x+a+1,y-7,'#363857')
    l.rect(x,38,x+1,46,'#d8a54a')
    CE=['#8a3f62','#d0718f','#ec96ad','#f9b9c8','#ffdfe6']
    for i,x in enumerate(range(-2,W+8,15)): arbusto(l,x+R(i+3).randint(-3,4),HOR+4,.8+R(i).rand()*.4,['#a5607e','#cf83a0','#e5a0b6','#f3bccb','#fbd9e2'] if i%3 else ['#3f7352','#548b5c','#6b9f66','#88b474','#a3c784'],i)
    bruma(l,h,76)
    G=['#5b9152','#69a05a','#78ae62','#8abc6c','#a0cb7b']
    hierba(l,G,21,HOR+2)
    # arroyo con puente
    ar=(np.abs(l.Y-(93+2*np.sin(l.X*.06)))<5.5+np.sin(l.X*.21)); l.pon(ar|corre(ar,0,-1)|corre(ar,0,1),'#a79f86'); l.pon(ar,'#6db7d6'); l.pon(ar&(l.Y>95+2*np.sin(l.X*.06)),'#559fc6')
    r=R(3)
    for i in range(40):
        x,y,n,agua=r.randint(0,W),r.randint(89,98),r.randint(2,7),r.rand()<.6; k=(f+i)%6
        m=l.rect(x+(0,1,2,2,1,0)[k],y,x+max(1,n-(0,1,2,3,2,1)[k])+2,y+1) if agua else l.rect((x+f*2)%W,y,(x+f*2)%W+2,y+1)
        l.pon(m&ar,'#c4e8f0' if agua else '#ffc5d3')
    m,cx,an=camino(l,[(106,100),(104,125),(92,155),(98,200),(124,250),(144,300),(138,360),(108,420),(100,H)],'#d9cdb8',(8,40),'#8f9a6c','#e8dfce')
    # puente
    arco=lambda x:97-9*(1-((x-106)/27)**2)
    for x in range(79,134):
        yb=int(round(arco(x))); l.rect(x,yb,x+1,yb+6,'#c9483f'); l.rect(x,yb,x+1,yb+1,'#ec7a62'); l.rect(x,yb+5,x+1,yb+6,'#8e2f33'); l.rect(x,yb-8,x+1,yb-6,'#d9544a'); l.rect(x,yb-8,x+1,yb-7,'#f08b70')
    for x in range(80,134,9): yb=int(round(arco(x))); l.rect(x,yb-11,x+2,yb+4,'#a93a38'); l.rect(x,yb-12,x+2,yb-10,'#2f3150')
    # linternas de piedra
    for x,y in [(66,112),(144,114)]:
        l.rect(x-1,y-9,x+3,y,'#a9a8ac'); l.rect(x+1,y-9,x+3,y,'#87868e'); l.rect(x-4,y-1,x+6,y+2,'#8f8e96'); l.rect(x-3,y-15,x+5,y-9,'#b9b8bb'); l.rect(x-1,y-14,x+3,y-10,'#ffe7a3' if encendida(h) else '#5f5e6a'); l.poli([(x-6,y-15),(x+8,y-15),(x+3,y-20),(x-1,y-20)],'#8f8e96'); l.rect(x-6,y-15,x+8,y-14,'#6f6e7a'); l.rect(x,y-22,x+2,y-20,'#a9a8ac')
    mancha(l,SOM,.13,'#5a2f58')
    # petalos en el suelo
    r=R(7)
    for _ in range(330):
        a=r.rand()*6.28; q=r.rand()**.55; x=int(SOM[0]+math.cos(a)*q*66); y=int(SOM[1]+6+math.sin(a)*q*34)
        if y>101: l.rect(x,y,x+2,y+1,CE[2+r.randint(3)])
    for _ in range(190):
        x,y=r.randint(0,W),r.randint(104,H-2); g=1+(y>210); l.rect(x,y,x+1+g,y+1,CE[2+r.randint(3)]); 
    tronco(l,ARB[0],ARB[1]+4,48,6,'#6d4a4a','#38242e','#8f6660',[(188,68,164,50,4),(194,66,220,50,4),(190,56,180,34,3),(193,56,206,32,3)])
    copa(l,[(156,50,18,11),(226,50,17,11),(172,44,17,11),(210,44,18,11),(162,34,18,13),(220,34,18,13),(191,40,16,11),(191,28,20,14),(176,20,17,12),(206,19,18,12),(191,14,16,9)],CE,9,.22)
    flores(l,[['#fff6f2','#ffd4de'],['#b9a4f2','#fff6f2'],['#ffe07a','#fff6f2'],['#ff9fbd','#fff6f2']])
    grada(l,h)
    if encendida(h):
        for y in (74,64,54): l.rect(35,y-4,38,y+1,'#ffdf8a')
        for x,y in [(66,112),(144,114)]: l.rect(x-1,y-14,x+3,y-10,'#ffe7a3'); halo(l,x+1,y-12,14,'#ffc37a',.14); halo(l,x+1,y+4,30,'#ffc37a',.09,10)
        if h=='noche': halo(l,190,34,52,'#ff9ec0',.05,34)
    return l


# ------------------------------------------------------------------ los ficheros
SITIOS={'prado':(prado,CIELO,52),'lago':(lago,CIELO,68),'cerezos':(cerezos,CIELO_ROSA,52)}
NUBES=(.95,.62)


def _sitio(par):
    nombre, h = par
    dibuja, pal, ax = SITIOS[nombre]
    c = Lienzo()
    cielo(c, h, pal, ax)
    c.a = c.a[:DY + HOR + 6]
    guardar([c], os.path.join(AQUI, f'{nombre}_{h}_cielo.png'))
    fases = []
    for f in range(FASES):
        l = dibuja(h, f)
        fases.append(l)
    a = np.stack([l.a for l in fases])
    cambia = (a != a[:1]).any(-1).any(0)
    quieto = fases[0].copia()
    # Donde alguna fase deja ver el cielo, lo pinta sólo la tira.
    quieto.a[cambia & (a[..., 3] < 255).any(0)] = 0
    guardar([quieto], os.path.join(AQUI, f'{nombre}_{h}.png'))
    ys, xs = np.where(cambia)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    tira = lienzo.Lienzo(x1 - x0, (y1 - y0) * FASES)
    tira.a = np.concatenate([np.where(cambia[..., None], l.a, 0)[y0:y1, x0:x1] for l in fases], 0).astype(np.uint8)
    guardar([tira], os.path.join(AQUI, f'{nombre}_{h}_mueve.png'))
    return par, (int(x0), int(y0) - DY, int(x1 - x0), int(y1 - y0))


def _nube(h, i):
    e = NUBES[i]
    l = Lienzo()
    nube(l, 60, 40, e, h)
    ys, xs = np.where(l.a[..., 3] > 0)
    l.a = l.a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    guardar([l], os.path.join(AQUI, f'nube_{h}_{i}.png'))
    return l.a.shape[1], l.a.shape[0]


def main():
    from multiprocessing import Pool
    with Pool(min(12, os.cpu_count() or 1)) as pool:
        cajas = dict(pool.map(_sitio, [(s, h) for s in SITIOS for h in HORAS]))
    nubes = [[_nube(h, i) for i in range(len(NUBES))] for h in HORAS][0]
    r = lambda n: f"require('../../assets/parque/{n}.png')"
    t = ["import type { ImageSourcePropType } from 'react-native';", "import type { HoraParque, Sitio } from '../game/fondoParque';", '',
         '/** Lo escribe `assets/parque/fondos.py`: no se toca a mano. */', '',
         '/** Dónde va lo que se mueve, en píxeles del dibujo: x, y, ancho y alto. */',
         'export type Caja = readonly [number, number, number, number];', '',
         'export type FondoPintado = {', '  cielo: ImageSourcePropType;', '  quieto: ImageSourcePropType;',
         '  mueve: ImageSourcePropType;', '  caja: Caja;', '};', '',
         'export const FONDOS: Record<Sitio, Record<HoraParque, FondoPintado>> = {']
    for s in SITIOS:
        t.append(f'  {s}: {{')
        for h in HORAS:
            t += [f'    {h}: {{', f"      cielo: {r(f'{s}_{h}_cielo')},", f"      quieto: {r(f'{s}_{h}')},",
                  f"      mueve: {r(f'{s}_{h}_mueve')},", f'      caja: {list(cajas[s, h])},', '    },']
        t.append('  },')
    t += ['};', '', 'export const NUBES: Record<HoraParque, readonly ImageSourcePropType[]> = {']
    t += [f"  {h}: [{', '.join(r(f'nube_{h}_{i}') for i in range(len(NUBES)))}]," for h in HORAS]
    t += ['};', '', '/** Lo que miden las nubes, en píxeles del dibujo. */',
          f"export const MEDIDA_NUBES: readonly (readonly [number, number])[] = {[list(n) for n in nubes]};", '']
    with open(os.path.join(AQUI, '..', '..', 'src', 'components', 'fondosParque.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(t))


if __name__ == '__main__':
    main()
