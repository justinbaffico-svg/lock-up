from pathlib import Path
import bpy,math,sys
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
file=root/'candidate.glb'
if not file.exists():file=root.parent/'assets/house.glb'
bpy.ops.import_scene.gltf(filepath=str(file))
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=5
s.cycles.max_bounces=3
s.cycles.use_denoising=True
s.render.resolution_percentage=100
s.render.resolution_x=850
s.render.resolution_y=576
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=92
s.world=bpy.data.worlds.new('BlueHour')
s.world.use_nodes=True
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.075,.14,.31,1)
for name in ['HallSegment','HouseFront','Stairs','CoatStand','CurtainFeet','ChairFacing','CoatFigure']:
 bpy.data.objects[name].hide_render=True
def pos(p):
 x,y,z=p;return Vector((x,-z,y))
def add(name,ob,p):
 obj=bpy.data.objects.new(name,ob)
 s.collection.objects.link(obj)
 obj.location=pos(p)
 return obj
def aim(o,p):o.rotation_euler=(pos(p)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(p,power,c,kind='POINT'):
 l=bpy.data.lights.new('light',kind)
 l.energy=power;l.color=c;l.shadow_soft_size=.13
 return add('light',l,p)
cam=s.camera=add('cam',bpy.data.cameras.new('cam'),(0,1.6,0))
cam.data.lens=20
light=lamp((0,0,0),72,(1,.89,.77),'SPOT')
light.data.spot_size=1.19
light.data.spot_blend=.91
light.data.shadow_soft_size=.043
for z in (-1.48,-4.4,-8.85):
 lamp((0,1.94,z),14,(.85,.76,.63) if z!=-8.85 else (.66,.74,1))
lamp((0,2.07,-12.31),115,(.32,.61,1))
for name,eye,target in [('hall',(-.12,1.6,-.65),(-.35,1.29,-4.6)),('kitchen',(.002,1.6,-7.49),(.07,1.31,-10.87)),('front',(.23,1.6,-2.36),(-.18,1.27,0)),('latch',(1.06,1.6,-9.97),(1,1.18,-10.94)),('stairs',(-.65,1.6,-3.21),(2.1,1.68,-3.2)),('tenants',(0,1.6,-7.86),(0,1,-10))]:
 if '--' in sys.argv and name not in sys.argv[sys.argv.index('--')+1:]:continue
 if name=='stairs':
  bpy.data.objects['WallPiece'].hide_render=True
  bpy.data.objects['Stairs'].hide_render=False
  lamp((4,4,-3.2),15,(.46,.52,1))
 if name=='tenants':
  for i,n in enumerate(['CoatStand','CurtainFeet','ChairFacing','CoatFigure']):
   o=bpy.data.objects[n]
   o.hide_render=False;o.location=pos(((i-1.5)*.795,0,-10))
  light.data.spot_size=2.05
 cam.location=pos(eye);aim(cam,target)
 light.location=cam.location+cam.rotation_euler.to_quaternion()@Vector((.114,-.175,-.018))
 aim(light,target)
 light.data.energy={'hall':85,'kitchen':53,'front':26,'latch':7,'tenants':45,'stairs':35}[name]
 s.render.filepath=str(root/(name+'-torch.jpg'))
 bpy.ops.render.render(write_still=True)
