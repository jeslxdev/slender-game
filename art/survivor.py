"""Blender 5.3. Run from the repository root with -b --factory-startup -P art/survivor.py."""
import bpy, sys
from pathlib import Path
from math import exp, sin, cos, pi
root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root/'art'))
from kit import (ball, rows, tube, fuse, sculpt, reduce, smooth, pack, write,
                 from_object, linear, occlusion, rounded, keep, save)

bpy.ops.wm.read_factory_settings(use_empty=True)
assets = {}
groups = {}
def export(name, parts, bones=None, precision=.00001):
    for part, ao in zip(parts, occlusion(parts, .07 if name != 'sweater' else .18, 20)):
        part.color = [[v*(.37+.63*k) for v in c] for c,k in zip(part.color,ao)]
    assets[name] = pack(parts, colors=True, skin=bones, unit=precision)
    groups[name] = parts

def paint(ob, color, sharp=44):
    return from_object(ob, sharp).paint(lambda p,n: linear(color))

def curve(points, radii, color, axis=(0,0,1), sides=8):
    return paint(tube(points,radii,sides,axis),color,77)

def fall(x,y,w,h):
    return exp(-(x/w)**2-(y/h)**2)

# A continuous forehead, cheek, jaw and neck. Model faces -Z.
skin=0xc58a69
face = [rows([
    (-.238,.067,.072,0,.033),(-.159,.054,.058,0,.035),(-.103,.051,.054,0,.026),
    (-.066,.058,.059,0,.023),(-.04,.057,.054,0,.019)]),
    rows([(-.123,.021,.024,0,-.056),(-.116,.036,.046,0,-.041),
          (-.102,.051,.063,0,-.026),(-.083,.066,.083,0,-.003),
          (-.057,.071,.091,0,.004),(-.029,.079,.097,0,.006),
          (-.008,.081,.096,0,.009),(.023,.079,.102,0,.008),
          (.061,.079,.103,0,.012),(.087,.07,.088,0,.016),
          (.107,.047,.065,0,.017),(.117,.016,.03,0,.017)],48,.86),
    rows([(-.05,.005,.009,0,-.09),(-.042,.014,.019,0,-.096),
          (-.034,.013,.021,0,-.098),(-.022,.009,.018,0,-.094),
          (.017,.01,.012,0,-.086)])]
for s in (-1,1):
    face += [ball((s*.079,-.018,.006),(.013,.033,.019)),
             ball((s*.012,-.041,-.098),(.009,.007,.009))]
head=fuse(face,"Pele",.0025,4)
def anatomy(p,n):
    x,y,z=p
    return smooth(-.04,-.08,z)*(
        -.008*fall(abs(x)-.033,y+.004,.022,.012)
        +.006*fall(abs(x)-.039,y+.023,.021,.012)
        +.005*fall(abs(x)-.03,y-.014,.03,.007)
        +.004*fall(x,y+.069,.027,.012)
        +.003*fall(x,y+.104,.022,.012))
sculpt(head,anatomy)
def tone(p,n):
    x,y,z=p
    stubble=smooth(-.054,-.092,y+.5*abs(x)*-1)*smooth(.025,-.035,z)*smooth(-.145,-.115,y)
    shade=1-.33*fall(abs(x)-.032,y+.006,.023,.014)-.15*fall(x,y+.049,.022,.008)
    return [v*shade*(1-stubble*t) for v,t in zip(linear(skin),(.57,.48,.35))]
portrait=[reduce(head,3900).paint(tone)]
for s in (-1,1):
    def eye(path):
        return [(s*x,y,z) for x,y,z in path]
    # Recessed almond-shaped lids, iris, pupil and an upper lash line.
    portrait += [
      curve(eye([(.016,-.005,-.084),(.024,-.004,-.085),(.032,-.003,-.084),
                 (.041,-.003,-.081),(.048,-.004,-.077)]),
            [.001,.0038,.005,.004,.0006],0xd0b49b),
      paint(ball((s*.031,-.003,-.0881),(.0045,.005,.0016),segments=12),0x37251c),
      paint(ball((s*.031,-.003,-.0894),(.0026,.003,.0009),segments=10),0x100e0d),
      paint(ball((s*.031-.0013,-.0017,-.0902),.00085,segments=8),0xffe9d3),
      curve(eye([(.015,-.005,-.086),(.025,.001,-.089),(.034,.002,-.089),
                 (.044,0,-.085),(.05,-.004,-.079)]),[.0005,.0016,.0017,.0014,.0004],0x452722),
      curve(eye([(.012,.012,-.098),(.021,.013,-.098),(.034,.016,-.094),
                 (.046,.017,-.088),(.057,.011,-.078)]),[.0015,.004,.0043,.003,.0005],0x39251e),
      paint(ball((s*.011,-.045,-.105),(.005,.002,.003),segments=10),0x67382b),
      paint(ball((s*.087,-.016,-.005),(.004,.017,.005),segments=12),0x995743)]
for y,z,r,c in [(-.064,-.091,.0034,0x95534a),(-.071,-.091,.0042,0xb16a58),(-.067,-.094,.0012,0x4d2926)]:
    portrait.append(curve([(x,y-.002*abs(x)/.024,z+.005*(x/.024)**2) for x in [-.024,-.013,0,.013,.024]],
                          [.0006,r,r,r,.0006],c))
# The crown and nape meet in one swept cut. A few tapered locks break its silhouette.
hair=[rows([(.042,.078,.093,0,.014),(.069,.086,.111,0,.012),
            (.104,.074,.096,-.007,.01),(.129,.045,.067,-.012,.003),(.137,.015,.041,-.015,.005)]),
      ball((0,.029,.069),(.081,.112,.064))]
for s in [-1,1]:
    hair.append(ball((s*.073,.039,.012),(.014,.055,.069)))
for i in range(10):
    x=(i-4.5)*.014
    hair.append(tube([(x+.013,.109,.024),(x+.011,.117,-.043),(x-.006,.096,-.079),
                      (x-.017,.064,-.091+.019*(x/.066)**2),(x-.023,.036+.01*sin(i*4),-.094+.02*(x/.066)**2)],
                      [.012,.019,.021,.011,.001],12))
cut=fuse(hair,"Cabelo",.003,4)
sculpt(cut,lambda p,n:.0016*sin(290*p.x-73*p.y+28*p.z))
portrait.append(reduce(cut,1800).paint(lambda p,n:linear(0x35261f if p.y>.066 else 0x281c19)))
export("portrait",portrait)

# The sleeves and shoulders are welded BEFORE reduction and skinning.
garment=[rows([(.821,.196,.132,0,.065),(.858,.197,.132,0,.065),(.894,.196,.134,0,.065),
    (.921,.207,.14,0,.074),(.953,.202,.141,0,.07),(1.045,.18,.119,0,.065),
    (1.087,.182,.125,0,.068),(1.18,.195,.132,0,.061),(1.26,.213,.14,0,.058),
    (1.326,.226,.128,0,.064),(1.371,.196,.113,0,.066),(1.405,.107,.094,0,.059),
    (1.422,.082,.08,0,.06)],36,.89)]
for s in (-1,1):
    garment.append(rows([(y,w,d,(x+.22*(1.331-y))*s,.065) for y,x,w,d in [
       (.739,.29,.035,.036),(.79,.29,.039,.042),(.805,.29,.05,.055),
       (.837,.288,.054,.055),(.869,.286,.049,.054),(.96,.278,.064,.067),
       (1.021,.274,.062,.066),(1.047,.272,.066,.068),(1.092,.268,.058,.064),
       (1.17,.257,.07,.077),(1.28,.233,.083,.091),(1.331,.21,.081,.088),
       (1.376,.195,.054,.069),(1.389,.174,.04,.045)]]))
cloth=fuse(garment,"Moletom",.008,5)
def fold(p,n):
    x,y,z=p
    return (.0055*sin(93*y+17*x+18*z)+.003*sin(141*y-33*x))*(
        fall(x,y-.974,.24,.107)+fall(abs(x)-.337,y-1.046,.063,.087)+fall(abs(x)-.397,y-.846,.056,.05))
sculpt(cloth,fold)
body=reduce(cloth,5100)
body.paint(lambda p,n:linear(0x243533 if p.y<.8 or (.81<p.y<.89 and abs(p.x)<.212) else 0x3f5b55))
collar=paint(rows([(1.39,.106,.092,0,.06),(1.409,.105,.094,0,.06),
                   (1.432,.086,.078,0,.06),(1.428,.072,.064,0,.06)],32),0x283c39)
bones=['spine','upperL','lowerL','upperR','lowerR']
for part in [body,collar]:
    for i,(x,y,z) in enumerate(part.pos):
        side='L' if x<0 else 'R'
        # Below the armpit even a small sleeve weight pulls the hem forward.
        divide=.207+.116*(1.331-y)
        shoulder=smooth(.119,.262+.16*(1.331-y),abs(x))*smooth(1.415,1.26,y)
        blend=smooth(1.108,1.23,y)
        arm=(1-blend)*smooth(divide-.004,divide+.004,abs(x))+blend*shoulder
        elbow=smooth(1.115,.962,y)
        part.weights[i]={'spine':1-arm,'upper'+side:arm*(1-elbow),'lower'+side:arm*elbow}
export("sweater",[body,collar],bones,.0001)

# A single denim surface from the waistband through both knees. Free space
# between the thighs keeps the voxel remesh from welding the legs together.
denim=[rows([(.729,.075,.067,0,.067),(.756,.132,.093,0,.07),
             (.791,.173,.108,0,.076),(.834,.182,.114,0,.069),
             (.878,.178,.11,0,.065),(.925,.158,.1,0,.065)],32,.88)]
for side in [-1,1]:
    denim.append(rows([(y,w,d,.1*side,z) for y,w,d,z in [
        (.10,.06,.065,.065),(.114,.067,.074,.065),(.148,.066,.07,.065),
        (.168,.059,.068,.067),(.202,.063,.069,.072),(.242,.059,.068,.074),
        (.318,.068,.077,.078),(.381,.066,.074,.069),(.434,.07,.077,.062),
        (.468,.071,.081,.061),(.51,.068,.076,.065),(.557,.074,.082,.063),
        (.649,.082,.096,.063),(.739,.089,.105,.069),(.813,.093,.112,.072),
        (.853,.087,.108,.073),(.881,.071,.091,.074)]],24,.87))
jeans=fuse(denim,"Jeans",.006,4)
def crease(p,n):
    x,y,z=p
    return (.0046*sin(111*y+31*x+18*z)+.002*sin(157*y-22*x))*(
        fall(0,y-.468,1,.076)+fall(0,y-.182,1,.067)+fall(0,y-.759,1,.042))
sculpt(jeans,crease)
pants=reduce(jeans,3800)
pants.paint(lambda p,n:linear(0x304159 if p.y>.119 else 0x273445))
for i,(x,y,z) in enumerate(pants.pos):
    side='L' if x<0 else 'R'
    hip=smooth(.876,.73,y)*smooth(.0,.07,abs(x)) if y>.72 else 1
    knee=smooth(.55,.384,y)
    pants.weights[i]={'waist':1-hip,'hip'+side:hip*(1-knee),'knee'+side:hip*knee}
export("jeans",[pants],["waist","hipL","kneeL","hipR","kneeR"],.0001)

# Bare right hand wrapped around the narrow case. Fuse each digit into the
# palm, while leaving air between finger pads. Wrist anchor (43,-49,72) mm.
palm=[tube([(.043,-.049,.085),(.043,-.049,.067),(.044,-.035,.046),
            (.042,-.017,.025),(.038,-.006,.004),(.033,-.005,-.014)],
            [(.025,.025),(.03,.029),(.03,.034),(.025,.04),(.017,.039),(.012,.025)],24)]
for i in range(4):
    y=.017-i*.018
    r=.0094-i*.0005
    tip=-.008-.004*abs(i-1)
    palm.append(tube([(.044,y-.005,.005),(.032,y,-.016),(.016,y+.002,-.022),
        (-.009,y+.002,-.021),(-.024,y,-.014),(-.027,y-.001,.002),
        (-.022,y-.002,.014),(tip-.003,y-.003,.018),(tip,y-.003,.018)],
        [r*1.12,r*1.16,r,r*.98,r*.97,r*.94,r*.88,r*.75,r*.25],16,(0,1,0)))
palm.append(tube([(.046,-.022,.056),(.039,-.002,.04),(.03,.014,.032),
                  (.021,.022,.026),(.009,.027,.022),(-.001,.031,.02),(-.007,.033,.019)],
                 [.017,.019,.016,.012,.0118,.0104,.004],20,(0,0,1)))
hand=fuse(palm,"Mão direita",.0015,4)
def flesh(p,n):
    x,y,z=p
    red=fall(x-.03,y-.01,.024,.03)
    return [v*(1-red*k)*(.88+.12*sin(355*y+1)) for v,k in zip(linear(skin),(0,.13,.12))]
fingers=[reduce(hand,4200).paint(flesh)]
nail=ball((.004,.0315,.0303),(.008,.006,.0015),segments=14)
for v in nail.data.vertices:
    v.co.z-=.32*(v.co.x-.004)
fingers.append(paint(nail,0xd8a990))
export('hand',fingers)

# Relaxed hand at the cuff, fingers naturally bent toward the leg.
rest=[tube([(0,.022,0),(0,0,0),(0,-.04,0),(0,-.076,0)],
           [(.024,.027),(.024,.029),(.021,.042),(.015,.039)],20)]
for i in range(4):
    z=(i-1.5)*.019
    l=[.072,.081,.075,.058][i]
    rest.append(tube([(0,-.062,z),(0,-.084,z),(-.007,-.076-l*.54,z),
                      (-.019,-.076-l*.87,z),(-.026,-.076-l,z)],
                      [.010,.009,.008,.007,.0025],12,(0,0,1)))
rest.append(tube([(0,-.018,-.018),(-.011,-.031,-.032),(-.024,-.058,-.046),
                  (-.029,-.08,-.05),(-.032,-.088,-.047)],
                 [.017,.017,.012,.01,.004],12))
export("relaxed",[reduce(fuse(rest,"Mão aberta",.0019,4),1750).paint(lambda p,n:linear(skin))])

# A worn, refillable pocket lighter: rolled edges, flint, perforations and lid.
brass, steel, black = 0xc89955,0xa29e93,0x241e1b
def metal(p,d,r,c):
    return paint(rounded(p,d,r,segments=3),c)
def axle(x,y,z,len_,r,c):
    return curve([(x,y,z-len_/2),(x,y,z+len_/2)],[r,r],c,(1,0,0),16)
case=[metal((0,.004,0),(.041,.074,.021),.0045,brass),
      metal((0,.004,0),(.0414,.064,.0213),.0041,0x763227),
      metal((0,.04,0),(.039,.004,.019),.0016,0x685640),
      metal((-.007,.052,0),(.019,.023,.014),.002,steel),
      metal((-.007,.0635,0),(.014,.001,.01),.0004,black),
      axle(.011,.052,0,.012,.008,black),
      axle(.011,.052,0,.016,.0045,brass),
      axle(-.020,.041,0,.022,.0023,brass)]
for j in range(13):
    a=2*pi*j/13
    case.append(axle(.011+.0078*sin(a),.052+.0078*cos(a),0,.012,.00074,steel))
for i in range(3):
    for j in range(3):
        case.append(axle(-.013+.0057*i,.046+.006*j,0,.0144,.0018,black))
for z in [-.009,.009]:
    case.append(metal((.011,.046,z),(.01,.016,.0015),.0007,brass))
    case.append(axle(.011,.052,z,.0021,.002,steel))
export("case",case)
export("lid",[metal((.020,.013,0),(.041,.025,.021),.0039,brass),
              metal((.020,.012,0),(.0413,.017,.0213),.0034,0x763227),
              metal((.020,.0005,0),(.036,.0015,.017),.0007,black)])
write(root/'src'/'survivorData.js','art/survivor.py',assets)
if '--studio' in sys.argv:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for name,parts in groups.items():
        at={'portrait':(0,1.585,.036),'case':(.5,1.1,0),'hand':(.5,1.1,0),'lid':(.48,1.141,0)}
        keep(name,parts,at.get(name,(0,0,0)))
    save(root/'dist'/'Sobrevivente.blend')
