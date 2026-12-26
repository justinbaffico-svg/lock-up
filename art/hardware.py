from pathlib import Path
import bpy,math
from mathutils import Vector
r=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(r/'work/projection.glb'))
s=bpy.context.scene
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='METAL';prefs.refresh_devices()
for dev in prefs.devices:dev.use=dev.type=='METAL'
s.render.engine='CYCLES';s.cycles.device='GPU';s.cycles.samples=10;s.cycles.max_bounces=4;s.cycles.use_denoising=True
s.render.resolution_percentage=100;s.render.resolution_x=570;s.render.resolution_y=640
s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Exterior');s.world.use_nodes=True;s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.11,.21,.31,1)
for o in s.objects:o.hide_render=o.name in ('Stairs','CoatFigure','HallSegment','Garden','CoatStand','ChairFacing','CurtainFeet','HouseFront')
def pos(x,y,z):return Vector((x,-z,y))
def put(d):
 o=bpy.data.objects.new(d.name,d);s.collection.objects.link(o);return o
cam=s.camera=put(bpy.data.cameras.new('Camera'));cam.data.lens=31
bulb=put(bpy.data.lights.new('Phone','POINT'));bulb.data.energy=10;bulb.data.color=(.66,.84,1);bulb.data.shadow_soft_size=.045
for n,eye,tgt in [('front',(-.15,1.3,-.59),(-.285,1.046,0)),('back',(-1.07,1.28,-10.38),(-.925,1.045,-11)),('cellar',(-.14,1.24,-4.725),(-.9,1.016,-4.87)),('coat',(.44,1.38,-1.81),(-.74,1.32,-1.6)),('window',(1,1.37,-10.34),(1,1.15,-11))]:
 cam.location=pos(*eye);cam.rotation_euler=(pos(*tgt)-cam.location).to_track_quat('-Z','Y').to_euler()
 bulb.location=cam.location+cam.rotation_euler.to_quaternion()@Vector((.105,-.096,-.025))
 s.render.filepath=str(r/'work'/('check-'+n+'.png'));bpy.ops.render.render(write_still=True)
