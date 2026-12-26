"""Decode every face, check world axes by comparing the twelve shared edges and stage verified sets."""
from pathlib import Path
import shutil,sys,itertools,json
import numpy as np
from PIL import Image
r=Path(__file__).resolve().parent
a=r.parent/'assets';work=r/'work'
probes='front hall stairs sill back window long'.split()
dims=dict(lamp=1024,dark=768,torch=1280)
faces='nz px pz nx py ny'.split()
edges=[('nzR','pxL'),('pxR','pzL'),('pzR','nxL'),('nxR','nzL'),
       ('nzT','pyB'),('nzB','nyT'),('pxT','pyR-'),('pxB','nyR'),
       ('pzT','pyT-'),('pzB','nyB-'),('nxT','pyL'),('nxB','nyL-')]
source=work/'revised' if 'publish' in sys.argv else a/'probe'
def check(n,p):
 cube={};near=[]
 for f in faces:
  file=source/f'{n}_{p}_{f}.webp'
  im=Image.open(file).convert('RGBA');d=dims[p]//(2 if f.endswith('y') else 1)
  assert im.size==(d,d),(file,im.size)
  if (n,f) in [('window','nz'),('back','nz'),('front','pz'),('hall','nx')]:
   assert im.getpixel((d//2,d//2))[3]==0,file
  rgba=np.array(im)
  valid=rgba[:,:,3]>127
  if p=='dark':
   near.append((np.count_nonzero((np.max(rgba[:,:,:3],axis=2)<24)&valid),int(valid.sum())))
  cube[f]=np.array(im.resize((256,256),Image.Resampling.BOX),dtype='f')
 def border(k):
  ar=cube[k[:2]]
  edge={'R':ar[:,-1],'L':ar[:,0],'T':ar[0,:],'B':ar[-1,:]}[k[2]]
  return edge[::-1] if k.endswith('-') else edge
 scores=[float(abs(border(x)-border(y)).mean()) for x,y in edges]
 assert max(scores)<12,(n,p,scores)
 return round(np.mean(scores),2),round(max(scores),2),near
selected=[k for k in probes if k in sys.argv] or probes
near=[];errors=[]
for n in selected:
 for p in dims:
  mean,peak,black=check(n,p);print(n,p,mean,peak);near+=black;errors.append(mean)
files=[source/f'{n}_{p}_{f}.webp' for n,p,f in itertools.product(selected,dims,faces)]
size=sum(f.stat().st_size for f in files)
print(len(files),'faces',size,'bytes','mean edge difference',round(np.mean(errors),2),'near-black dark pixels',round(sum(x for x,y in near)/sum(y for x,y in near),4))
assert size<14000000
if 'publish' in sys.argv:
 for f in files:
  staged=work/('verified-'+f.name);shutil.copyfile(f,staged);staged.replace(a/'probe'/f.name)
for n in 'stand chair curtain coat close face far'.split():
 im=Image.open(a/('tenant_'+n+'.webp'));assert im.mode=='RGBA' and im.getchannel('A').getextrema()[0]==0 and im.height==(1400 if n=='face' else 1200)
for n in ('palm','footprints','chair'):
 im=Image.open(a/(n+'.webp'));assert im.mode=='RGBA' and im.getchannel('A').getextrema()[0]==0
assert Image.open(a/'photos.webp').size==(1600,800)
if len(selected)==7:
 report=[]
 for f in sorted(a.glob('*.webp')):
  im=Image.open(f);report.append(f'| {f.name} | {im.width} × {im.height} {im.mode} | {f.stat().st_size:,} |')
 print(*report,sep='\n')
 print('All assets',sum(f.stat().st_size for f in a.rglob('*') if f.is_file()))
