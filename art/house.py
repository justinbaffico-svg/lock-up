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
# Constant topology chamfers. Expand one rounded cube to fit each part.
bm=bmesh.new()
bmesh.ops.create_cube(bm,size=2)
bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.25,segments=1,affect='EDGES')
bm.verts.index_update()
corners=[tuple(v.co) for v in bm.verts]
polys=[tuple(v.index for v in f.verts) for f in bm.faces]
bm.free()
def box(x,y,z,w,h,d,m='Ivory',b=.005):
 if b>0:
  b=min(b,w*.45,h*.45,d*.45)
  add([tuple(a+math.copysign(s/2-(1-abs(q))*4*b,q) for a,s,q in zip((x,y,z),(w,h,d),v)) for v in corners],polys,m)
  return
 add([(x+i*w/2,y+j*h/2,z+k*d/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def span(x,X,y,Y,z,Z,m='Plaster'):
 box((x+X)/2,(y+Y)/2,(z+Z)/2,X-x,Y-y,Z-z,m,0)
colors=dict(Ivory='eae4d8',Plaster='d5c4a3',Runner='883d34',Brass='d8a049',Glass='bad4da',Walnut='643322',Lino='aaa08b',Lawn='243532',Wool='394244',Ochre='b7833f',Shade='ffcc8f',Porcelain='fcf7e9')
colors.update(Print='ffffff',Seafoam='819382',Slate='32302c',Tea='803d2d',Enamel='ded4b9',Olive='526639',Shadow='251f1b',Steel='b6bfc2',Trim='958771',Paper='f2e4cd',Led='b02717',FrostedGlass='c6dbd7',Tile='b6c4b4',Roof='403932',Gold='b58440')
def rings(rows,m,n=12,pleat=0,cap=True):
 v=[]
 for x,y,z,w,d in rows:
  for i in range(n):
   a=2*pi*i/n
   r=1+pleat*sin(a*9+.75*y)
   v.append((x+w*r*cos(a),y,z+d*r*sin(a)))
 bridge(v,m,n,cap)
def bridge(v,m,n,cap=True):
 k=len(v)-n
 f=[(j+i,j+i+n,j+n+(i+1)%n,j+(i+1)%n) for j in range(0,k,n) for i in range(n)]
 if cap:f.extend((tuple(range(n)),tuple(reversed(range(k,k+n)))))
 add(v,f,m)
def rod(a,b,r,m='Brass',n=10,end=None):
 a=Vector(a);b=Vector(b)
 rot=Vector((0,1,0)).rotation_difference((b-a).normalized())
 bridge([p+rot@Vector((rad*cos(i*2*pi/n),0,rad*sin(i*2*pi/n))) for p,rad in ((a,r),(b,end or r)) for i in range(n)],m,n)
def rail(path,r,m='Brass',n=10):
 for a,b in zip(path,path[1:]):rod(a,b,r,m,n)
def oval(x,y,z,w,h,d,m,n=12):
 rings([(x,y+h*sin(i*pi/6),z,w*cos(i*pi/6),d*cos(i*pi/6)) for i in (-2.9,-2,-1,0,1,2,2.9)],m,n)
def spindle(x,z,profile,m='Walnut',n=12):
 rings([(x,y,z,r,r) for y,r in profile],m,n)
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
for i in range(15):
 x=.9+i*.25
 y=(i+1)*.18
 span(x,x+.25,0,y-.03,-3.9,-2.5,'Walnut')
 box(x+.107,y-.017,-3.2,.286,.034,1.41,'Walnut')
 box(x+.109,y+.006,-3.2,.282,.01,.88,'Runner',0)
 box(x-.036,y-.011,-3.2,.008,.033,.88,'Runner',0)
for i in (-1,1):
 z=-3.2+i*.766
 box(2.87,2.65,z,3.9,5.3,.132,'Plaster',0)
 rail([(.93,.94,z-i*.132),(4.66,3.625,z-i*.132)],.036,'Walnut')
 for j in range(5):
  x=1.08+j*.78;y=1.04+j*.562
  rod((x,y-.09,z-i*.06),(x,y,z-i*.132),.015)
box(.96,3.87,-3.2,.12,2.74,1.547,'Plaster',0)
for i in (-1,1):
 box(5.38,3.95,-3.2+i*.76,1.22,2.5,.12,'Plaster',0)
 box(.878,1.199,-3.2+i*.721,.081,2.398,.089)
box(.877,2.448,-3.2,.086,.105,1.532)
box(5.3,2.65,-3.2,1.3,.1,1.4,'Walnut')
box(5.95,2.6,-3.2,.1,5.2,1.5,'Plaster')
box(3.4,5.22,-3.2,5,.1,1.52,'Plaster')
for z in (-4.05,-2.35):box(.961,1.25,z,.122,2.5,.3,'Plaster',0)
def trim(i,a,c):
 for x,y,w,h,m in [(.88,.071,.04,.142,'Ivory'),(.875,.141,.042,.021,'Ivory'),(.885,.912,.031,.046,'Ivory'),(.873,.934,.04,.012,'Ivory'),(.875,2.46,.05,.08,'Ivory'),(.86,2.48,.05,.04,'Ivory')]:
  box(x*i,y,(a+c)/2,w,h,c-a,m,.003)
group('WallPiece')
trim(1,-4.2,-2.2)
group('Hall')
for i,a,c in [(-1,-7,-5.11),(-1,-4.09,0),(1,-7,-4.2),(1,-2.2,0)]:trim(i,a,c)
for j,z in enumerate((-6.35,-5.55,-4.75,-1.25)):
 # small framed coastal landscapes with shadow edge, paper mat and muted hills
 box(.877,1.57,z,.046,.43,.34,'Walnut')
 box(.851,1.57,z,.009,.39,.30,'Paper',.001)
 box(.845,1.57,z,.006,.294,.212,'Print',0)
for i in (-1,1):box(i*.862,1.075,-6.93,.09,2.15,.18)
box(0,2.18,-6.93,1.81,.1,.18)
# Narrow cast radiator beneath the landscapes
box(.84,.45,-5.94,.115,.57,1.2,'Ivory')
for j in range(21): box(.772,.45,-6.49+j*.055,.047,.575,.03,'Enamel',.012)
for z in (-6.53,-5.35):rod((.827,0,z),(.827,.2,z),.016,'Steel')
group('HallSegment')
span(-.9,.9,-.1,0,-3.5,0,'Runner')
span(-.9,.9,2.5,2.6,-3.5,0)
for i in [-1,1]:
 box(i*.96,1.25,-1.75,.12,2.5,3.5,'Plaster')
 trim(i,-3.5,-2.26)
 trim(i,-1.24,0)
 box(i*.88,1.05,-1.75,.048,2.1,.9)
 for z in (-2.235,-1.265):box(i*.851,1.07,z,.08,2.14,.08)
 box(i*.851,2.145,-1.75,.08,.09,1.05)
 for j in (-1,1):
  for y,h in ((.52,.76),(1.56,.89)):
   box(i*.85,y,-1.75+j*.174,.03,h,.285,'Enamel')
   box(i*.84,y,-1.75+j*.174,.026,h-.05,.235)
 rod((i*.866,1,-1.409),(i*.77,1,-1.409),.023)
 oval(i*.763,1,-1.409,.035,.034,.034,'Brass')
group('Kitchen')
span(-2.2,2.2,-.1,0,-11,-7,'Lino')
span(-2.2,2.2,2.5,2.6,-11,-7)
for i in (-1,1):
 box(i*2.26,1.25,-9,.12,2.5,4.18,'Plaster')
 box(i*1.55,1.25,-6.94,1.3,2.5,.12,'Plaster')
span(-.9,.9,2.16,2.5,-7,-6.88)
for x,X,y,Y in [(-2.2,-1.65,0,2.5),(-1.65,-.75,2.1,2.5),(-.75,.2,0,2.5),(.2,1.8,0,1),(1.8,2.2,0,2.5),(.2,1.8,2.1,2.5)]: span(x,X,y,Y,-11.12,-11)
for i in [-1,1]:
 box(i*2.17,.062,-9,.06,.124,4)
 box(i*2.17,2.46,-9,.06,.08,4)
 box(i*1.55,.062,-7.025,1.3,.124,.05)
# cabinet fronts, recessed plinth and ceramic splashback
def cabinet(x,y,z,w,h,side=0):
 def panel(a,b,c,u,v,d,m):
  if side:box(x-side*c,y+b,z+side*a,d,v,u,m,.004)
  else:box(x+a,y+b,z+c,u,v,d,m,.004)
 panel(0,0,0,w,h,.036,'Seafoam')
 panel(0,0,.013,w-.11,h-.112,.021,'Tile')
 panel(0,h*.32 if y<1 else -h*.35,.035,.112,.023,.034,'Brass')
box(.852,.06,-10.76,2.676,.12,.477,'Shadow')
box(.852,.437,-10.722,2.68,.655,.538,'Wool')
for i in range(6):cabinet(-.271+i*.45,.48,-10.442,.443,.74)
for x,w in ((-.02,1.04),(1.744,.91)):box(x,.883,-10.693,w,.057,.616,'Slate')
for z in (-10.955,-10.425):box(.895,.883,z,.791,.058,.09,'Slate')
box(.895,.778,-10.69,.77,.02,.455,'Porcelain')
for i in (-1,1):
 box(.895+i*.38,.85,-10.69,.036,.157,.397,'Porcelain')
 box(.895,.85,-10.69+i*.212,.799,.158,.036,'Porcelain')
rod((.9,.788,-10.69),(.9,.792,-10.69),.048,'Steel',20)
# Keep tap clear of the rotating latch
rail([(.605,.91,-10.926),(.605,1.164,-10.926)]+[(.605,1.164+.094*sin(i*pi/10),-10.832-.094*cos(i*pi/10)) for i in range(1,11)]+[(.605,1.13,-10.738)],.014)
for x in (.537,.673):
 rod((x,.91,-10.924),(x,.984,-10.924),.02)
 rod((x-.032,.979,-10.924),(x+.032,.979,-10.924),.009)
for i in (-1,1):
 box(i*1.94,.472,-9.09,.51,.76,2.41,'Wool')
 box(i*1.98,.05,-9.09,.44,.1,2.41,'Shadow')
 box(i*1.9,.88,-9.09,.605,.058,2.465,'Slate')
 box(i*2.03,1.907,-9.09,.33,.74,2.415,'Seafoam')
 box(i*2.18,1.231,-9.09,.041,.645,2.412,'Tile')
 for j in range(5):
  z=-10.05+j*.48
  cabinet(i*1.671,.474,z,.472,.748,i)
  cabinet(i*1.854,1.91,z,.472,.724,i)
 for j in range(17):box(i*2.154,1.224,-10.29+j*.15,.012,.625,.004,'Ivory',0)
 for j in range(5):box(i*2.154,.921+j*.15,-9.09,.012,.004,2.405,'Ivory',0)
# fridge, letters and magnets; hob with enamel kettle
box(-1.892,.993,-7.49,.603,1.95,.722,'Enamel',.026)
for y,h in [(.356,.644),(1.294,1.212)]:
 box(-1.55,y,-7.49,.097,h,.7,'Ivory',.025)
 box(-1.474,y*.76+.21,-7.736,.06,.23,.035,'Steel')
for j,(z,y) in enumerate([(-7.37,1.48),(-7.59,1.24),(-7.6,1.72)]):
 box(-1.497,y,z,.012,.17,.123,'Paper',0)
 rod((-1.495,y+.06,z),(-1.477,y+.06,z),.021,['Tea','Gold','Seafoam'][j])
 for k in range(3):box(-1.488,y+.012-k*.022,z,.004,.005,.074,'Trim',0)
box(-1.887,.917,-8.663,.543,.025,.675,'Shadow')
for z in (-8.502,-8.824):
 for x in (-2.01,-1.761):rod((x,.931,z),(x,.937,z),.104,'Wool',16)
spindle(-1.837,-8.56,[(.932,.092),(.95,.108),(1.054,.095),(1.083,.062)],'Tea',20)
spindle(-1.837,-8.56,[(1.081,.066),(1.092,.064),(1.11,.017)],'Shadow')
rail([(-1.837,1.04,-8.56+s*.092) for s in [-1]]+[(-1.837,1.063+.132*sin(j*pi/10),-8.56-.094*cos(j*pi/10)) for j in range(11)]+[(-1.837,1.04,-8.468)],.012,'Shadow')
rod((-1.782,.984,-8.56),(-1.682,1.109,-8.56),.04,'Steel',10,.021)
# Ribbed tea towel draped across the counter lip
for j in range(15):
 x=.363+j*.012
 m='Tea' if j in (1,3,11,13) else 'Enamel'
 box(x,.916,-10.5,.012,.01,.256,m,0)
 box(x,.798,-10.364+.006*sin(j*1.25),.014,.244+.012*sin(j*1.25),.018,m,.003)
# Family crockery, tea tins, a small radio and trailing plant
for x,z,r,h in [(-.412,-10.76,.082,.223),(-.23,-10.78,.069,.174),(-.063,-10.78,.057,.156)]:
 spindle(x,z,[(.912,r*.95),(.92,r),(.902+h,r),(.918+h,r*.95)],'Enamel',16)
 spindle(x,z,[(.911+h,r*1.06),(.93+h,r*1.06),(.937+h,r*.91)],'Walnut',16)
 rod((x,.99,z+r-.01),(x,.99,z+r+.002),r*.44,'Gold')
for x,z in ((.222,-10.59),(1.72,-9.36)):
 spindle(x,z,[(.913,.038),(.92,.042),(1.016,.048),(1.017,.043),(.951,.038)],'Porcelain',16)
 rod((x,.956,z),(x,.96,z),.04,'Tea',16)
 rod((x,.977,z),(x,.989,z),.0475,'Gold',16)
 rail([(x-.038,.99,z),(x-.075,.993,z),(x-.074,.946,z),(x-.038,.941,z)],.007,'Porcelain')
box(1.975,1.005,-10.71,.294,.187,.121,'Walnut',.014)
box(1.974,1.007,-10.645,.266,.152,.012,'Shadow')
for j in range(8):box(1.933,.945+j*.017,-10.637,.16,.006,.007,'Trim',0)
for y in (.97,1.04):rod((2.064,y,-10.64),(2.064,y,-10.617),.027,'Gold')
spindle(1.587,-10.77,[(.91,.067),(1.06,.092),(1.063,.103),(1.088,.102)],'Tea',16)
for j in range(11):
 a=j*2.4
 x=1.587+.124*cos(a);z=-10.77+.119*sin(a);y=1.18+.075*sin(4*a)
 rod((1.587,1.08,-10.77),(x,y,z),.004,'Olive',6)
 rings([(x+.052*cos(a),y-.092,z+.032*sin(a),.004,.005),(x,y-.02,z,.041,.028),(x-.013*cos(a),y+.02,z,.021,.016)],'Olive',7)
# Window, hemmed curtains, latch strike
group('KitchenWindow',(1,1,-11))
box(1,1.55,-11.056,1.53,1.01,.007,'Glass',0)
for i in (-1,1):
 box(1+i*.765,1.55,-11.024,.072,1.1,.152)
 box(1+i*.798,1.55,-10.965,.046,1.18,.043,'Enamel')
 box(1+i*.724,1.55,-11,.017,.96,.04,'Trim')
 box(1,1.55+i*.516,-11.019,1.59,.071,.154)
 box(1,1.55+i*.476,-11.006,1.458,.016,.046,'Trim')
 x=1+i*.823
 for j in range(7):
  dx=(j-3)*.027
  rings([(x+dx,1.036+.012*sin(j),-10.882,.021,.03),(x+.74*dx,1.51,-10.873,.017,.028),(x+dx,2.182,-10.887,.021,.024)],'Gold' if j%3==0 else 'Tea',8)
box(1,.996,-11.01,1.818,.039,.119)
rod((.02,2.18,-10.89),(1.98,2.18,-10.89),.013,'Walnut')
box(1,1.065,-10.936,.134,.106,.017,'Brass')
rod((1,1.09,-10.95),(1,1.09,-10.92),.041,'Shadow',24)
group('WindowLatch',(1,1.09,-10.925))
rod((1,1.09,-10.934),(1,1.09,-10.893),.036,'Brass',24)
box(1,1.14,-10.885,.038,.132,.036,'Brass',.012)
box(1,1.19,-10.864,.019,.009,.006,'Ivory',.002)
for name,x,z,s in [('Front',0,0,-1),('Back',-1.2,-11,1),('Cellar',-.9,-4.6,0)]:
 def pt(u,y,v): return (x+s*u,y,z+s*v) if s else (x+v,y,z-u)
 def slab(u,y,v,w,h,d,m='Ivory',b=.005): box(*pt(u,y,v),w if s else d,h,d if s else w,m,b)
 group('Kitchen' if name=='Back' else 'Hall')
 for i in (-1,1):
  slab(i*.487,1.07,.035,.079,2.14,.072)
  slab(i*.46,1.07,.071,.024,2.14,.021,'Enamel')
  slab(i*.508,1.07,.071,.021,2.14,.018)
  slab(i*.451,1.05,-.05,.016,2.1,.11,'Walnut')
 slab(0,2.138,.035,1.054,.084,.068)
 slab(0,2.118,.069,1.014,.025,.023,'Enamel')
 slab(0,.009,-.017,.9,.018,.17,'Walnut')
 group(name+'Door',pt(-.45,0,0))
 def mould(a,y,w,h):
  for j in (-1,1):
   slab(a+j*w/2,y,.03,.026,h+.024,.023,'Enamel')
   slab(a,y+j*h/2,.03,w-.024,.026,.023,'Enamel')
   slab(a+j*(w/2-.018),y,.028,.011,h-.027,.014)
   slab(a,y+j*(h/2-.018),.028,w-.033,.011,.014)
 if s:
  lo,hi=(1.195,1.958) if s==-1 else (1.17,1.986)
  for i in (-1,1):slab(i*.382,1.053,0,.13,2.086,.05)
  slab(0,(lo+.01)/2,0,.636,lo-.01,.05)
  slab(0,(hi+2.096)/2,0,.636,2.096-hi,.05)
  slab(0,(lo+hi)/2,0,.637,hi-lo,.009,'FrostedGlass' if s<0 else 'Glass',0)
  mould(0,(lo+hi)/2,.651,hi-lo+.01)
  if s==-1:
   slab(0,.91,.04,.302,.086,.023,'Brass')
   slab(0,.909,.055,.263,.048,.013,'Shadow')
   slab(0,.92,.064,.255,.037,.011,'Brass')
 else:
  slab(0,1.053,0,.893,2.086,.05)
 for i in (-1,1):
  mould(i*.169,.46,.277,.67)
  if not s:mould(i*.169,1.496,.277,.954)
 for y in (.23,1.054,1.902):rod(pt(-.45,y-.055,.031),pt(-.45,y+.055,.031),.011,'Brass')
 def disc(y,r,a,b,m='Brass'):rod(pt(.35,y,a),pt(.35,y,b),r,m,24)
 disc(.934,.049,.023,.036)
 disc(.934,.021,.036,.095)
 slab(.292,.934,.097,.161,.035,.031,'Brass',.01)
 disc(1.1,.072,.025,.036,'Shadow')
 disc(1.1,.067,.035,.046)
 disc(1.1,.053,.045,.048,'Gold')
 disc(1.1,.041,.048,.051,'Shadow')
 for i in (-1,1):
  rod(pt(.35+.057*i,1.1,.043),pt(.35+.057*i,1.1,.049),.004,'Steel')
 group(name+'Lock',pt(.35,1.1,.06))
 disc(1.1,.038,.049,.067)
 slab(.35,1.1,.081,.043,.111,.042,'Brass',.011)
 slab(.35,1.136,.103,.019,.008,.005,'Ivory',.001)
group('AlarmPanel',(-.84,1.42,-.8))
box(-.85,1.42,-.8,.098,.261,.207,'Ivory',.016)
box(-.799,1.482,-.8,.011,.079,.166,'Shadow')
box(-.791,1.483,-.8,.008,.051,.132,'Seafoam')
for i in range(4):
 for j in range(3):box(-.792,1.413-.032*i,-.779-.042*(j-1),.023,.024,.034,'Trim' if i==3 else 'Enamel')
rod((-.805,1.402,-.868),(-.786,1.402,-.868),.009,'Led')
group('Hooks',(-.85,1.8,-1.6))
box(-.876,1.8,-1.6,.049,.156,1.1,'Walnut',.011)
for z in (-2.01,-1.805,-1.6,-1.395,-1.19):
 rod((-.862,1.807,z),(-.832,1.807,z),.035)
 rail([(-.841,1.803,z),(-.767,1.76,z),(-.737,1.812,z)],.011)
 oval(-.737,1.812,z,.017,.017,.017,'Brass',8)
def coat(worn):
 # tailored coat with flared hem, offset button fly, pockets and slack sleeves
 group('CoatFigure' if worn else 'YourCoat',(0,0,0) if worn else (-.74,1.8,-1.6))
 v0=len(g[1])
 y=1.53 if worn else 1.72
 rings([(0,y+dy,0,w,d) for dy,w,d in [(-.973,.234,.158),(-.92,.233,.163),(-.454,.174,.119),(-.2,.208,.14),(-.056,.228,.124),(.012,.126,.11),(.027,.083,.09)]],'Ochre',36,.064)
 for i in (-1,1):
  rings([(i*x,y+dy,z,r,r*.93) for x,dy,z,r in [(.243,-.696,.053,.059),(.246,-.639,.054,.07),(.249,-.361,.019,.062),(.213,-.103,0,.084),(.178,-.028,0,.07),(.115,.01,0,.034)]],'Ochre',12,.05)
  box(.119*i,y-.655,.132,.116,.138,.023,'Ochre')
  box(.119*i,y-.59,.151,.128,.037,.016,'Gold')
  rod((i*.11,y+.015,.082),(i*.017,y-.145,.147),.041,'Gold',7,.007)
 for j in range(5):
  z=[.148,.141,.122,.146,.157][j]
  rod((.013,y-.164-.15*j,z-.017),(.013,y-.164-.15*j,z+.009),.012,'Shadow')
 spindle(0,0,[(y-.012,.114),(y+.062,.131),(y+.086,.103)],'Gold')
 rod((0,y+.08,0),(0,y+.09,0),.091,'Shadow')
 if not worn:
  for k in range(v0,len(g[1])):
   x,z,h=g[1][k];g[1][k]=(-(z+1.6)*.86,(x-.74)*.74,h)
 else:
  for i in (-1,1):
   rod((i*.107,.051,0),(i*.099,.71,0),.05,'Wool',10,.073)
   oval(i*.107,.069,.047,.067,.067,.139,'Shadow')
  rings([(0,1.582,0,.085,.08),(0,1.73,-.02,.112,.136),(0,1.842,.018,.098,.105),(0,1.877,.026,.027,.04)],'Wool',16)
coat(False)
coat(True)
group('CoatStand')
spindle(0,0,[(.01,.201),(.033,.21),(.064,.176),(.082,.085),(.14,.053),(.277,.044),(.32,.061),(.37,.034),(1.37,.03),(1.471,.057),(1.57,.034),(1.787,.035),(1.821,.052),(1.85,.04)],'Walnut',16)
oval(0,1.89,0,.058,.082,.058,'Walnut')
for j in range(6):
 a=j*pi/3+.14
 def h(x,y):return (x*cos(a),y,x*sin(a))
 rail([h(.024,1.49),h(.124,1.543),h(.205,1.66),h(.224,1.77)],.018,'Walnut')
 oval(*h(.224,1.77),.026,.035,.026,'Walnut',8)
 rod(h(.018,1.615),h(.125,1.72),.012)
group('CurtainFeet')
for i in (-1,1):
 oval(.106*i,.044,.068,.066,.043,.132,'Enamel')
 rod((.106*i,.048,0),(.106*i,.264,0),.044,'Enamel')
rings([(0,.147,0,.354,.211),(.01,.198,.01,.347,.218),(-.025,.755,0,.298,.171),(.015,1.38,.02,.244,.192),(.01,1.68,0,.224,.169),(0,1.943,0,.254,.127)],'Enamel',54,.214)
for y,w,d in ((.185,.356,.225),(1.894,.258,.151)):
 rings([(0,y,0,w,d),(0,y+.018,0,w,d)],'Gold',54,.214)
rod((-.308,1.957,0),(.308,1.957,0),.015,'Walnut')
group('ChairFacing')
box(0,.442,0,.456,.067,.418,'Walnut',.017)
box(0,.484,0,.421,.045,.392,'Tea',.019)
for i in (-1,1):
 for j in (-1,1):
  rod((.209*i,.005,.201*j),(.177*i,.44,.154*j),.018,'Walnut',10,.031)
 rod((.179*i,.44,-.179),(.201*i,1.093,-.24),.026,'Walnut')
 rod((.196*i,.192,-.183),(.196*i,.192,.183),.015,'Walnut')
 oval(.201*i,1.106,-.24,.032,.044,.032,'Walnut')
for j in range(-2,3):
 rod((j*.057,.477,-.18),(j*.065,.997,-.235),.013,'Walnut')
box(0,1.008,-.234,.409,.116,.051,'Walnut',.018)
for name,z in [('LampHall',-3.6),('LampKitchen',-8.85)]:
 group(name,(0,2.14,z))
 spindle(0,z,[(2.19,.016),(2.252,.025),(2.256,.006),(2.441,.006),(2.454,.055),(2.5,.073)],'Brass')
 oval(0,2.14,z,.048,.058,.048,'Shade')
 # open shade, inner and outer surfaces
 r=.178 if name=='LampHall' else .218
 rings([(0,h,z,w,w) for h,w in [(2.037,r),(2.244,.109),(2.244,.105),(2.037,r-.004),(2.037,r)]],'Shade',32,0,False)
 for h,r1 in [(2.037,r),(2.237,.111)]:rings([(0,h+y,z,w,w) for y,w in [(0,r1+.004),(.01,r1+.004),(.01,r1-.005),(0,r1-.005),(0,r1+.004)]],'Gold',32,0,False)
group('Garden')
span(-6,6,-.19,-.08,-30,-11,'Lawn')
for i in (-1,1):
 box(i*5.86,.674,-20.5,.075,1.54,19,'Walnut',0)
 for j in range(11):box(i*5.81,.701,-11.1-1.88*j,.124,1.68,.123,'Walnut',0)
 box(i*5.79,1.344,-20.5,.073,.099,19,'Walnut',0)
box(0,.692,-30,11.71,1.54,.07,'Walnut',0)
for j in range(7):box(-5.82+1.94*j,.701,-29.96,.122,1.68,.14,'Walnut',0)
# lamp aligns to panorama, which supplies its glow
rod((2.14,-.12,-29.82),(2.14,6.14,-29.82),.049,'Wool')
rail([(2.14,6.14,-29.82),(2.08,6.29,-29.82),(1.59,6.41,-29.82)],.038,'Wool')
oval(1.52,6.372,-29.82,.202,.061,.123,'Gold')
group('HouseFront')
box(0,2.42,0,7.5,5.2,.32,'Plaster')
box(0,.219,0,7.61,.643,.38,'Walnut')
box(0,4.986,0,7.833,.208,.497,'Ivory')
add([(-3.8,5,z) for z in (-.164,.164)]+[(3.8,5,z) for z in (-.164,.164)]+[(0,7.09,z) for z in (-.164,.164)],[(0,4,2),(1,3,5),(0,2,3,1),(1,5,4,0),(2,4,5,3)],'Plaster')
for i in (-1,1):
 for z in (-.211,.211):
  rail([(0,7.15,z),(4.04*i,4.952,z)],.122,'Roof',8)
 rod((i*3.543,.012,-.211),(i*3.543,5,-.211),.047,'Wool')
box(2.644,6.117,0,.521,1.489,.413,'Walnut')
box(2.644,6.804,0,.619,.162,.535,'Roof')
for x in (2.51,2.78):rod((x,6.86,0),(x,7.192,0),.1,'Tea')
exec((root/'bakes.py').read_text())
materials={}
for name,hx in colors.items():
 m=materials[name]=bpy.data.materials.new(name)
 m.use_nodes=True
 sh=m.node_tree.nodes.get('Principled BSDF')
 sh.inputs['Base Color'].default_value=tuple((c/255)**2.2 for c in bytes.fromhex(hx))+(1,)
 sh.inputs['Roughness'].default_value={'Brass':.265,'Ivory':.304,'Slate':.34,'Tile':.29,'Steel':.24,'Lino':.45,'Walnut':.405,'Lawn':.49,'Porcelain':.23,'Glass':.17}.get(name,.76)
 if name in ('Brass','Steel'):sh.inputs['Metallic'].default_value=.58
 if 'Glass' in name:
  sh.inputs['Alpha'].default_value=.095 if name=='Glass' else .38
  m.surface_render_method='BLENDED'
 if name in bakes:
  texnode=m.node_tree.nodes.new('ShaderNodeTexImage')
  texnode.image=bakes[name][0]
  texnode.location=(-420,220)
  m.node_tree.links.new(texnode.outputs[0],sh.inputs['Base Color'])
  sh.inputs['Base Color'].default_value=(1,1,1,1)
for name,(o,v,f,ms) in groups.items():
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata(v,[],f)
 slots=list(dict.fromkeys(ms))
 for key in slots: mesh.materials.append(materials[key])
 mesh.polygons.foreach_set('material_index',[slots.index(k) for k in ms])
 uv=mesh.uv_layers.new(name='UVMap')
 for face in mesh.polygons:
  key=slots[face.material_index]
  if key in ('Ochre','Enamel','Wool','Gold','Walnut','Brass') and name in ('CoatFigure','YourCoat','CoatStand','ChairFacing','CurtainFeet') and len(face.vertices)==4 and abs(face.normal.z)<.89:
   face.use_smooth=True
  if key not in bakes:continue
  sx,sy=bakes[key][1]
  a,b,c=map(abs,face.normal)
  for idx in face.loop_indices:
   x,z,y=v[mesh.loops[idx].vertex_index]
   u,vv=(x,z) if c>=max(a,b) else ((z,y) if a>b else (x,y))
   if name=='Stairs' and key=='Runner':uv.data[idx].uv=((z-3.2)*.618+.5,(x+y)/sy)
   elif key=='Print':
    centre=min([-6.35,-5.55,-4.75,-1.25],key=lambda c:abs(c+u))
    col=[-6.35,-5.55,-4.75,-1.25].index(centre)
    uv.data[idx].uv=((.5-(u+centre)/.216+col%2)/2,(.5+(vv-1.57)/.297+col//2)/2)
   else:uv.data[idx].uv=(u/sx+.5,vv/sy)
 obj=bpy.data.objects.new(name,mesh)
 obj.location=o.x,-o.z,o.y
 bpy.context.scene.collection.objects.link(obj)
print(list(groups))
assert len(groups)==24
bpy.ops.export_scene.gltf(filepath=str(root/'candidate.glb'),export_format='GLB',export_yup=True,export_image_format='AUTO')
if '--publish' in sys.argv:
 assert (root/'candidate.glb').stat().st_size < 7000000
 (root/'candidate.glb').replace(root.parent/'assets/house.glb')
