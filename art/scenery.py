"""Run from the project root after generating layout.json with Node."""
import bpy
import bmesh
import json
import math
from mathutils import Vector, Matrix
from pathlib import Path

data = json.loads(Path("layout.json").read_text(encoding="utf8"))
bpy.ops.wm.read_factory_settings(use_empty=True)
library = bpy.context.scene
library.name = "Oficina"
tile, high = data["tile"], data["height"]
colors = {}


def material(hexcode):
    if hexcode not in colors:
        mat = bpy.data.materials.new(hexcode)
        mat.diffuse_color = [((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4
                             for i in (0,2,4)] + [1]
        colors[hexcode] = mat
    return colors[hexcode]


def solid(name, bm, coll, color):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(material(color))
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def block(bm, center, size):
    matrix = Matrix.Translation(center) @ Matrix.Diagonal((*size, 1))
    bmesh.ops.create_cube(bm, size=1, matrix=matrix)


def layout(level):
    scene = bpy.data.scenes.new(level["title"])
    ref = bpy.data.collections.new("Planta | " + level["title"])
    scene.collection.children.link(ref)
    plan = level["plan"]
    # Coordinates in the game are Y-up. North points along Blender +Y.
    for cells, color, label, height in [
        ("ground", "36443e", "Solo", .08), ("#B", "867a60", "Limites", high),
        ("CKAPL", "6b5350", "Obstáculos", 1.2)]:
        bm = bmesh.new()
        if cells == "ground":
            w, d = len(plan[0])*tile, len(plan)*tile
            block(bm, (w/2,-d/2,-.04), (w,d,.08))
        else:
            for z, row in enumerate(plan):
                for x, cell in enumerate(row):
                    if cell in cells:
                        h = .14 if cell == "#" and level["id"] in ("floresta","nevasca","mercado") else height
                        block(bm, ((x+.5)*tile,-(z+.5)*tile,h/2), (tile,tile,h))
        if bm.verts:
            obj = solid(label, bm, ref, color)
            obj.hide_select = True
        else:
            bm.free()
    for i, (x,z,*_) in enumerate([level["spawn"],level["exit"],*level["pages"]]):
        obj = bpy.data.objects.new(["Início","Saída"][i] if i<2 else "Página %02d"%(i-1), None)
        obj.location = ((x+.5)*tile, -(z+.5)*tile, 1.45)
        obj.empty_display_type = "CIRCLE"
        obj.empty_display_size = .4
        obj.show_name = True
        ref.objects.link(obj)
    print("LAYOUT", scene.name, len(plan[0]), len(plan))
    return scene


scenes = {level["id"]: layout(level) for level in data["maps"]}

from math import sin, cos, pi, tau
import random

# Draft in game coordinates in metres, with +depth towards the viewer.
def v(p):
    return Vector((p[0], -p[2], p[1]))


modules = {}
iron, zinc, black, red = "41484a", "a5a99d", "191d20", "ae3926"
ivory, brass, paint, amber = "ebe1bd", "c59454", "697b78", "ffa442"


def start(name, position):
    global kit
    kit = bpy.data.collections.new(name)
    modules[name] = kit
    instance(library, name, *position, 0)


def instance(scene, name, x, y, z, yaw, scale=1):
    ob = bpy.data.objects.new(name, None)
    ob.instance_type = "COLLECTION"
    ob.instance_collection = modules[name]
    ob.location = v((x,y,z))
    ob.rotation_euler.z = yaw
    ob.scale = (scale,)*3
    ob.empty_display_size = .1
    scene.collection.objects.link(ob)


def box(name, p, size, color, bevel=0, tilt=0):
    bm = bmesh.new()
    block(bm, (0,0,0), (size[0],size[2],size[1]))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES")
    ob = solid(name,bm,kit,color)
    ob.location = v(p)
    ob.rotation_euler.y = -tilt
    return ob


def skin(name, rings, color, cap=True, closed=False):
    bm = bmesh.new()
    rows = [[bm.verts.new(v(p)) for p in row] for row in rings]
    if cap:
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
    for a,b in zip(rows,rows[1:]+(rows[:1] if closed else [])):
        for i in range(len(a)):
            bm.faces.new([a[i-1],a[i],b[i],b[i-1]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return solid(name,bm,kit,color)


def tube(name, points, radius, color, sides=6, closed=False):
    points = list(map(Vector,points))
    prev = None
    rings = []
    for i, p in enumerate(points):
        a = points[i-1] if i or closed else p
        b = points[(i+1)%len(points)] if closed or i+1<len(points) else p
        t = (b-a).normalized()
        if prev is None:
            prev = Vector((0,0,1) if abs(t.z)<.9 else (1,0,0))
        u = (prev-t*prev.dot(t)).normalized()
        w = t.cross(u)
        prev = u
        r = radius[i] if isinstance(radius,list) else radius
        rings.append([p+r*(cos(j*tau/sides)*u+sin(j*tau/sides)*w) for j in range(sides)])
    return skin(name,rings,color,not closed,closed)


def rod(a,b,r,c,s=6):
    return tube("Perfil", [a,b], r,c,s)


def ring(x,y,z,r,g,c,n=20):
    tube("Aro",[(x+r*cos(i*tau/n),y+r*sin(i*tau/n),z) for i in range(n)],g,c,5,True)


def disc(x,y,z,r,d,c,n=16):
    rod((x,y,z-d/2),(x,y,z+d/2),r,c,n)


start("exaustor", (-5,0,0))
# Deep pressed steel shroud, swept rotor and spider cage.
box("Caixa", (0,1.77,.043), (2.47,2.24,.123), paint,.052)
box("Rebaixo", (0,1.77,.103), (2.31,2.09,.036), iron,.016)
disc(0,1.77,.126,.967,.034,black,32)
ring(0,1.77,.148,.984,.043,zinc,32)
for i in range(7):
    a = i*tau/7
    outline = [(.14,-.18),(.58,-.04),(.88,.21),(.889,.54),(.76,.67),(.47,.32),(.18,.26)]
    skin("Pá", [[(r*cos(a+b),1.77+r*sin(a+b),d+.026*b) for r,b in outline]
                for d in (.152,.169)], "88948b" if i!=4 else "755748")
disc(0,1.77,.184,.212,.074,iron)
disc(0,1.77,.219,.153,.026,red)
for i in range(8):
    a = i*tau/8
    rod((.12*cos(a),1.77+.12*sin(a),.232),(.975*cos(a),1.77+.975*sin(a),.215),.012,iron,4)
    disc(1.011*cos(a),1.77+1.011*sin(a),.176,.028,.026,brass,6)
for r in (.36,.61,.84):
    ring(0,1.77,.221,r,.011,"575c58",24)
disc(0,1.77,.235,.092,.018,zinc,8)
for side in (-1,1):
    for j in range(11):
        box("Veneziana",(side*1.066,1.16+j*.122,.134),(.11,.042,.034),black)
    box("Base",(side*.79,.327,.058),(.143,.654,.115),iron)
    box("Borracha",(side*.79,.08,.085),(.28,.16,.17),black,.02)
box("Faixa",(0,.561,.079),(2.37,.159,.11),black,.014)
for j in range(13):
    box("Alerta",(-1.054+j*.174,.56,.139),(.093,.167,.009),"dba747",0,-.42)

start("coletor", (-1.9,0,0))
# Brass pressure gauge and handwheel on the return line.
box("Painel", (0,1.56,.035), (1.79,3.12,.083), "4b5450",.033)
for x,r,col in [(-.59,.109,red),(-.19,.067,zinc),(.63,.081,brass)]:
    rod((x,.01,.112),(x,3.137,.112),r,col,10)
    for y in (.21,.32,1,2.55,2.94):
        rod((x,y,.112),(x,y+.058,.112),r+.022,iron,10)
tube("Retorno",[(-.59,1.47,.136),(.12,1.47,.136),(.24,1.52,.136),(.31,1.65,.136),(.31,2.2,.136)],.066,"8c452d",8)
for x in (-.45,-.4,.09):
    rod((x,1.47,.136),(x+.032,1.47,.136),.105,brass,10)
disc(.31,2.18,.146,.231,.107,black,24)
disc(.31,2.18,.203,.198,.015,ivory,24)
for i in range(11):
    a = pi*(1.22-i*.145)
    box("Escala",(.31+.162*cos(a),2.18+.162*sin(a),.214),(.037,.012,.006),red if i>7 else iron,0,a)
rod((.31,2.18,.222),(.392,2.302,.222),.012,red)
disc(.31,2.18,.226,.026,.013,iron,8)
ring(-.19,1.47,.228,.244,.024,red)
for i in range(5):
    a = tau*i/5
    rod((-.19,1.47,.223),(-.19+.242*cos(a),1.47+.242*sin(a),.223),.014,red)
disc(-.19,1.47,.201,.053,.105,brass,6)
for i in range(3):
    tube("Cabo",[(.05+i*.082,3.12,.084),(.051+i*.082,2.73,.084),(-.02+i*.086,2.56,.081),
        (-.055+i*.056,1.02,.086),(.14+i*.045,.79,.108),(.52,.67-i*.08,.108)],.016,black,5)
box("Derivação",(.39,.65,.134),(.297,.456,.137),paint,.025)

start("tronco", (1,0,0))
rng = random.Random(924)
# Broken crown, torn heartwood and roots that fork around the rocks.
bark = ["42352c","544334","392c28","66503e"]
angles = [(i+.14*rng.random())*tau/14 for i in range(14)]
top = [2.15+rng.random()*.53+(.82 if i in (1,8) else 0) for i in range(14)]
def cross(r,h,dx=0):
    return [(dx+r*cos(a), h if isinstance(h,(int,float)) else h[i], r*sin(a)) for i,a in enumerate(angles)]


stem = skin("Casca", [cross(.77,-.045),cross(.49,.54,-.06),cross(.413,1.49,.04),cross(.374,top,.16),
                      cross(.265,[h-.067 for h in top],.16),cross(.22,1.95,.16)],bark[0])
for c in bark[1:]+["b18b5d","221c17"]:
    stem.data.materials.append(material(c))
for f in stem.data.polygons:
    f.material_index = 5 if f.index==1 or f.index>=58 else 4 if f.index>=44 else f.index%4
for i in range(9):
    a = tau*i/9
    def root(t,h,b=0):
        return (t*cos(a+b),h,t*sin(a+b))
    tip = rng.uniform(1.24,1.66)
    tube("Raiz",[root(.32,.95),root(.53,.41),root(.86,.192,.16),root(tip,-.02,.25)],
        [.154,.215,.144,.04],bark[i%4])
    tube("Bifurcação",[root(.76,.235,.12),root(.97,.102,-.04),root(tip*.91,.003,-.21)],
        [.105,.071,.023],bark[(i+1)%4],5)
    for k in range(2):
        px,_,pz = root(rng.uniform(.82,1.31),0,.32+rng.random()*.22)
        rad = rng.uniform(.145,.32)
        ob = box("Xisto",(px,.047,pz),(rad*1.53,rad*.85,rad),rng.choice(["595954","49513e","444642"]),rad*.26)
        ob.rotation_euler.z = a+.45
for k in range(5):
    x,y,z = .14+.24*sin(k*1.24),.62+k*.179,.387-.067*cos(k)
    r = .177-.014*k
    tube("Orelha-de-pau",[(x,y,z),(x,y+.041,z),(x,y+.077,z)],[r,r*.91,r*.4],"be9160",9)
    rod((x,y+.03,z),(x,y+.05,z),r*.99,"8b4829",9)
for i in range(9):
    a = tau*i/9
    pos = lambda d,h: (.79+d*cos(a),h,.634+d*sin(a))
    tube("Folha",[pos(.02,.04),pos(.26,.35),pos(.44,.39+.16*sin(i)),pos(.59,.31)],
         [.014,.062,.046,.003],("607043","374a2d","45522b")[i%3],3)
tube("Galho",[(.23,1.63,-.16),(.61,1.89,-.31),(.93,2.39,-.36),(1.32,2.61,-.31)],
     [.17,.12,.077,.036],bark[1],7)
rod((.9,2.33,-.35),(.82,2.82,-.34),.046,bark[2])

start("estacao", (5,0,0))
# Survey tripod, ladder, porcelain insulators and a parabolic reflector.
snow, blue = "d7e4eb","566f81"
box("Sapata",(0,.21,0),(2.46,.42,2.03),blue,.089)
box("Gelo",(0,.429,0),(2.52,.122,2.14),snow,.056)
for i in range(3):
    a = i*tau/3+pi/6
    def corner(t,h):
        r = .914-.102*h
        return (r*cos(t),h,r*sin(t))
    for j in range(6):
        p,q = corner(a,j+.48),corner(a,j+1.48)
        col = red if j%2 else ivory
        rod(p,q,.065,col)
        rod(p,corner(a+tau/3,j+.48),.04,iron)
        rod(p,corner(a+tau/3,j+1.48),.035,col)
        rod(q,corner(a+tau/3,j+.48),.026,blue)
    rod(corner(a,.45),corner(a,.73),.13,iron,8)
box("Plataforma",(0,6.5,0),(.92,.13,.92),zinc,.035)
rod((0,6.5,0),(0,8.36,0),.063,iron,8)
for y in (6.85,7.41,7.83,8.19):
    rod((0,y,0),(0,y+.12,0),.083,red,8)
for i in range(3):
    a = tau*i/3
    x,z = .52*cos(a),.52*sin(a)
    rod((0,8.04,0),(x,8.04,z),.022,iron)
    tube("Concha",[(x-.1*sin(a),8.04,z+.1*cos(a)),(x,8.04,z),(x+.06*sin(a),8.04,z-.06*cos(a))],
        [.14,.12,.047],brass,9)
box("Rádio",(.07,1.53,.667),(1.18,1.45,.42),red,.06)
box("Tampa",(.07,1.53,.88),(1.04,1.31,.058),"863e35",.026)
box("Neve",(.07,2.26,.68),(1.33,.14,.59),snow,.065)
for i in range(6):
    box("Respiro",(.07,1.11+i*.088,.917),(.72,.041,.045),iron)
for x in (-.36,.49):
    disc(x,2.03,.915,.049,.047,zinc,6)
rod((0,4.78,0),(0,4.78,.71),.114,iron)
def dish(r,d):
    return [(r*cos(t*tau/20),4.78+r*sin(t*tau/20),d) for t in range(20)]
skin("Parábola",[dish(.117,.62),dish(.64,.77),dish(1.04,1.085),dish(1.04,1.143),
     dish(.64,.835),dish(.113,.705)],snow)
ring(0,4.78,1.113,1.042,.032,blue)
for i in range(3):
    a = tau*i/3
    rod((.99*cos(a),4.78+.99*sin(a),1.12),(0,4.78,1.57),.022,iron)
disc(0,4.78,1.57,.118,.26,red,10)

start("letreiro", (0,0,-5))
# Roadside winged enamel badge. Raised numerals are bent tubing.
for side in (-1,1):
    x = side*1.08
    box("Pé",(x,.085,0),(.48,.17,.98),iron,.04)
    rod((x,.09,0),(x,3.83,0),.093,iron)
    rod((x,.11,-.45),(x,1.96,0),.062,iron)
    for i in range(3):
        w = 3.44-.47*i
        y = 3.25-.581*i
        box("Asa",(side*(1.51+w/2),y,0),(w,.52,.24),red,.068,side*.14)
        box("Friso",(side*(1.51+w/2),y,.134),(w-.16,.082,.056),ivory,.018,side*.14)
disc(0,2.63,.087,2.197,.343,"154447",36)
ring(0,2.63,.281,2.084,.079,ivory,36)
ring(0,2.63,.291,1.88,.045,red,36)
for i in range(28):
    a = tau*i/28
    disc(1.984*cos(a),2.63+1.984*sin(a),.285,.047,.067,amber if i%7 else iron,7)
for pts in [[(-.42,3.8),(-1.39,2.46),(-1.37,2.33),(-.068,2.33)],
            [(-.425,3.81),(-.425,1.51)],[(.13,3.75),(1.25,3.75),(1.32,3.62),(.39,1.53)]]:
    for depth,r,col in [(.344,.151,"782820"),(.482,.093,"ffcf7a")]:
        tube("Neon",[(x,y,depth) for x,y in pts],r,col,8)

# Overhead modules leave the full lane and at least 2.35 m of headroom clear.
start("eletrocalha",(-5,0,5))
for side in (-1,1):
    box("Longarina",(0,2.795,side*.229),(3.59,.128,.044),iron)
    box("Dobra",(0,2.85,side*.212),(3.588,.021,.07),zinc)
    for x in (-1.4,1.4):
        rod((x,2.717,side*.261),(x,3.149,side*.261),.019,zinc,5)
        box("Parafuso",(x,2.74,side*.26),(.07,.059,.066),brass)
for x in (-1.4,1.4):
    box("Suporte",(x,2.748,0),(.087,.049,.571),zinc)
for j in range(13):
    box("Travessa",((j-6)*.288,2.776,0),(.052,.032,.443),paint)
for i,c in enumerate((black,"7b402d",black,red)):
    rod((-1.795,2.849,i*.1-.15),(1.795,2.849,i*.1-.15),.048,c,7)
for i in range(2):
    tube("Cabo solto",[(-1.05,2.812,.204),(-.77,2.735,.322),(-.39,2.521+i*.092,.411),
        (.074,2.439+i*.12,.435),(.501,2.493+i*.14,.416),(.938,2.791,.223)],.021,black if i==0 else red,5)

start("galho",(0,0,5))
tube("Copa partida",[(-2.45,2.45,-.1),(-1.75,3.07,.1),(-.64,3.45,.09),(.29,3.38,.14),
        (1.43,3.87,.37),(2.47,4.43,.27)],[.259,.219,.187,.143,.101,.021],"3a3026",7)
for x,y,d in [(-1.51,3.16,1),(-.48,3.42,-1),(.74,3.57,1),(1.41,3.9,-1)]:
    tube("Forquilha",[(x,y,.15),(x+d*.24,y+.56,-.17),(x+d*.65,y+.71,-.36),(x+d*.84,y+1.24,-.42)],
        [.106,.074,.043,.005],"433628",5)
    rod((x+d*.26,y+.55,-.188),(x+d*.16,y+1.17,-.421),.024,"362d29",4)
for k in range(3):
    x = -.853+k*.14
    tube("Fita rasgada",[(x,3.51,.16),(x+.013,3.123,.26),(x-.088,2.934,.14),(x-.071,2.64+.093*k,.203)],
         [.055,.045,.038,.016],red if k!=1 else ivory,3)

start("transformador",(5,0,5))
for y in (4.285,5.667):
    box("Cruzeta",(0,y,0),(.149,.129,2.317),"514739")
    for sign_ in (-1,1):
        rod((0,y-.532,0),(0,y,sign_*.83),.031,iron,5)
        for j in range(3):
            h=y+.076+j*.058
            rod((0,h,sign_*.93),(0,h+.045,sign_*.93),.095-j*.009,paint,7)
rod((.421,4.362,0),(.421,5.234,0),.312,paint,12)
for h in (4.39,4.55,5.04,5.26):
    rod((.421,h,0),(.421,h+.045,0),.343,iron,12)
for s in (-1,1):
    box("Suporte",(.33,4.33,s*.212),(.821,.11,.085),iron)
    rod((.42,5.29,s*.16),(.42,5.473,s*.16),.052,ivory)
    tube("Retorno",[(.42,5.473,s*.16),(.36,5.662,s*.26),(.23,5.91,s*.6),(0,5.91,s*.93)],.023,black,5)
box("Aviso",(.421,4.81,.312),(.24,.22,.015),"c4a52f",0,.785)

for level in data["maps"]:
    for item in level["items"]:
        instance(scenes[level["id"]],item["model"],item["x"],item["y"],item["z"],item["yaw"],item["scale"])

bpy.context.view_layer.update()

import runpy
runpy.run_path("art/export_meshes.py")["write_meshes"](modules)

# Expose the source meshes directly in the workshop. The instance offset
# cancels the display translation in the other five scenes.
for preview in list(library.objects):
    collection = preview.instance_collection
    shift = preview.location.copy()
    collection.instance_offset = shift
    for obj in collection.objects:
        obj.location += shift
    library.collection.children.link(collection)
    bpy.data.objects.remove(preview, do_unlink=True)

# Reference canopy at full height, so the sign sits on its real supports.
canopy = bmesh.new()
block(canopy, (13.5*tile,-10*tile,5.3), (13*tile,4*tile,.5))
for i in (9,12,15,18):
    for j in (8,10):
        block(canopy, ((i+.5)*tile,-(j+.5)*tile,2.525), (.35,.35,5.05))
solid("Marquise",canopy,scenes["mercado"].collection,"b4b4a6").hide_select = True

for level in data["maps"]:
    scene = scenes[level["id"]]
    scene.unit_settings.system = "METRIC"
    scene["origem"] = "Planta de referência do jogo. Edite as malhas na cena Oficina."

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "MATERIAL"
            space.shading.show_cavity = True
            space.region_3d.view_distance = 21
            space.region_3d.view_location = (0,1.9,2.35)
            space.region_3d.view_rotation = Matrix.Rotation(math.radians(73), 3, 'X').to_quaternion()
bpy.ops.wm.save_as_mainfile(filepath=str(Path("Slender-Cenarios.blend").resolve()), compress=True)
