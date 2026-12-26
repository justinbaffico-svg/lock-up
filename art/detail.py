from pathlib import Path
import bpy,bmesh,math,sys,random
from math import sin,cos,pi
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
groups={}
proxy='proxy' in sys.argv
work=root/'work'
random.seed(732)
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
bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.25,segments=1 if proxy else 4,affect='EDGES')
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
colors.update(FrontPaint='ffffff',BackPaint='ffffff',CellarPaint='ffffff',Ceiling='c3bda6',Curtains='78604d',Towel='a09277',Drop='b5cdda',Mud='332919',Print='ffffff',Seafoam='505953',Slate='32302c',Tea='533528',Enamel='ded4b9',Olive='52432b',Shadow='251f1b',Steel='b6bfc2',Trim='958771',Paper='f2e4cd',Led='b02717',FrostedGlass='c6dbd7',Tile='68706a',Roof='403932',Gold='856e48')
def rings(rows,m,n=12,pleat=0,cap=True):
 v=[]
 if not proxy:n=max(36,n)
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
 if not proxy and r>.001:n=max(24,n)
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
span(-.9,.9,2.5,2.6,-7,0,'Ceiling')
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
span(-.9,.9,2.5,2.6,-3.5,0,'Ceiling')
for i in [-1,1]:
 box(i*.96,1.25,-1.75,.12,2.5,3.5,'Plaster',0)
 for x,y,w,h in [(.875,2.46,.05,.08),(.86,2.48,.05,.04)]:
  box(i*x,y,-1.75,w,h,1.022,'Ivory',.002)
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
span(-2.2,2.2,2.5,2.6,-11,-7,'Ceiling')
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
 b=h*.32 if y<1 else -h*.35
 for off in (-.043,.043):panel(off,b,.035,.011,.023,.029,'Brass')
 panel(0,b,.053,.106,.013,.014,'Brass')
 for sign in (-1,1):
  panel(sign*(w/2-.052),0,.023,.016,h-.086,.012,'Seafoam')
  panel(0,sign*(h/2-.05),.023,w-.085,.014,.012,'Seafoam')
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
 doorstart=len(g[3])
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
 for j in range(doorstart,len(g[3])):
  if g[3][j] in ('Ivory','Enamel'):g[3][j]=name+'Paint'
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
# Sewn fabric is a continuous surface. Use the same folds for the projection proxy.
def fabric(w,h,fn,mat):
 v=[fn(i/w,j/h) for j in range(h+1) for i in range(w+1)]
 f=[(k,k+1,k+w+2,k+w+1) for j in range(h) for i in range(w) for k in [j*(w+1)+i]]
 add(v,f,mat)
group('KitchenWindow')
for sign in (-1,1):
 def curtain(u,v):
  a=2*pi*(6*u+.11*sin(5*v+2*u)+.042*cos(9*v-8*u))
  reach=.241+.07*cos(5*v)+.074*v
  return (1+sign*(.945-reach*u+.009*sin(7*v+u*5)),1.026+1.136*v+.01*cos(a)*(1-v),-10.854+.042*cos(a)+.011*cos(2*a)+.032*sin(4*v))
 fabric(42 if proxy else 180,12 if proxy else 65,curtain,'Curtains')
 oval(1+sign*.987,2.18,-10.89,.028,.024,.024,'Walnut')
 for j in range(7):
  x=1+sign*(.945-.333*j/6)
  rail([(x,2.18+.025*sin(i*pi/9),-10.89+.025*cos(i*pi/9)) for i in range(-3,13)],.003,'Brass',6) if not proxy else None
group('Kitchen')
def towel(u,v):
 a=u*19+.53*cos(4*v+3*u);q=.61*v
 return (.252+u*.222+.007*sin(8*v),.924-min(.024,q)*.2-max(0,q-.238)+.009*sin(a)+.014*sin(13*u)*v,-10.605+min(q,.24)+.017*sin(a)*v+.009*sin(v*6+u))
fabric(26 if proxy else 72,16 if proxy else 84,towel,'Towel')
if not proxy:
 for off in (.103,.131,.839,.867):
  def hem(u,v):
   x,y,z=towel(off+u*.014,v)
   return x,y+.001,z+.001
  fabric(2,84,hem,'Tea')
# Tap bead, fine aerator, strainer and water rings
for y,r in ((1.148,.018),(1.135,.019),(.92,.032),(.939,.024)):
 rod((.605,y,-10.738 if y>1 else -10.926),(.605,y+.009,-10.738 if y>1 else -10.926),r,'Brass',18)
rings([(.605,h,-10.738,r,r) for h,r in [(1.103,.001),(1.106,.006),(1.11,.007),(1.117,.004),(1.13,.001)]],'Drop',16)
for i in range(7):
 a=i*2*pi/7
 rod((.9+.029*cos(a),.792,-10.69+.029*sin(a)),(.9+.029*cos(a),.793,-10.69+.029*sin(a)),.006,'Shadow')
for x,z,y,r in [(1.36,-10.63,.916,.123),(1.12,-10.7,.798,.119),(-1.836,-9.86,.913,.118)]:
 for j in range(3):
  spindle(x+.003*j,z,[(y+.016*j+t,r*q) for t,q in [(0,.45),(.004,.55),(.023,.98),(.027,1),(.03,.99),(.026,.85),(.011,.52),(.01,.002)]],'Porcelain',20)
  rings([(x+.003*j,y+.016*j+h,z,r*k,r*k) for h,k in [(.024,.992),(.026,1.001)]],'Seafoam',20,0,False)
  if not proxy:
   rings([(x+.003*j,y+.016*j+h,z,r*k,r*k) for h,k in [(.0252,.82),(.0245,.806)]],'Seafoam',40,0,False)
for j in range(3):
 x=.744+j*.042
 rod((x,.802,-10.55),(x+.015,.84,-10.757),.005,'Steel')
 oval(x+.015,.84,-10.77,.016,.005,.027,'Steel')
# Wilted leaves and bent stems
for j in range(17):
 a=j*2.399;h=random.uniform(.105,.304);R=random.uniform(.05,.186)
 def stem(t):return 1.587+R*t*cos(a),1.084+h*(1.65*t-.78*t*t),-10.748+R*t*sin(a)
 rail([stem(t/4) for t in range(5)],.0025,'Olive',5)
 x0,y0,z0=stem(1)
 def leaf(u,v):
  w=(u-.5)*.060*sin(pi*v)
  return (x0+.057*v*cos(a)+w*sin(a),y0-.125*v**1.7+.012*sin(pi*u)+.004*sin(v*9),z0+.049*v*sin(a)-w*cos(a))
 fabric(3 if proxy else 7,5 if proxy else 18,leaf,'Olive' if j%3 else 'Mud')
spindle(1.587,-10.77,[(1.079,.097),(1.085,.097)],'Mud')
# Clock on the kitchen partition beside the hall. Index marks only.
for dep,r,m in [(-7.032,.194,'Walnut'),(-7.058,.178,'Brass'),(-7.062,.17,'Paper')]:
 rod((1.405,1.722,-7.006),(1.405,1.722,dep),r,m,56)
for j in range(12):
 a=j*pi/6
 def tick(r):return (1.405+r*sin(a),1.722+r*cos(a),-7.066)
 rod(tick(.126),tick(.151),.004,'Shadow',6)
for a,l in ((.33,.103),(2.74,.134)):rod((1.405,1.722,-7.071),(1.405+l*sin(a),1.722+l*cos(a),-7.071),.005,'Shadow')
# Mail and a rubber-backed doormat
group('Hall')
box(0,.009,-.36,.838,.016,.52,'Mud')
for j,(x,z,a) in enumerate([(-.18,-.32,.25),(-.106,-.428,-.31),(.139,-.233,.415)]):
 def post(u,v,y):return x+u*cos(a)+v*sin(a),.019+.004*j+y,z-u*sin(a)+v*cos(a)
 add([post(u,v,0) for u,v in [(-.113,-.057),(-.113,.057),(.113,.057),(.113,-.057)]],[(0,1,2,3)],'Paper' if j else 'Trim')
 for u in (-.113,.113):rod(post(u,-.057,.0005),post(0,.015,.0005),.0007,'Trim',5)
# Hall runner edging, fine gilding and a dark recessed picture rail
for groupname,length in [('Hall',7),('HallSegment',3.5)]:
 group(groupname)
 for sign in (-1,1):
  box(sign*.511,.003,-length/2,.014,.007,length,'Tea')
  box(sign*.684,.002,-length/2,.325,.005,length,'Walnut',0)
group('Hall')
# Complete the cornice over the cellar opening, continuous to the corner.
for x,y,w,h in [(-.875,2.46,.05,.08),(-.86,2.48,.05,.04)]:
 box(x,y,-4.6,w,h,1.021,'Ivory',.002)
for z in (-6.35,-5.55,-4.75,-1.25):
 for i in (-1,1):
  box(.842,1.57+.192*i,z,.009,.008,.303,'Gold',.002)
  box(.842,1.57,z+.15*i,.009,.388,.008,'Gold',.002)
# Cabinet toe kicks, rounded sink apron and wall trim
group('Kitchen')
box(.895,.832,-10.401,.8,.192,.075,'Porcelain',.032)
for sign in (-1,1):box(.895+sign*.39,.926,-10.685,.028,.016,.538,'Porcelain',.006)
for i in (-1,1):
 for j in range(5):
  z=-10.05+.48*j
  box(i*1.884,1.51,z,.12,.045,.479,'Seafoam')
  box(i*1.897,2.298,z,.147,.053,.479,'Seafoam')
# Fine details, outside the projection silhouette
if not proxy:
 for j in range(395):
  x=random.uniform(-.492,2.106);z=random.uniform(-10.959,-10.41)
  if .48<x<1.3:continue
  r=random.uniform(.0009,.0055)
  oval(x,.912,z,r*1.4,r*.3,r,'Drop',7)
 for j in range(3500):
  x=random.choice((-1,1))*random.uniform(.25,.503);z=random.uniform(-6.96,-.65)
  rod((x,0,z),(x+.002,random.uniform(.001,.007),z-.001),.00075,'Tea',3,.00015)
# Pleated shades with individual stitched ribs and dark bottom wire
for k,z,r in [('LampHall',-3.6,.178),('LampKitchen',-8.85,.218)]:
 group(k)
 for j in range(48):
  a=j*math.pi/24
  rod(((r+.001)*cos(a),2.049,z+(r+.001)*sin(a)),(.113*cos(a),2.233,z+.113*sin(a)),.00155,'Trim',5)
group('HallSegment')
spindle(0,-1.8,[(2.418,.126),(2.429,.146),(2.46,.142),(2.48,.127),(2.5,.128)],'Brass',24)
oval(0,2.416,-1.8,.121,.056,.121,'Shade',24)
materials={}; scales={}
def texture(path,non=False):
 t=tree.nodes.new('ShaderNodeTexImage')
 t.image=bpy.data.images.load(str(path),check_existing=True)
 if non:t.image.colorspace_settings.name='Non-Color'
 return t.outputs[0]
def bind(source,socket):tree.links.new(source,sh.inputs[socket])
def normal(source,strength):
 t=tree.nodes.new('ShaderNodeNormalMap');t.inputs['Strength'].default_value=strength;tree.links.new(source,t.inputs['Color']);bind(t.outputs[0],'Normal')
def maps(n,scale,strength=1):
 scales[name]=scale
 bind(texture(work/(n+'.jpg')),'Base Color');normal(texture(work/(n+'-N.jpg'),True),strength)
 split=tree.nodes.new('ShaderNodeSeparateColor');tree.links.new(texture(work/(n+'-MR.jpg'),True),split.inputs[0]);bind(split.outputs[1],'Roughness');bind(split.outputs[2],'Metallic')
def linen(n,strength):
 normal(texture(root/'downloads'/n/'nor_gl.jpg',True),strength)
for name,hx in colors.items():
 m=materials[name]=bpy.data.materials.new(name);m.use_nodes=True;tree=m.node_tree;sh=tree.nodes.get('Principled BSDF')
 sh.inputs['Base Color'].default_value=tuple((c/255)**2.2 for c in bytes.fromhex(hx))+(1,)
 sh.inputs['Roughness'].default_value={'Ivory':.31,'Enamel':.34,'Slate':.24,'Tile':.34,'Steel':.26,'Lino':.36,'Walnut':.405,'Porcelain':.19,'Glass':.16,'Drop':.075,'Gold':.31,'Print':.28,'Seafoam':.42}.get(name,.73)
 if name in ('Gold','Steel'):sh.inputs['Metallic'].default_value=.74
 if 'Glass' in name:
  sh.inputs['Alpha'].default_value=.095 if name=='Glass' else .38;m.surface_render_method='BLENDED'
 if name=='Porcelain':sh.inputs['Coat Weight'].default_value=.35
 if name=='Drop' and not proxy:sh.inputs['Transmission Weight'].default_value=.82;sh.inputs['IOR'].default_value=1.333
 if name=='Shade':sh.inputs['Base Color'].default_value=(.29,.233,.18,1)
 if name=='Led':sh.inputs['Base Color'].default_value=(.006,.18,.04,1)
 if name=='Brass':sh.inputs['Coat Weight'].default_value=.18;maps('Alloy',(.19,.19))
 if name=='Ochre':maps('Waxed',(.48,.48))
 if name.endswith('Paint'):maps(name[:-5],(.9,2.1))
 if not proxy:
  if name in ('Ivory','Enamel'):maps('Paint',(1.02,1.47),.68)
  if name=='Plaster':maps('Relief',(2.5,2.5),.79)
  if name=='Ceiling':bind(texture(work/'Distemper.jpg'),'Base Color');scales[name]=(3.5,3.5);linen('rough_linen',.32)
  if name in ('Seafoam','Tile'):bind(texture(work/'Cabinet.jpg'),'Base Color')
  if name=='Print':bind(texture(root/'snapshots.png'),'Base Color');scales[name]=(1,1)
  if name=='Runner':bind(texture(work/'Axminster.jpg'),'Base Color');linen('dirty_carpet',.98);scales[name]=(1.8,1.75)
  if name in ('Walnut','Lino','Slate'):
   bind(texture(root/(name+'.jpg')),'Base Color');scales[name]={'Walnut':(.49,1.65),'Lino':(1.6,1.6),'Slate':(.52,.52)}[name]
   if name=='Lino':scales[name]=(2.35,2.35)
   if name=='Walnut':normal(texture(root/'downloads/Wood049/Wood049_2K-JPG_NormalGL.jpg',True),.42)
  if name in ('Seafoam','Tile','Lino','Slate','Porcelain','Tea','Steel','Gold'):
   sep=tree.nodes.new('ShaderNodeSeparateColor');tree.links.new(texture(work/'Paint-MR.jpg',True),sep.inputs[0]);bind(sep.outputs[1],'Roughness')
   normal(texture(work/'Paint-N.jpg',True),.55);scales[name]=(.46,.71)
  if name in ('Towel','Curtains','Mud','Shade','Paper'):
   linen({'Curtains':'quatrefoil_jacquard_fabric','Mud':'dirty_carpet'}.get(name,'rough_linen'),1.22)
   scales[name]=(.37,.52)
   if name=='Curtains':
    t=tree.nodes.new('ShaderNodeMixRGB');t.blend_type='MULTIPLY';t.inputs[0].default_value=.68
    t.inputs[1].default_value=(.36,.23,.14,1)
    tree.links.new(texture(root/'downloads/quatrefoil_jacquard_fabric/Diffuse.jpg'),t.inputs[2]);bind(t.outputs[0],'Base Color')
for name,(o,v,f,ms) in groups.items():
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],f)
 slots=list(dict.fromkeys(ms))
 for key in slots:mesh.materials.append(materials[key])
 mesh.polygons.foreach_set('material_index',[slots.index(k) for k in ms])
 uv=mesh.uv_layers.new(name='UVMap')
 for face in mesh.polygons:
  key=slots[face.material_index]
  if key in ('Ochre','Brass','Enamel','Gold','Wool','Curtains','Towel','Drop','Porcelain','Olive') and len(face.vertices)==4 and abs(face.normal.z)<.91:face.use_smooth=True
  if key not in scales:continue
  sx,sy=scales[key];a,b,c=map(abs,face.normal)
  for idx in face.loop_indices:
   x,z,y=v[mesh.loops[idx].vertex_index];x+=o.x;z-=o.z;y+=o.y
   u,vv=(x,z) if c>=max(a,b) else ((z,y) if a>b else (x,y))
   if name=='Stairs' and key=='Runner':t=((z-3.2)*.618+.5,(x+y)/sy)
   elif key=='Print':
    locs=[-6.35,-5.55,-4.75,-1.25];centre=min(locs,key=lambda c:abs(c+u));col=locs.index(centre)
    t=((.5-(u+centre)/.216+col%2)/2,(.5+(vv-1.57)/.297+col//2)/2)
   elif key.endswith('Paint'):
    t=(({'FrontDoor':-x,'BackDoor':x+1.2,'CellarDoor':z-4.6}[name])/.9+.5,y/2.1)
   elif key=='Plaster':t=(u/sx+(.91 if x<0 else .23),y/2.5)
   elif key in ('Tile','Seafoam'):
    if abs(x)>1.51 and z<10.37:t=((z-7.89)/.48,(y-.1)/.748 if y<1 else (2.272-y)/.724)
    else:t=((x+.496)/.45,(y-.11)/.74)
   elif key=='Curtains':t=(x/sx,y/sy)
   else:t=(u/sx+.5,vv/sy)
   uv.data[idx].uv=t
 obj=bpy.data.objects.new(name,mesh);obj.location=o.x,-o.z,o.y;bpy.context.scene.collection.objects.link(obj)
# Imported CC0 hero props. Join simplified silhouettes to their parent before export.
for k in ('rubber_boots','pot_enamel_01','wooden_bowl_01'):
 bpy.ops.object.select_all(action='DESELECT')
 bpy.ops.import_scene.gltf(filepath=str(root/'downloads'/k/(k+'.gltf')))
 for obj in list(bpy.context.selected_objects):
  if obj.type!='MESH':continue
  if k=='rubber_boots':
   if not 'dirt' in obj.name:bpy.data.objects.remove(obj,do_unlink=True);continue
   left=obj.name.endswith('_l');obj.location=(-.661,1.48 if left else 1.61,.005);obj.rotation_euler.z=1.34 if left else 1.71
  elif k=='pot_enamel_01':obj.location=(-1.88,9.22,.911);obj.rotation_euler.z=.47
  else:obj.location=(1.9,8.59,.912)
  if proxy:
   target=bpy.data.objects['Hall' if k=='rubber_boots' else 'Kitchen']
   obj.data.materials.clear();obj.data.materials.append(materials[{'rubber_boots':'Shadow','pot_enamel_01':'Enamel','wooden_bowl_01':'Walnut'}[k]])
   bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
   mod=obj.modifiers.new('Proxy','DECIMATE');mod.ratio=.048;bpy.ops.object.modifier_apply(modifier=mod.name)
   target.select_set(True);bpy.context.view_layer.objects.active=target;bpy.ops.object.join()
if proxy:
 exec((root/'coatmesh.py').read_text())
 bpy.ops.export_scene.gltf(filepath=str(work/'projection.glb'),export_format='GLB',export_yup=True,export_image_format='AUTO')
