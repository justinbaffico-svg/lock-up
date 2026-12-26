from pathlib import Path
from PIL import Image,ImageDraw
import sys
r=Path(__file__).resolve().parent
d=r.parent/'assets/probe'
if 'test' in sys.argv:d=r/'work'
views=dict(front='pz',hall='nz',stairs='px',sill='nz',back='nz',window='nz',long='nz')
for face in (['main'] if 'all' not in sys.argv else ['main','nz','px','pz','nx','py','ny']):
 w=350 if face=='main' else 258
 title=Image.open(r.parent/'assets/title.webp').convert('RGB');title.thumbnail((w,w))
 out=Image.new('RGB',(w*(3 if face=='main' else 4),7*(w+18)),(15,18,20));t=ImageDraw.Draw(out)
 for j,(n,f) in enumerate(views.items()):
  if face!='main':out.paste(title,(w*3+(w-title.width)//2,j*(w+18)))
  for k,p in enumerate(('lamp','dark','torch')):
   path=d/f"{n}_{p}_{f if face=='main' else face}.webp"
   if not path.exists():continue
   im=Image.open(path).convert('RGBA').resize((w,w),Image.Resampling.LANCZOS)
   xy=(w*k,j*(w+18));out.paste(im,xy,im);t.text((xy[0]+4,xy[1]+w+1),path.stem)
 out.save(r/'work'/f'{face}.png')
 if face=='main':out.save(r/'probes-3x7.jpg',quality=94,subsampling=0)
