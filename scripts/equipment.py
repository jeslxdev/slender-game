"""Build the field kit in Blender. Run with blender -b -P scripts/equipment.py -- <output directory>."""
import bpy, math, os, sys, struct, base64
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
        mod.segments=2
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
def ring(name,loc,r,t,m):
    bpy.ops.mesh.primitive_torus_add(major_segments=28,minor_segments=6,major_radius=r/1000,minor_radius=t/1000)
    o=bpy.context.object
    o.data.transform(Matrix.Rotation(math.pi/2,4,'X'))
    for p in o.data.polygons: p.use_smooth=True
    return finish(name,loc,m)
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
disk('Empunhadura',(0,0,-4),27,147,rubber,2)
for i in range(7): disk('Friso',(0,0,-64+19*i),28.5,5,graphite,.6)
box('Bloco óptico',(0,0,-125),(111,105,103),orange,14)
box('Para-choque',(0,0,-172),(122,115,25),rubber,8)
box('Aro',(0,0,-184),(107,100,6),steel,3)
disk('Óptica',(0,0,-188),46,6,black,1,32)
disk('Lente',(0,0,-191),41,2,cream,0,32)
box('Proteção traseira',(0,0,-78),(109,104,15),graphite,6)
disk('Gaxeta',(0,0,-69),37,12,rubber,2)
for s in [-1,1]:
    box('Painel',(s*55,0,-122),(5,67,60),graphite,2)
    for j in range(-2,3):
        box('Aleta',(s*58,j*11,-122),(4,5,44),black,1)
    for y in [-36,36]:
        disk('Parafuso',(s*39,y,-69),5,5,steel,.5,8)
        disk('Sextavado',(s*39,y,-66),2.6,2,black,0,6)
    box('Longarina',(s*34,53,-124),(8,6,68),graphite,2)
box('Botão',(0,54,-118),(37,8,39),rubber,4)
box('Acionador',(0,60,-118),(30,6,26),red,2)
for i in [-1,0,1]: box('Ranhura',(0,63,-118+i*6),(22,2,2),rubber,.4)
box('Bateria',(0,0,68),(73,72,42),orange,8)
box('Base',(0,0,89),(77,74,12),rubber,5)
box('Visor',(0,0,95),(59,34,4),steel,2)
box('LCD',(0,0,97),(54,29,3),black,1)
for s in [-1,1]:
    for j in [-1,1]: disk('Parafuso',(s*28,j*26,95),3,2,steel,.4,8)
    box('Canto',(s*28,33,66),(11,7,31),graphite,2)
box('Chapa',(0,37,67),(34,3,23),cream,1)
for j in range(-2,3): box('Aviso',(j*5,39,67),(2,1,16),black,0,.26)
bpy.context.view_layer.update()

# Compact indexed mesh for synchronous startup, including file:// builds.
# 3 int16 coordinates (0.01 mm), 3 signed normals and sRGB colour per vertex.
def pack(c):
    buf=bytearray()
    lookup={}
    indices=[]
    deps=bpy.context.evaluated_depsgraph_get()
    for obj in c.objects:
        ev=obj.evaluated_get(deps)
        mesh=ev.to_mesh()
        mesh.calc_loop_triangles()
        m=ev.matrix_world
        rot=m.to_3x3().inverted().transposed()
        col=materials[obj.data.materials[0].name]
        for tri in mesh.loop_triangles:
            for i in tri.loops:
                x,y,z=m@mesh.vertices[mesh.loops[i].vertex_index].co
                a,b,d=(rot@mesh.corner_normals[i].vector).normalized()
                raw=struct.pack('<3h3b3B',*[round(v*100000) for v in (x,z,-y)],*[round(v*127) for v in (a,d,-b)],*col)
                if raw not in lookup:
                    lookup[raw]=len(lookup)
                    buf.extend(raw)
                indices.append(lookup[raw])
        ev.to_mesh_clear()
    print(c.name,len(lookup),'vertices',len(indices)//3,'triangles')
    return base64.b64encode(struct.pack('<I',len(lookup))+buf+struct.pack('<%dH'%len(indices),*indices)).decode()
js='// Generated by scripts/equipment.py. Blender source dimensions are in millimetres.\n'
for name,c in [('respirator',mask),('torch',light)]:
    js+='export const '+name+' = "'+pack(c)+'";\n'
(Path(__file__).resolve().parent.parent/'src'/'equipment-data.js').write_text(js,encoding='utf8')
for obj in light.objects: obj.location.x+=.35
bpy.ops.wm.save_as_mainfile(filepath=str(out/'kit.blend'),compress=True)
