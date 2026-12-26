import subprocess,json,zipfile,hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
base=Path(__file__).resolve().parent/'downloads'
def get(url,file,md5=None):
 file.parent.mkdir(exist_ok=True,parents=True)
 if not file.exists():subprocess.run(['curl','--retry','2','-fsSL','-A','LOCKUP-artist/1.0',url,'-o',str(file)],check=True)
 if md5:assert hashlib.md5(file.read_bytes()).hexdigest()==md5,file
def ph(k):
 p=base/k;f=base/(k+'.json');get('https://api.polyhaven.com/files/'+k,f);a=json.loads(f.read_text())
 if k in ['pot_enamel_01','rubber_boots','wooden_bowl_01']:
  v=a['gltf']['2k']['gltf'];files={k+'.gltf':v,**v['include']}
 else:files={tag+'.jpg':a[tag]['2k']['jpg'] for tag in ('Diffuse','nor_gl','Rough')}
 for dest,v in files.items():get(v['url'],p/dest,v['md5'])
 print('checked',k,flush=True)
def acg(k):
 f=base/(k+'_2K-JPG.zip');get('https://ambientcg.com/get?file='+f.name,f)
 with zipfile.ZipFile(f) as z:
  for n in z.namelist():
   if n.endswith(('_Color.jpg','_NormalGL.jpg','_Roughness.jpg')):z.extract(n,base/k)
 print('checked',k,flush=True)
with ThreadPoolExecutor(5) as t:
 futures=[t.submit(ph,k) for k in 'rubber_boots pot_enamel_01 wooden_bowl_01 patterned_plaster_wall rough_linen dirty_carpet quatrefoil_jacquard_fabric grass_ground'.split()]+[t.submit(acg,k) for k in ('Fabric030','Metal032','Wood049')]
 for f in futures:f.result()
