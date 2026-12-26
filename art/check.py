from pathlib import Path
import sys,json,struct,re
file=Path(sys.argv[1])
raw=file.read_bytes()
j=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
want=re.findall(r'`([A-Z][a-zA-Z]+)`',Path(__file__).with_name('..').resolve().joinpath('studio/TREATMENT.md').read_text().split('nodes:')[1].split('PBR')[0])
assert set(want)==set(n['name'] for n in j['nodes'])
tri=sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] for p in m['primitives'])
assert tri<150000 and len(raw)<7000000
print(len(raw),tri,'triangles',len(j['nodes']),'nodes', sum(len(m['primitives']) for m in j['meshes']),'primitives')
for n in j['nodes']:print(n['name'], *[round(i,4) for i in n.get('translation',[0]*3)])
for i in j.get('images',[]):print(i['name'],i['mimeType'])
assert len(want)==len(j['nodes'])==len(j['scenes'][0]['nodes'])
assert all(not any(k in n for k in ('rotation','scale','matrix','children')) for n in j['nodes'])
assert len(j['images'])==16 and all(i['mimeType']=='image/jpeg' and 'bufferView' in i for i in j['images'])
assert 'uri' not in j['buffers'][0]
byname={n['name']:n for n in j['nodes']}
for name,pos in dict(FrontDoor=(.45,0,0),BackDoor=(-1.65,0,-11),CellarDoor=(-.9,0,-4.15),FrontLock=(-.35,1.1,-.06),BackLock=(-.85,1.1,-10.94),CellarLock=(-.84,1.1,-4.95),WindowLatch=(1,1.09,-10.925),LampHall=(0,2.14,-3.6),LampKitchen=(0,2.14,-8.85)).items():
 assert all(abs(a-b)<1e-5 for a,b in zip(pos,byname[name]['translation'])),name
for name in ('CoatStand','CoatFigure','CurtainFeet','ChairFacing'):
 n=byname[name]
 assert not any(n.get('translation',[]))
 p=j['meshes'][n['mesh']]['primitives']
 assert abs(min(j['accessors'][k['attributes']['POSITION']]['min'][1] for k in p))<.01
print('Verified sibling transforms, texture embedding, hinge and lock pivots, bulb positions and Tenant floor contact')

for n in ('FrontPaint','BackPaint','CellarPaint','Brass','Ochre','Raincoat'):
 m=next(a for a in j['materials'] if a['name']==n)
 assert 'normalTexture' in m
 assert all(k in m['pbrMetallicRoughness'] for k in ('baseColorTexture','metallicRoughnessTexture'))
print('All six moving surface sets have albedo, normal and packed roughness/metallic maps')
