"""Fit rounded cloth sections to the photographed silhouette, including the empty sleeves."""
import numpy as np
img=bpy.data.images.load(str(root/'tenant/peg.png'))
w,h=img.size;rgba=np.empty(w*h*4,dtype='f');img.pixels.foreach_get(rgba);rgba=rgba.reshape(h,w,4)
v=[];f=[];uvs=[]
n=32;count=76
for j in range(count+1):
 t=j/count;y=int(50+t*1454)
 mask=np.flatnonzero(rgba[y,:,3]>.61)
 left,right=mask[0]+2,mask[-1]-2
 for i in range(n):
  a=i*math.pi*2/n;u=left+(right-left)*(.5+.5*sin(a))
  # Use cloth folds for the depth profile. Keep a narrow neck against the hanger.
  thickness=.083*(.7+.3*sin(t*math.pi))*min(1,(1-t)*9+.086)
  folds=.01*sin(21*a+3*t)+.006*cos(15*a-4*t)
  x=(thickness+folds)*cos(a)+.012*sin(7*t)
  v.append((x,(u-518)*.000706,-1.04+1.04*t+.009*sin(9*a)*(1-t)**7))
  uvs.append((u/w,y/h))
  if j:
   k=(j-1)*n+i;l=(j-1)*n+(i+1)%n
   f.append((k,l,l+n,k+n))
f.extend([tuple(reversed(range(n))),tuple(range(n*count,n*(count+1)))])
o=bpy.data.objects['YourCoat'];mesh=bpy.data.meshes.new('Hanging coat');mesh.from_pydata(v,[],f);o.data=mesh
mat=bpy.data.materials.new('Raincoat');mat.use_nodes=True;tree=mat.node_tree;sh=tree.nodes.get('Principled BSDF');mesh.materials.append(mat)
bind(texture(work/'Peg.jpg'),'Base Color')
normal(texture(work/'Waxed-N.jpg',True),.7)
sep=tree.nodes.new('ShaderNodeSeparateColor');tree.links.new(texture(work/'Waxed-MR.jpg',True),sep.inputs[0]);bind(sep.outputs[1],'Roughness');bind(sep.outputs[2],'Metallic')
uv=mesh.uv_layers.new(name='UVMap')
for face in mesh.polygons:
 face.use_smooth=True
 for idx in face.loop_indices:uv.data[idx].uv=uvs[mesh.loops[idx].vertex_index]
