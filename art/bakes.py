# Run from house.py within Blender. Periodic noise, woven patterns and flooring.
import numpy as np
rng=np.random.default_rng(873)
N=512
Y,X=np.mgrid[0:N,0:N]/N
def noise(nx,ny=None):
 ny=ny or nx
 a=rng.normal(size=(ny,nx))
 x=X*nx;y=Y*ny
 i=x.astype(int);j=y.astype(int)
 u=x-i;v=y-j
 return (a[j,i]*(1-u)+a[j,(i+1)%nx]*u)*(1-v)+(a[(j+1)%ny,i]*(1-u)+a[(j+1)%ny,(i+1)%nx]*u)*v
def rgb(h): return np.array(list(bytes.fromhex(h)),float)
def bake(name,a):
 file=root/(name+'.jpg')
 a=np.clip(a,0,255)/255
 if a.ndim==2:a=np.repeat(a[:,:,None],3,axis=2)
 im=bpy.data.images.new(name,N,N,alpha=False)
 im.pixels.foreach_set(np.dstack([a,np.ones_like(X)]).astype('f').ravel())
 im.filepath_raw=str(file);im.file_format='JPEG';im.save()
 bpy.data.images.remove(im)
 return bpy.data.images.load(str(file))
grain=noise(N)
bakes={}
def tex(name,a,scale):
 bakes[name]=(bake(name,a),scale)
tex('Plaster',rgb('dbcbb0')+(noise(4)*3+noise(34)*2+grain*4+np.sin(X*2*pi*64)*1.75)[:,:,None],(1.8,1.8))
wood=np.sin((X*39+noise(5,2)*1.2+noise(14,3)*.35)*pi*2)
tex('Walnut',rgb('78503a')+(wood*6+noise(86,5)*10+noise(8,2)*9+grain*4)[:,:,None],(.49,1.65))
tex('Lawn',rgb('30463e')+(noise(9)*7+noise(54,30)*6+noise(280,124)*13+grain*10)[:,:,None],(3,3))
tex('Ochre',rgb('ba7839')+(noise(5,1)*8+noise(40)*3+grain*11)[:,:,None],(.37,.55))
tex('Slate',rgb('3a3934')+(noise(14)*6+noise(100)*9+grain*13)[:,:,None],(.52,.52))
x=np.abs((X*4)%1-.5);y=np.abs((Y*4)%1-.5)
base=np.where((((X*4).astype(int)+(Y*4).astype(int))%2==0)[:,:,None],rgb('cfc6ad'),rgb('87958b'))
base[np.maximum(x,y)>.484]=rgb('615c52')
base[x+y>.868]=rgb('4b5653')
tex('Lino',base+(noise(6)*4+noise(45)*3+grain*4)[:,:,None],(1.6,1.6))
# Burgundy woven runner with scalloped lozenges, brass leaves and ladder border
a=np.full((N,N,3),rgb('6a302c'))
def paint(mask,col):a[mask]=rgb(col)
u=np.abs(X-.5);v=(Y*4)%1-.5
r=np.abs(((X-.5)*5.3+.5)%1-.5)
t=np.abs(v)
for dr,col in [(.064,'c78e5d'),(.046,'3b4340'),(.026,'aa6951')]:paint(abs(r+t-.5)<dr,col)
for off,sz,col in [(0,.235,'412f2b'),(0,.18,'c39764'),(0,.135,'894438'),(0,.068,'d0a977')]:
 paint((r*r+t*t)**.5<sz*(1+.22*np.cos(8*np.arctan2(v,r))),col)
paint((abs(r-.45)<.042)&(t>.39),'deb785')
for edge,col in [(.279,'372d29'),(.271,'c39068'),(.265,'693b2d'),(.259,'dcb175'),(.251,'374340')]:
 paint((u<edge)&(u>.212),col)
paint((u>.216)&(u<.25)&(np.abs((u-.233)*42)+np.abs((Y*20)%1-.5)<.485),'d4a06c')
paint((u>.208)&(u<.214),'dfb776')
paint(u>.28,'49403a')
tex('Runner',a+(grain*11+noise(128)*7+noise(11)*3+np.cos(Y*2*pi*218)*5)[:,:,None],(1.8,1.75))
# Four small screen prints sharing a single atlas
u=(X*2)%1;v=(Y*2)%1;col=(X*2).astype(int)+2*(Y*2).astype(int)
a=np.full((N,N,3),rgb('d9c8a6'))
paint(col==0,'c7946b');paint(col==1,'92aca7');paint(col==2,'c4ad93')
paint(((u-.24-.147*col)*.71)**2+(v-.762)**2<.093**2,'fce4ac')
for j,c in enumerate(['958770','7d7560','535e51','324448']):
 t=.637-.099*j+.069*np.sin(5*u+1.14*j+col*4)+.039*np.cos(8*u-2*j)+.019*np.sin(19*u+j)+.011*noise(76)
 paint(v<t,c)
for i in range(15):
 x=rng.random();h=rng.uniform(.05,.319);y=.15+.155*sin(x*4)+.08
 paint((v<y+h)&(v>y-.05)&(abs(u-x)<.21*(y+h-v)*(1+.2*np.sin(142*v))),'263735')
paint(v<.193+.045*np.sin(5*u+col),'526b68')
paint((v<.15)&(np.sin(v*214)+noise(14,172)>.96),'8c9885')
paint(v<.09*np.sin(5*u+col)+.039,'222f31')
tex('Print',a+(grain*7)[:,:,None],(1,1))
