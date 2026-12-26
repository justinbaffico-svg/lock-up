"""Wet turf plates, top edge by fence. Camera projects the full 12 x 19 m plot."""
from pathlib import Path
import bpy,random,math
from mathutils import Vector
r=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
p=bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type='METAL';p.refresh_devices()
for dev in p.devices:dev.use=dev.type=='METAL'
s.render.engine='CYCLES';s.cycles.device='GPU';s.cycles.samples=8;s.cycles.max_bounces=2;s.cycles.use_denoising=True
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.resolution_percentage=100;s.render.resolution_x=1200;s.render.resolution_y=1900
s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=80
def obj(data,pos):
 ob=bpy.data.objects.new(data.name,data);ob.location=pos;s.collection.objects.link(ob);return ob
s.camera=obj(bpy.data.cameras.new('Overhead'),(0,0,12));s.camera.data.type='ORTHO';s.camera.data.ortho_scale=19
bpy.ops.mesh.primitive_plane_add(size=19)
ground=bpy.context.object
m=bpy.data.materials.new('Wet grass');m.use_nodes=True;g=m.node_tree;sh=g.nodes.get('Principled BSDF');ground.data.materials.append(m)
def node(n):return g.nodes.new('ShaderNode'+n)
def link(a,b):g.links.new(a,b)
scale=node('VectorMath');scale.operation='SCALE';scale.inputs['Scale'].default_value=3.35;link(node('TexCoord').outputs['UV'],scale.inputs[0])
def scan(tag):
 t=node('TexImage');t.image=bpy.data.images.load(str(r/'downloads/grass_ground'/(tag+'.jpg')))
 if tag!='Diffuse':t.image.colorspace_settings.name='Non-Color'
 link(scale.outputs[0],t.inputs[0]);return t.outputs[0]
norm=node('NormalMap');link(scan('nor_gl'),norm.inputs['Color']);norm.inputs[0].default_value=1.6;link(norm.outputs[0],sh.inputs['Normal'])
mix=node('MixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.87;mix.inputs[2].default_value=(.23,.58,.35,1);link(scan('Diffuse'),mix.inputs[1]);link(mix.outputs[0],sh.inputs['Base Color'])
noise=node('TexNoise');noise.inputs['Scale'].default_value=11;noise.inputs['Detail'].default_value=7;noise.inputs['Roughness'].default_value=.68
ramp=node('ValToRGB');ramp.color_ramp.elements[0].position=.42;ramp.color_ramp.elements[1].position=.59;link(noise.outputs[0],ramp.inputs[0])
link(ramp.outputs[0],sh.inputs['Coat Weight']);sh.inputs['Coat Roughness'].default_value=.207
link(scan('Rough'),sh.inputs['Roughness'])
rng=random.Random(632814);v=[];f=[]
for j in range(36000):
 x=rng.uniform(-6,6);y=rng.uniform(-9.5,9.5)
 for i in range(4):
  xx=x+rng.uniform(-.027,.027);yy=y+rng.uniform(-.027,.027);k=len(v)
  v.extend([(xx,yy,.001),(xx+.008,yy+.003,.001),(xx+rng.uniform(-.064,.026),yy+rng.uniform(-.043,.048),rng.uniform(.018,.072))]);f.append((k,k+1,k+2))
mesh=bpy.data.meshes.new('Bent blades');mesh.from_pydata(v,[],f);obj(mesh,(0,0,0));blades=bpy.data.materials.new('Dew');blades.use_nodes=True;bs=blades.node_tree.nodes['Principled BSDF'];bs.inputs[0].default_value=(.041,.065,.032,1);bs.inputs['Roughness'].default_value=.32;mesh.materials.append(blades)
s.world=bpy.data.worlds.new('Cloud');s.world.use_nodes=True;sky=s.world.node_tree.nodes.get('Background')
light=obj(bpy.data.lights.new('Street','POINT'),(1.52,9.4,6.37));light.data.shadow_soft_size=.52
for name in ('lawn','lawn-dawn'):
 dawn=name.endswith('dawn')
 sky.inputs[0].default_value=(.57,.67,.84,1) if dawn else (.072,.161,.216,1);sky.inputs[1].default_value=.76 if dawn else .21
 light.data.energy=2500 if dawn else 680;light.data.color=(1,.64,.41) if dawn else (1,.45,.129)
 if dawn:light.location=(-4,10,6)
 s.render.filepath=str(r.parent/'assets'/(name+'.webp'));bpy.ops.render.render(write_still=True)
