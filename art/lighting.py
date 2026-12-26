# Render-only light paths. A patterned transparent filter breaks up the distant sodium light.
mesh=bpy.data.meshes.new('Runoff')
mesh.from_pydata([(-1.7,11.15,.99),(1.87,11.15,.99),(1.87,11.15,2.15),(-1.7,11.15,2.15)],[],[(0,1,2,3)])
uv=mesh.uv_layers.new()
for i,tex in enumerate([(0,0),(1.8,0),(1.8,1),(0,1)]):uv.data[i].uv=tex
cookie=put('Runoff',mesh,(0,0,0));cookie.visible_camera=False
filtermat=bpy.data.materials.new('Wet window');mesh.materials.append(filtermat);filtermat.use_nodes=True
tree=filtermat.node_tree
shader=tree.nodes.new('ShaderNodeBsdfTransparent')
tree.links.new(texture(root/'work/Runoff.jpg',True),shader.inputs[0]);tree.links.new(shader.outputs[0],tree.nodes.get('Material Output').inputs[0])
# Soft near field, slower falloff in deep space
torch=lamp('torch',(0,0,0),18,(.51,.745,1),.043)
torch.data.use_nodes=True;t=torch.data.node_tree
fall=t.nodes.new('ShaderNodeLightFalloff');fall.inputs[0].default_value=1;fall.inputs[1].default_value=.36
t.links.new(fall.outputs[1],t.nodes.get('Emission').inputs['Strength'])
for z,power in [(-3.6,17),(-8.85,8)]:
 lamp('lamp',(0,1.986,z),power,(1,.775,.577),.126)
lamp('dark',(1.92,3.01,-14.98),665,(1,.405,.117),.046)
lamp('dark',(-.74,2.77,2.8),51,(.19,.47,.66),.32)
lamp('dark',(-1.478,.695,-7.64),1.08,(.34,.73,.87),.085)
lamp('dark',(-.862,.039,-4.61),.58,(1,.49,.18),.037)
lamp('dark',(3.98,3.32,-3.22),4.8,(.22,.51,.71),.25)
lamp('dark',(-.793,1.41,-.861),.002,(.09,1,.39),.008)
# Faint grazing bounce from wet ground below the casement and front step
lamp('dark',(1.19,1.044,-10.948),.24,(1,.47,.18),.08)
lamp('dark',(.06,.087,-.15),.34,(.29,.59,.72),.08)
lamp('dark',(-.19,.12,-6.57),.46,(.23,.54,.7),.17)
# Narrow cold reflections, confined to a short reach at the glazing.
lamp('dark',(.84,1.91,-11.21),3.77,(.14,.48,.7),.32)
lamp('dark',(.09,1.65,.21),3.13,(.16,.49,.72),.26)
# Secondary spill from frosted pane, fridge and the crack at floor level.
def slit(mode,p,watts,length,c,direction,roll=0):
 l=bpy.data.lights.new(mode,'AREA');l.shape='RECTANGLE';l.size=length;l.size_y=.024;l.energy=watts;l.color=c
 ob=put(mode,l,p);ob.rotation_euler=pos(direction).to_track_quat('-Z','Y').to_euler()
 ob.rotation_euler.rotate_axis('Z',roll);lights.append((ob,mode))
slit('dark',(-.819,.033,-4.6),.87,.79,(.62,.405,.216),(1,-.1,0))
slit('dark',(-1.496,.688,-7.523),1.12,.56,(.245,.537,.677),(1,-.57,-.15))
slit('dark',(-.02,1.638,-.032),1.26,.51,(.152,.367,.536),(-.47,-.32,-1))
slit('dark',(-1.21,1.745,-10.964),1.4,.565,(.185,.42,.55),(.47,-.6,1))
for j in range(-3,4):
 lamp('longlamp',(0,2.23,-1.8+j*3.5),7,(.67,.72,.59),.1)
 slit('longdark',(-.804,.036,-1.72+j*3.5),1.81,.74,(.24,.52,.76),(1,-.16,0))
