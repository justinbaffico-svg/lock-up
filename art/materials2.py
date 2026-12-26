"""Build procedural surface maps for the Cycles scene and moving meshes."""
import numpy as np
from scipy.ndimage import map_coordinates
from pathlib import Path
from PIL import Image
r=Path(__file__).resolve().parent
out=r/'work';out.mkdir(exist_ok=True)
rng=np.random.default_rng(37541)
def grid(n):
 global N,x,y
 N=n;y,x=np.mgrid[0:n,0:n].astype('f')/n;y=1-y
def noise(a,b=None):
 b=b or a
 return map_coordinates(rng.standard_normal((b,a),dtype='f'),[y*b,x*a],order=1,mode='grid-wrap')
def scan(name,tag):
 p=r/'downloads'/name
 file=p/(tag+'.jpg') if name.islower() else next(p.glob('*_'+dict(Diffuse='Color',nor_gl='NormalGL',Rough='Roughness')[tag]+'.jpg'))
 return np.asarray(Image.open(file).convert('RGB').resize((N,N)),dtype='f')
def save(n,a,q=90):
 Image.fromarray(np.clip(a,0,255).astype('uint8')).save(out/(n+'.jpg'),quality=q,subsampling=0)
def setmap(n,color,rough,metal,h,base=None,strength=0):
 save(n,color)
 dh,dw=np.gradient(h)
 normal=np.stack([-dw,dh,1+x*0],axis=-1)
 if base:normal[:,:,:2]+=(scan(base,'nor_gl')[:,:,:2]-127.5)*(strength/127.5)
 normal/=np.linalg.norm(normal,axis=2,keepdims=True)
 save(n+'-N',127.5+127.5*normal,87)
 save(n+'-MR',np.stack([0*x+255,rough,0*x+metal],axis=-1),84)
grid(1024)
fine=noise(N);smudge=noise(16)+noise(75)*.52;brush=noise(512,7)+noise(243,4)*.8
for i,n in enumerate(['Front','Back','Cellar','Paint']):
 grime=noise(10)*.51+noise(75)*.29+fine*.15
 u=(x-.5)*.9;v=y*2.1
 wear=np.exp(-(((u-.34)*8)**2+((v-1.03)*4.1)**2))*(1.1+grime*.54+noise(165,195)*.25)
 edge=np.maximum(abs(x-.5)*2,abs(y-.5)*2)**28
 chips=(noise(172,235)+grime*.6>2.38-edge*.89-np.maximum(wear,0)*.55)
 stain=grime*7+smudge*2+brush*2.3-edge*24
 if n!='Paint':stain-=wear*52
 c=[(202,202,186),(182,191,174),(176,161,133),(213,206,185)][i]
 col=np.array(c)+stain[:,:,None]*[.93,1.,1.22]
 col[chips]=[87,66,45]
 setmap(n,col,79+smudge*13+grime*15+chips*75+wear*30,0,.049*brush+.026*grime-.54*chips,'Wood049',.12)
grid(512)
patina=noise(7)*.66+noise(20)*.48+noise(73)*.31+noise(N)*.27
scratch=noise(324,5)*.78+noise(8,250)*.22
setmap('Alloy',np.array([192,136,64])+(patina*30+scratch*7)[:,:,None]*[1,.94,.51],(scan('Metal032','Rough')[:,:,0]*.35+42+patina*29+scratch*9),230-patina*15,patina*.092+scratch*.046,'Metal032',.64)
a=scan('Fabric030','Diffuse').mean(axis=2);a=a-a.mean()+noise(13)*6+noise(63)*3
setmap('Waxed',np.array([109,88,54])+a[:,:,None]*[1,.88,.52],119+a*1.1,0,a*.003,'Fabric030',.67)
grid(2048)
grain=noise(N);water=noise(7)*.61+noise(19)*.35+noise(67)*.2
gy=x*23+water*.023;gx=y*23+noise(8)*.025
motif=np.cos(gy*np.pi*2)*np.cos(gx*np.pi*2)
petal=np.cos(gy*np.pi*4)+np.cos(gx*np.pi*4)
relief=.35*np.exp(-((motif+.23*petal-.16)*7)**2)+.25*np.exp(-((motif-.12*petal+.58)*9)**2)
chip=np.maximum(0,noise(683,412)-.68)**.85
age=(abs(y-.5)*2)**10+np.exp(-((y-.06)*33)**2)*.43
rect=np.clip((1-np.maximum(abs(x-.48)*10.6,abs(y-.644)*7.25)+.013*water)*21,0,1)
shadow=rect*6.-age*38+water*8+grain*4+chip*9+relief*6-6*np.exp(-((x*5%1)*140)**2)
setmap('Relief',np.array([189,179,162])+shadow[:,:,None]*[.73,.94,1.26],195+grain*9,0,relief*.64+chip*.51+grain*.065)
dist=np.sqrt(((x-.67)*5)**2+((y-.46)*8)**2)+water*.095
tide=10*water+grain*3-21*(dist<1)-25*np.exp(-((dist-1)*27)**2)
save('Distemper',np.array([196,191,178])+tide[:,:,None]*[.48,.83,1.1])
carpet=np.asarray(Image.open(r/'Runner.jpg').resize((N,N)),dtype='f')
fibres=scan('dirty_carpet','Diffuse').mean(axis=2)
wear=np.exp(-((x-.5)*7.8)**2)
save('Axminster',carpet*(.74+.004*(fibres-47)+noise(83)*.055)[:,:,None]+(grain*9+wear*(18+water*9))[:,:,None])
# Chips and hand wear on the small recessed cupboard doors
palm=np.exp(-((x-.5)**2*47+(y-.82)**2*155))*(1.1+.42*water+noise(126)*.22)
edges=np.maximum(abs(x-.5)*2,abs(y-.5)*2)
brush=noise(768,9)+noise(317,3)
peel=(noise(384,487)+water*.7+.4*grain>2.32-edges**22-palm*.38)
wear=-20*palm-9*edges**9+water*4+brush*2+grain*2.8
col=np.array([94,101,95])+wear[:,:,None]*[.87,1,1.2];col[peel]=[57,46,38]
save('Cabinet',col)
# A lamp cookie in glazing space. Rain trails break the projected streetlight into small streaks.
rain=np.zeros_like(x)
for i in range(330):
 px,py=rng.uniform(0,1,2);a=rng.uniform(.0007,.0054);b=rng.uniform(.013,.42)
 lo=max(0,int((px-.023)*N));hi=min(N,int((px+.023)*N));u=x[:,lo:hi];v=y[:,lo:hi]
 rain[:,lo:hi]+=np.exp(-((v-py)/b)**4-((u-px-.002*np.sin(v*27+i)-.003*np.sin(v*13+i))/a)**2)*rng.uniform(.25,1.6)
save('Runoff',np.clip(236-rain*145+grain*11,9,246))
