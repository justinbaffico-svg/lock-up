from pathlib import Path
import bpy,bmesh,math,sys,random
from math import sin,cos,pi
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
groups={}
def group(name,origin=(0,0,0)):
 global g
 g=groups.setdefault(name,[Vector(origin),[],[],[]])
def add(v,f,m):
 o,verts,faces,mats=g
 start=len(verts)
 for a in v:
  x,y,z=Vector(a)-o
  verts.append((x,-z,y))
 faces.extend(tuple(i+start for i in p) for p in f)
 mats.extend([m]*len(f))
def box(x,y,z,w,h,d,m='Ivory',b=.005):
 add([(x+i*w/2,y+j*h/2,z+k*d/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def span(x,X,y,Y,z,Z,m='Plaster'):
 box((x+X)/2,(y+Y)/2,(z+Z)/2,X-x,Y-y,Z-z,m,0)
colors=dict(Ivory='eae4d8',Plaster='d5c4a3',Runner='883d34',Brass='d8a049',Glass='bad4da',Walnut='643322',Lino='aaa08b',Lawn='243532',Wool='394244',Ochre='b7833f',Shade='ffcc8f',Porcelain='fcf7e9')
group('Hall')
span(-.9,.9,-.1,0,-7,0,'Runner')
span(-.9,.9,2.5,2.6,-7,0)
for i,a,c in [(-1,-7,-5.05),(-1,-4.15,0),(1,-7,-4.2),(1,-2.2,0)]:
 span(.96*i-.06,.96*i+.06,0,2.5,a,c)
span(-1.02,-.9,2.1,2.5,-5.05,-4.15)
for x,X,y in [(-1.02,-.45,0),(.45,1.02,0),(-.45,.45,2.1)]: span(x,X,y,2.5,0,.12)
group('WallPiece',(.96,0,-3.2))
span(.9,1.02,0,2.5,-4.2,-2.2)
group('Stairs',(.9,0,-3.2))
for i in range(15): span(.9+i*.25,1.15+i*.25,0,(i+1)*.18,-3.9,-2.5,'Walnut')
group('HallSegment')
span(-.9,.9,-.1,0,-3.5,0,'Runner')
span(-.9,.9,2.5,2.6,-3.5,0)
for i in [-1,1]:
 box(i*.96,1.25,-1.75,.12,2.5,3.5,'Plaster')
 box(i*.89,1.05,-1.75,.04,2.1,.9)
group('Kitchen')
span(-2.2,2.2,-.1,0,-11,-7,'Lino')
span(-2.2,2.2,2.5,2.6,-11,-7)
for i in (-1,1):
 box(i*2.26,1.25,-9,.12,2.5,4,'Plaster')
 box(i*1.55,1.25,-6.94,1.3,2.5,.12,'Plaster')
span(-.9,.9,2.16,2.5,-7,-6.88)
for x,X,y,Y in [(-2.2,-1.65,0,2.5),(-1.65,-.75,2.1,2.5),(-.75,.2,0,2.5),(.2,1.8,0,1),(1.8,2.2,0,2.5),(.2,1.8,2.1,2.5)]: span(x,X,y,Y,-11.12,-11)
box(.85,.44,-10.71,2.7,.88,.58)
group('KitchenWindow',(1,1,-11))
box(1,1.55,-11.04,1.6,1.1,.01,'Glass')
for x in (.235,1.765): box(x,1.55,-11,.07,1.1,.1)
for y in (1.035,2.065): box(1,y,-11,1.6,.07,.1)
group('WindowLatch',(1,1.09,-10.925))
box(1,1.09,-10.925,.045,.144,.045,'Brass')
for name,x,z,s in [('Front',0,0,-1),('Back',-1.2,-11,1),('Cellar',-.9,-4.6,0)]:
 def pt(u,y,v): return (x+s*u,y,z+s*v) if s else (x+v,y,z-u)
 def slab(u,y,v,w,h,d,m='Ivory',b=.005): box(*pt(u,y,v),w if s else d,h,d if s else w,m,b)
 group(name+'Door',pt(-.45,0,0))
 if s:
  for i in (-1,1): slab(i*.38,1.05,0,.14,2.1,.05)
  slab(0,.61,0,.62,1.22,.05)
  slab(0,2,0,.62,.2,.05)
  slab(0,1.56,0,.62,.68,.008,'Glass')
 else: slab(0,1.05,0,.9,2.1,.05)
 group(name+'Lock',pt(.35,1.1,.06))
 slab(.35,1.1,.06,.047,.108,.045,'Brass')
for name,p,size,m in [('AlarmPanel',(-.84,1.42,-.8),(.1,.24,.18),'Ivory'),('Hooks',(-.85,1.8,-1.6),(.08,.14,1.05),'Walnut'),('YourCoat',(-.74,1.8,-1.6),(.24,1,.44),'Ochre'),('LampHall',(0,2.14,-3.6),(.38,.23,.38),'Shade'),('LampKitchen',(0,2.14,-8.85),(.42,.22,.42),'Shade')]:
 group(name,p)
 box(p[0],p[1]-(.5 if name=='YourCoat' else 0),p[2],*size,m)
for name,w,h,m in [('CoatStand',.08,1.88,'Walnut'),('CurtainFeet',.56,1.98,'Ivory'),('ChairFacing',.45,.98,'Walnut'),('CoatFigure',.47,1.83,'Ochre')]:
 group(name)
 box(0,h/2,0,w,h,.35,m)
group('Garden')
span(-6,6,-.19,-.08,-30,-11,'Lawn')
box(0,.8,-30,12,1.8,.1,'Walnut')
group('HouseFront')
box(0,2.5,0,7,5,.3,'Plaster')
materials={}
for name,hx in colors.items():
 m=materials[name]=bpy.data.materials.new(name)
 m.use_nodes=True
 sh=m.node_tree.nodes.get('Principled BSDF')
 sh.inputs['Base Color'].default_value=tuple((c/255)**2.2 for c in bytes.fromhex(hx))+(1,)
 sh.inputs['Roughness'].default_value=.29 if name in ('Glass','Brass','Ivory') else .78
 if name=='Brass': sh.inputs['Metallic'].default_value=.67
 if name=='Glass':
  sh.inputs['Alpha'].default_value=.13
  m.surface_render_method='BLENDED'
for name,(o,v,f,ms) in groups.items():
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(v,[],f)
 slots=list(dict.fromkeys(ms))
 for key in slots: mesh.materials.append(materials[key])
 mesh.polygons.foreach_set('material_index',[slots.index(k) for k in ms])
 obj=bpy.data.objects.new(name,mesh)
 obj.location=o.x,-o.z,o.y
 bpy.context.scene.collection.objects.link(obj)
bpy.ops.export_scene.gltf(filepath=str(root/'candidate.glb'),export_format='GLB',export_yup=True,export_image_format='AUTO')
(root/'candidate.glb').replace(root/'blockout.glb')
