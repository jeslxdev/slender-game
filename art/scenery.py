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
        (";", "36443e", "Solo", .08), ("#B", "867a60", "Limites", high),
        ("CKAPL", "6b5350", "Obstáculos", 1.2)]:
        bm = bmesh.new()
        if cells == ";":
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

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "MATERIAL"
            space.shading.show_cavity = True
            space.region_3d.view_distance = 18
bpy.ops.wm.save_as_mainfile(filepath=str(Path("Slender-Cenarios.blend").resolve()), compress=True)
