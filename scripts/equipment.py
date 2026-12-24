"""Build the field kit in Blender. Run with blender -b -P scripts/equipment.py -- <output directory>."""
import bpy, math, sys
from mathutils import Vector, Matrix
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(sys.argv[-1]).resolve()
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
materials={}
def mat(name,hexcode,metal=0.0,rough=.48):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    rgb=[int(hexcode[i:i+2],16) for i in (0,2,4)]
    c=[(v/255)**2.2 for v in rgb]+[1]
    m.diffuse_color=c
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=c
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    materials[name]=rgb
    return m
rubber=mat('Borracha','1c2126')
graphite=mat('Grafite','343c42',.35)
steel=mat('Aço','9ca4a1',.65,.31)
orange=mat('Esmalte âmbar','ed9026',.25)
hood=mat('Lona encerada','ce5922')
cream=mat('Refletivo','eee4bf')
glass=mat('Vidro fumê','153641',.32,.13)
glint=mat('Reflexo','a7dada',.2,.2)
black=mat('Vedação','0d1115')
red=mat('Trava','ab3421')
strap=mat('Cinta','514f41')
def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
def xyz(v): return Vector((v[0],-v[2],v[1]))*.001
def finish(name,loc,m,bev=0,rot=0):
    ob=bpy.context.object
    ob.name=name
    for c in list(ob.users_collection): c.objects.unlink(ob)
    group.objects.link(ob)
    ob.location=xyz(loc)
    ob.rotation_euler.z=rot
    ob.data.materials.append(m)
    if bev:
        mod=ob.modifiers.new("Chanfro","BEVEL")
        mod.width=bev*.001
        mod.segments=2 if bev>1.6 or group is mask else 1
        mod.harden_normals=True
    return ob
def box(name,loc,d,m,b=1.5,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    bpy.context.object.data.transform(Matrix.Diagonal((d[0]/1000,d[2]/1000,d[1]/1000,1)))
    return finish(name,loc,m,b,rot)
def ell(name,loc,d,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14)
    o=bpy.context.object
    o.data.transform(Matrix.Diagonal((d[0]/1000,d[2]/1000,d[1]/1000,1)))
    for p in o.data.polygons: p.use_smooth=True
    return finish(name,loc,m)
def disk(name,loc,r,depth,m,b=.8,n=24,axis='Z'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=depth*.001)
    o=bpy.context.object
    if axis!='Y': o.data.transform(Matrix.Rotation(math.pi/2,4,'X' if axis=='Z' else 'Y'))
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return finish(name,loc,m,b)
def ring(name,loc,r,t,m,n=28,k=6):
    bpy.ops.mesh.primitive_torus_add(major_segments=n,minor_segments=k,major_radius=r/1000,minor_radius=t/1000)
    o=bpy.context.object
    o.data.transform(Matrix.Rotation(math.pi/2,4,'X'))
    for p in o.data.polygons: p.use_smooth=True
    return finish(name,loc,m)
def turned(name,profile,m,n=32,sharp=38):
    """Peça torneada no eixo Z do jogo. Perfil em [z, raio], fechado nas pontas."""
    verts,faces=[],[]
    for z,r in profile:
        for k in range(n):
            a=2*math.pi*k/n
            verts.append(xyz((r*math.cos(a),r*math.sin(a),z)))
    for i in range(len(profile)-1):
        for k in range(n):
            j=(k+1)%n
            faces.append((i*n+k,i*n+j,(i+1)*n+j,(i+1)*n+k))
    faces+=[tuple(range(n)),tuple(range((len(profile)-1)*n,len(profile)*n))]
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    ob=bpy.data.objects.new(name,me)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return finish(name,(0,0,0),m)
def around(ob,a):
    """Gira a peça em volta do eixo da lanterna."""
    ob.data.transform(Matrix.Translation(ob.location))
    ob.location=(0,0,0)
    ob.data.transform(Matrix.Rotation(-a,4,'Y'))
    return ob
group=mask=collection('01  Respirador')
ell('Capuz',(0,9,25),(143,185,161),hood)
ell('Gola',(0,-123,19),(167,86,160),hood)
ell('Orla',(0,7,-44),(137,160,126),rubber)
ell('Face',(0,-3,-66),(123,144,117),graphite)
ell('Nariz',(0,-32,-154),(46,67,44),rubber)
for s in [-1,1]:
    disk('Presilha',(s*136,-8,-5),41,17,graphite,2,16,'X')
    disk('Tampa',(s*146,-8,-5),31,6,steel,1,12,'X')
    disk('Fivela',(s*150,-8,-5),23,6,rubber,1,12,'X')
    box('Tira',(s*121,63,-42),(17,33,144),rubber,5,s*.17)
    x=s*57
    disk('Óculos',(x,28,-158),55,53,black,4)
    disk('Aro',(x,28,-185),51,10,steel,1.4)
    disk('Junta',(x,28,-193),47,9,rubber)
    ell('Lente',(x,28,-194),(41,41,12),glass)
    ring('Vedante',(x,28,-198),43,3,graphite)
    ell('Luz',(x+15,48,-204),(12,4,2),glint)
    ell('Ponto',(x-14,42,-205),(4,4,2),cream)
    for i in range(6):
        a=i*math.pi/3
        disk('Rebite',(x+49*math.cos(a),28+49*math.sin(a),-191),2.2,3,graphite,0,6)
    disk('Filtro',(s*84,-76,-132),42,64,rubber,2,16)
    disk('Faixa',(s*84,-76,-157),43,18,orange,1,16)
    disk('Grade',(s*84,-76,-171),40,12,graphite,1,16)
    for j in range(-2,3): box('Respiro',(s*84,j*10-76,-178),(55-6*abs(j),5,4),black,1)
disk('Válvula',(0,-67,-186),37,39,rubber,2,16)
ring('Anel',(0,-67,-207),30,3,steel)
disk('Bocal',(0,-67,-207),25,4,black,1,16)
for i in range(-2,3): box('Tela',(i*8,-67,-210),(3,38-4*abs(i),3),graphite,.5)
box('Suporte',(0,117,-135),(106,52,48),rubber,9)
box('Placa',(0,117,-162),(85,30,10),orange,4)
box('Etiqueta',(0,117,-169),(43,13,6),cream,1)
group=light=collection('02  Lanterna')
# Cabo levemente abaulado, com frisos arredondados.
turned('Empunhadura',[(-80,25),(-70,28),(-30,27),(10,26.5),(45,28),(62,30)],rubber,28)
for i in range(7): ring('Friso',(0,0,-52+16*i),27.4,2.1,graphite,24,4)
# Cabeça em sino.
turned('Gaxeta',[(-66,28),(-68,35),(-76,37),(-80,37)],graphite,28)
turned('Bloco óptico',[(-76,33),(-80,40),(-90,49),(-102,54),(-118,56),(-150,57),(-168,57)],orange,40)
for z in (-92,-99,-106): ring('Aleta',(0,0,z),{-92:49.5,-99:52.5,-106:54.2}[z],1.7,graphite,32,4)
turned('Para-choque',[(-153,55),(-155,60),(-159,62.5),(-176,62.5),(-183,60),(-187,55),(-187,49),(-180,47)],rubber,40)
for k in range(8): around(box('Garra',(0,62,-167),(20,5,19),rubber,1.5),k*math.pi/4+math.pi/8)
turned('Aro',[(-180,50),(-188,50),(-189.5,48.5),(-189.5,45.5),(-182,45)],steel,40)
disk('Óptica',(0,0,-187),46,6,black,0,40)
disk('Lente',(0,0,-190.5),41,2,cream,0,40)
# Botão no alto da cabeça.
box('Botão',(0,55,-128),(31,9,42),rubber,4)
disk('Acionador',(0,60.5,-128),11,5,red,1.6,24,'Y')
for i in [-1,0,1]: box('Ranhura',(0,63,-128+i*5),(13,1.4,1.8),rubber,.4)
for s in [-1,1]: disk('Parafuso',(s*9,59,-145),2.4,2,steel,.4,8,'Y')
# Bateria roscada, com a tampa do visor.
turned('Colar',[(40,28),(43,34),(49,36),(52,36)],graphite,32)
turned('Bateria',[(48,34),(51,38),(56,39.5),(80,39.5),(84,38.5)],orange,36)
turned('Base',[(80,38),(82,41.5),(86,42.5),(92,42),(95,39),(95,34)],rubber,36)
for k in range(12): around(box('Serrilha',(0,42,88),(8,3,9),graphite,.9),k*math.pi/6)
box('Visor',(0,0,94.5),(59,34,5),steel,3)
box('LCD',(0,0,97),(54,29,3),black,1)
for s in [-1,1]:
    for j in [-1,1]: disk('Parafuso',(s*17,j*26,95),3,2,steel,.4,8)
box('Chapa',(0,39,67),(25,3,19),cream,1)
for j in range(-2,3): box('Aviso',(j*4,40.6,67),(1.8,.8,13),black,0,.26)
bpy.context.view_layer.update()

# Compact indexed mesh for synchronous startup, including file:// builds.
# Same streams as the characters: 0.01 mm steps, one colour per vertex.
root=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(root/'art'))
import kit
def pack(c):
    lookup={}
    pos,nor,col,faces=[],[],[],[]
    deps=bpy.context.evaluated_depsgraph_get()
    for obj in c.objects:
        ev=obj.evaluated_get(deps)
        mesh=ev.to_mesh()
        mesh.calc_loop_triangles()
        m=ev.matrix_world
        rot=m.to_3x3().inverted().transposed()
        rgb=materials[obj.data.materials[0].name]
        tint=[(v/255/12.92 if v<=10 else ((v/255+.055)/1.055)**2.4) for v in rgb]
        for tri in mesh.loop_triangles:
            face=[]
            for i in tri.loops:
                p=kit.J(m@mesh.vertices[mesh.loops[i].vertex_index].co)
                n=kit.J((rot@mesh.corner_normals[i].vector).normalized())
                key=(*(round(v*100000) for v in p),*(round(v*127) for v in n),*rgb)
                if key not in lookup:
                    lookup[key]=len(pos)
                    pos.append(p); nor.append(n); col.append(tint)
                face.append(lookup[key])
            if len(set(face))==3: faces.append(face)
        ev.to_mesh_clear()
    print(c.name,len(pos),'vertices',len(faces),'triangles')
    part=kit.Part(c.name,pos,nor,faces)
    part.color=col
    return kit.pack([part],colors=True,unit=.00001)
kit.write(root/'src'/'equipment-data.js','scripts/equipment.py',{'respirator':pack(mask),'torch':pack(light)})
for obj in light.objects: obj.location.x+=.35
bpy.ops.wm.save_as_mainfile(filepath=str(out/'kit.blend'),compress=True)
