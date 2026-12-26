from pathlib import Path
import bpy,math,os,sys,time
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parent
output=root.parent/'assets/probe'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
quick='quick' in args
def pos(p):
 x,y,z=p;return Vector((x,-z,y))
probes={'front':(.05,1.6,-1.1),'hall':(.1,1.6,-4.6),'sill':(0,1.6,-7.6),'back':(-1.12,1.6,-9.95),'window':(1,1.6,-9.98),'stairs':(.02,1.6,-3.1),'long':(0,1.6,-1.75)}
faces=dict(nz=(0,0,-1),px=(1,0,0),pz=(0,0,1),nx=(-1,0,0),py=(0,1,0),ny=(0,-1,0))
sizes={'dark':768,'lamp':1024,'torch':1280}
bpy.ops.wm.read_factory_settings(use_empty=True)
exec((root/'detail.py').read_text())
s=bpy.context.scene
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='METAL';prefs.refresh_devices()
for dev in prefs.devices:dev.use=dev.type=='METAL'
s.render.engine='CYCLES';s.cycles.device='GPU'
s.render.film_transparent=True
s.render.use_persistent_data=True
s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE'
s.cycles.samples=2 if quick else 12;s.cycles.max_bounces=2 if quick else 5
s.cycles.sample_clamp_indirect=2
s.render.resolution_percentage=100
s.render.image_settings.file_format='WEBP';s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=86
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Night')
s.world.use_nodes=True
world=s.world.node_tree.nodes['Background']
world.inputs[0].default_value=(.15,.35,.67,1)
def put(name,data,p):
 ob=bpy.data.objects.new(name,data);s.collection.objects.link(ob);ob.location=pos(p);return ob
cam=s.camera=put('Probe',bpy.data.cameras.new('Probe'),(0,0,0))
cam.data.lens=18;cam.data.clip_start=.01
obs=bpy.data.objects
for o in list(obs):
 if o.type!='MESH':continue
 n=o.name.split('.')[0]
 if n in ('CoatStand','CurtainFeet','ChairFacing','CoatFigure','Garden','HouseFront','WindowLatch','YourCoat') or n.endswith('Lock'):o.hide_render=True
 if n.endswith('Door'):o.visible_camera=False
for m in bpy.data.materials:
 if 'Glass' in m.name:
  t=m.node_tree;t.links.new(t.nodes.new('ShaderNodeBsdfTransparent').outputs[0],t.nodes.get('Material Output').inputs[0])
seg=[o for o in list(obs) if o.name.split('.')[0]=='HallSegment' and o.type=='MESH']
for j in (-3,-2,-1,1,2,3):
 for o in seg:
  ob=o.copy();s.collection.objects.link(ob);ob.location.y+=j*3.5
lights=[]
def lamp(mode,p,power,c,r=.06):
 l=bpy.data.lights.new(mode,'POINT');l.energy=power;l.color=c;l.shadow_soft_size=r
 ob=put(mode,l,p);lights.append((ob,mode));return ob
exec((root/'lighting.py').read_text())
def wanted(key,keys):return not set(args).intersection(keys) or key in args
for name,eye in probes.items():
 if not wanted(name,probes):continue
 for o in list(obs):
  if o.type!='MESH':continue
  n=o.name.split('.')[0]
  if name=='long':o.hide_render=n!='HallSegment'
  elif n=='HallSegment':o.hide_render=True
  elif n=='WallPiece':o.hide_render=name=='stairs'
  elif n=='Stairs':o.hide_render=name!='stairs'
 cam.location=pos(eye);torch.location=cam.location+pos((.06,-.04,0))
 for mode,size in sizes.items():
  if not wanted(mode,sizes):continue
  s.cycles.samples=3 if quick or 'review' in args else (20 if mode=='dark' else 12)
  for key,col,power in [('Led',(.03,1,.23,1),.65 if mode=='dark' else 0),('Shade',(1,.61,.32,1),1.2 if mode=='lamp' else 0)]:
   bs=materials[key].node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=col;bs.inputs['Emission Strength'].default_value=power
  world.inputs[1].default_value=.104 if mode=='dark' else 0
  for o,k in lights:o.hide_render=k!=('long'+mode if name=='long' and mode!='torch' else mode)
  for face,d in faces.items():
   if not wanted(face,faces):continue
   forward=pos(d);up=pos((0,0,d[1])) if d[1] else pos((0,1,0))
   cam.rotation_euler=Matrix((forward.cross(up),up,-forward)).transposed().to_euler()
   res=(256 if quick else 384 if 'review' in args else size)//(2 if d[1] else 1)
   s.render.resolution_x=s.render.resolution_y=res
   if 'save-scene' in args:
    s.render.filepath='//Inspection.webp'
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'work/LOCK-UP-Cycles.blend'),compress=True,copy=True)
    raise SystemExit(0)
   fn=f'{name}_{mode}_{face}.webp'
   if 'dishes' in args and face not in {'window':('ny','nz','nx'),'sill':('nz',),'back':('px','nx')}[name]:continue
   temp=root/'work'/('night' if 'night' in args else 'dishes' if 'dishes' in args else 'revised' if 'revised' in args else '')/fn
   temp.parent.mkdir(exist_ok=True)
   s.render.filepath=str(temp);bpy.ops.render.render(write_still=True)
   if quick:temp.replace(output/fn)
   print('DONE',fn,time.time(),flush=True)
