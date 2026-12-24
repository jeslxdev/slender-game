"""Ferramentas comuns aos modelos orgânicos. Coordenadas em metros, no sistema do jogo:
X para a direita, Y para cima e Z para a frente. G() converte para o Blender."""
import base64
import json
import math
import struct
import zlib

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def G(p):
    return Vector((p[0], -p[2], p[1]))


def J(p):
    """Do Blender para o jogo."""
    return Vector((p[0], p[2], -p[1]))


def smooth(a, b, v):
    k = min(1, max(0, (v - a) / (b - a)))
    return k * k * (3 - 2 * k)


def lerp(a, b, k):
    return a + (b - a) * k


def linear(code):
    rgb = [(code >> s & 255) / 255 for s in (16, 8, 0)]
    return [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]


def add_object(name, mesh, coll=None):
    ob = bpy.data.objects.new(name, mesh)
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def make(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([G(v) for v in verts], [], faces)
    mesh.update()
    return add_object(name, mesh)


def tube(points, radii, sides=24, across=(1, 0, 0), power=1.0, name="tubo"):
    """Seções elípticas ao longo de uma curva. O primeiro raio segue o eixo `across`."""
    pts = [Vector(p) for p in points]
    verts, faces = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        a = Vector(across)
        u = (a - t * a.dot(t)).normalized()
        w = u.cross(t)
        r = radii[i]
        ra, rb = r if isinstance(r, (tuple, list)) else (r, r)
        for j in range(sides):
            q = math.tau * j / sides
            c, s = math.cos(q), math.sin(q)
            c = math.copysign(abs(c) ** power, c)
            s = math.copysign(abs(s) ** power, s)
            verts.append(p + u * ra * c + w * rb * s)
    for i in range(1, n):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a - sides, b - sides, b, a))
    faces.append(tuple(range(sides - 1, -1, -1)))
    faces.append(tuple(range((n - 1) * sides, n * sides)))
    return make(name, verts, faces)


def rows(data, sides=40, power=1.0, name="corpo"):
    """Contorno vertical: [altura, meia largura, meia profundidade, x, z]."""
    pts = [(r[3] if len(r) > 3 else 0, r[0], r[4] if len(r) > 4 else 0) for r in data]
    verts, faces = [], []
    for (x, y, z), r in zip(pts, data):
        for j in range(sides):
            q = math.tau * j / sides
            c, s = math.cos(q), math.sin(q)
            verts.append((x + r[1] * math.copysign(abs(c) ** power, c), y,
                          z + r[2] * math.copysign(abs(s) ** power, s)))
    for i in range(1, len(pts)):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a, b, b - sides, a - sides))
    faces.append(tuple(range(sides)))
    faces.append(tuple(range(len(verts) - 1, len(verts) - sides - 1, -1)))
    return make(name, verts, faces)


def ball(center, radius, name="esfera", segments=24):
    bm = bmesh.new()
    r = radius if isinstance(radius, (tuple, list)) else (radius,) * 3
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=segments // 2, radius=1,
                              matrix=Matrix.Translation(G(center)) @ Matrix.Diagonal((r[0], r[2], r[1], 1)))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return add_object(name, mesh)


def rounded(center, size, radius, name="caixa", segments=2, turn=None):
    """Caixa com cantos arredondados."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((size[0], size[2], size[1], 1)))
    if radius:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=radius, segments=segments,
                        profile=.5, affect="EDGES")
    if turn:
        bmesh.ops.transform(bm, matrix=turn.to_4x4(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=G(center), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return add_object(name, mesh)


def apply(ob):
    """Aplica os modificadores sem depender do contexto da interface."""
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(ob.evaluated_get(deps), depsgraph=deps)
    old = ob.data
    ob.modifiers.clear()
    ob.data = mesh
    if not old.users:
        bpy.data.meshes.remove(old)
    return ob


def modify(ob, kind, **settings):
    mod = ob.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(mod, key, value)
    return apply(ob)


def join(objects, name):
    bm = bmesh.new()
    for ob in objects:
        bm.from_mesh(ob.data)
        bpy.data.objects.remove(ob)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return add_object(name, mesh)


def fuse(objects, name, voxel, relax=6, factor=.5):
    """Funde volumes que se cruzam numa pele só, sem emendas."""
    ob = join(objects, name)
    modify(ob, "REMESH", mode="VOXEL", voxel_size=voxel, use_smooth_shade=True)
    if relax:
        modify(ob, "SMOOTH", factor=factor, iterations=relax)
    return ob


def sculpt(ob, offset, relax=1):
    """Desloca cada ponto pela normal. `offset` recebe posição e normal no jogo."""
    mesh = ob.data
    normals = [v.normal.copy() for v in mesh.vertices]
    for v, n in zip(mesh.vertices, normals):
        v.co += n * offset(J(v.co), J(n))
    mesh.update()
    if relax:
        modify(ob, "SMOOTH", factor=.4, iterations=relax)
    return ob


def reduce(ob, triangles):
    """Reduz para `triangles` e guarda as normais da malha detalhada."""
    high = ob.data.copy()
    tree = KDTree(len(high.vertices))
    for v in high.vertices:
        tree.insert(v.co, v.index)
    tree.balance()
    total = sum(len(p.vertices) - 2 for p in high.polygons)
    modify(ob, "TRIANGULATE")
    if triangles < total:
        modify(ob, "DECIMATE", ratio=triangles / total, use_collapse_triangulate=True)
    normals = []
    for v in ob.data.vertices:
        acc = Vector()
        for _, i, d in tree.find_n(v.co, 6):
            acc += high.vertices[i].normal / (d + 1e-4)
        normals.append(acc.normalized())
    bpy.data.meshes.remove(high)
    return Part(ob.name, [J(v.co) for v in ob.data.vertices], [J(n) for n in normals],
                [tuple(p.vertices) for p in ob.data.polygons], ob)


class Part:
    """Malha final em coordenadas do jogo, com cor e pesos por vértice."""

    def __init__(self, name, pos, normal, faces, ob=None):
        self.name, self.pos, self.normal, self.faces, self.ob = name, pos, normal, faces, ob
        self.color = [(1, 1, 1)] * len(pos)
        self.weights = [{} for _ in pos]
        self.uv = [(0, 0)] * len(pos)
        self.slot = 0

    def paint(self, fn):
        self.color = [fn(p, n) for p, n in zip(self.pos, self.normal)]
        return self

    def mirror(self, swap):
        m = lambda v: Vector((-v[0], v[1], v[2]))
        out = Part(self.name + "'", [m(p) for p in self.pos], [m(n) for n in self.normal],
                   [tuple(reversed(f)) for f in self.faces])
        out.color, out.uv, out.slot = list(self.color), list(self.uv), self.slot
        out.weights = [{swap(b): w for b, w in ws.items()} for ws in self.weights]
        return out


def from_object(ob, sharp=40):
    """Mantém arestas vivas: separa vértices onde o ângulo passa de `sharp` graus."""
    mesh = ob.data
    mesh.shade_smooth()
    mesh.set_sharp_from_angle(angle=math.radians(sharp))
    mesh.calc_loop_triangles()
    lookup, pos, nor, faces = {}, [], [], []
    normals = mesh.corner_normals
    for tri in mesh.loop_triangles:
        face = []
        for i in tri.loops:
            co, n = mesh.vertices[mesh.loops[i].vertex_index].co, normals[i].vector
            key = (mesh.loops[i].vertex_index, *(round(c * 50) for c in n))
            if key not in lookup:
                lookup[key] = len(pos)
                pos.append(J(co))
                nor.append(J(n))
            face.append(lookup[key])
        if len(set(face)) == 3:
            faces.append(tuple(face))
    return Part(ob.name, pos, nor, faces, ob)


def sheet(name, grid, closed=False):
    """Superfície a partir de linhas de pontos; normais calculadas da própria grade."""
    cols = len(grid[0])
    pos = [Vector(p) for line in grid for p in line]
    faces = []
    for i in range(1, len(grid)):
        for j in range(1, cols):
            a, b, c, d = (i-1)*cols+j-1, (i-1)*cols+j, i*cols+j, i*cols+j-1
            faces += [(a, b, c), (a, c, d)]
    part = Part(name, pos, [Vector() for _ in pos], faces)
    recalc(part)
    return part


def recalc(part):
    acc = [Vector() for _ in part.pos]
    for f in part.faces:
        a, b, c = (part.pos[i] for i in f)
        n = (b - a).cross(c - a)
        for i in f:
            acc[i] += n
    part.normal = [n.normalized() if n.length else Vector((0, 1, 0)) for n in acc]


def occlusion(parts, reach=.35, rays=40, floor=None):
    """Sombra de contato por raios, gravada nas cores."""
    pos, faces = [], []
    for p in parts:
        k = len(pos)
        pos += p.pos
        faces += [tuple(i + k for i in f) for f in p.faces]
    tree = BVHTree.FromPolygons(pos, faces)
    golden = math.pi * (3 - math.sqrt(5))
    sphere = []
    for i in range(rays * 2):
        y = 1 - (i + .5) / rays
        r = math.sqrt(1 - y * y)
        sphere.append(Vector((r * math.cos(i * golden), y, r * math.sin(i * golden))))
    result = []
    for p in parts:
        shade = []
        for co, n in zip(p.pos, p.normal):
            start, hit, total = co + n * .004, 0, 0
            for d in sphere:
                w = d.dot(n)
                if w <= .05:
                    continue
                total += w
                loc, _, _, dist = tree.ray_cast(start, d, reach)
                if loc is not None:
                    hit += w * (1 - dist / reach) ** .7
            shade.append(1 - hit / total if total else 1)
        result.append(shade)
    return result


def nearest_weights(source, part):
    """Peças costuradas sobre a roupa seguem os ossos do tecido embaixo delas."""
    tree = KDTree(len(source.pos))
    for i, p in enumerate(source.pos):
        tree.insert(p, i)
    tree.balance()
    for k, p in enumerate(part.pos):
        acc = {}
        for _, i, d in tree.find_n(p, 4):
            for bone, w in source.weights[i].items():
                acc[bone] = acc.get(bone, 0) + w / (d + .003)
        part.weights[k] = acc
    return part


def stream(values, size):
    """Diferenças por componente em zigue-zague, com bytes baixos e altos separados."""
    low, high = bytearray(), bytearray()
    for c in range(size):
        last = 0
        for v in values[c::size]:
            d = (v - last + 32768) % 65536 - 32768
            last = v
            d = (d << 1 if d >= 0 else -2 * d - 1) & 65535
            low.append(d & 255)
            high.append(d >> 8)
    return bytes(low + high)


def in_order(faces):
    """Triângulos vizinhos em sequência e vértices pela ordem de uso: comprime e desenha melhor."""
    around = {}
    for t, f in enumerate(faces):
        for v in f:
            around.setdefault(v, []).append(t)
    done, out, order = set(), [], {}
    for first in range(len(faces)):
        queue = [first]
        while queue:
            t = queue.pop()
            if t in done:
                continue
            done.add(t)
            f = faces[t]
            # Começa pelo vértice mais recente, sem inverter o sentido.
            turn = max(range(3), key=lambda i: order.get(f[i], -1))
            f = [f[(turn + i) % 3] for i in range(3)]
            for v in f:
                order.setdefault(v, len(order))
            out.append(f)
            queue += [n for v in f for n in around[v] if n not in done]
    return [[order[v] for v in f] for f in out], sorted(order, key=order.get)


def pack(parts, colors=False, uv=False, skin=None, unit=.0001):
    """Fluxos separados e comprimidos. `skin` é a ordem dos ossos."""
    parts = sorted(parts, key=lambda p: p.slot)
    pos, nor, col, tex, ids, wei, index, slots = [], [], [], [], [], [], [], {}
    base = 0
    for p in parts:
        triangles = [(f[0], f[i], f[i + 1]) for f in p.faces for i in range(1, len(f) - 1)]
        faces, order = in_order(triangles)
        for i in order:
            pos += [round(c / unit) for c in p.pos[i]]
            nor += [round(max(-1, min(1, c)) * 127) for c in p.normal[i]]
            if colors:
                # Raiz quadrada: mais níveis nos tons escuros do paletó.
                col += [round(math.sqrt(max(0, min(1, c))) * 255) for c in p.color[i]]
            if uv:
                tex += [round(max(0, min(1, c)) * 4095) for c in p.uv[i]]
            if skin:
                best = sorted(p.weights[i].items(), key=lambda w: -w[1])[:4]
                total = sum(w for _, w in best)
                if total <= 0:
                    raise ValueError("vértice sem osso em " + p.name)
                q = [round(w / total * 255) for _, w in best]
                q[0] += 255 - sum(q)
                ids += [skin.index(b) for b, _ in best] + [0] * (4 - len(best))
                wei += q + [0] * (4 - len(best))
        # Cada índice conta quantos vértices atrás do próximo inédito ele está.
        fresh = 0
        for f in faces:
            for v in f:
                index.append(fresh - v)
                fresh = max(fresh, v + 1)
        slots.setdefault(p.slot, [p.slot, []])[1].append([len(order), len(faces) * 3])
        base += len(order)
    if base > 65535 or max(map(abs, pos)) > 32767:
        raise ValueError("malha grande demais")
    raw = bytes(v & 255 for v in index) + bytes(v >> 8 for v in index)
    raw += stream(pos, 3) + stream(nor, 3) + stream(col, 3) + stream(tex, 2) + stream(ids, 4) + stream(wei, 4)
    return {"vertices": base, "indices": len(index), "color": int(colors), "uv": int(uv),
            "skin": int(bool(skin)), "slots": list(slots.values()),
            "data": base64.b64encode(zlib.compress(raw, 9)).decode()}


def keep(name, parts, at=(0, 0, 0), rig=None):
    """Guarda as malhas finais numa coleção do .blend, com cores e pesos."""
    group = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    for p in parts:
        mesh = bpy.data.meshes.new(p.name)
        mesh.from_pydata([G(co) for co in p.pos], [], p.faces)
        mesh.shade_smooth()
        tint = mesh.color_attributes.new("Cor", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(p.color):
            tint.data[i].color = (*c, 1)
        key = "Cor por vértice" if any(c != (1, 1, 1) for c in p.color) else "Material %d" % p.slot
        m = bpy.data.materials.get(key)
        if not m:
            m = bpy.data.materials.new(key)
            if key.startswith("Cor"):
                m.use_nodes = True
                node = m.node_tree.nodes.new("ShaderNodeVertexColor")
                node.layer_name = "Cor"
                shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
                m.node_tree.links.new(node.outputs["Color"], shader.inputs["Base Color"])
        mesh.materials.append(m)
        ob = bpy.data.objects.new(p.name, mesh)
        group.objects.link(ob)
        ob.location = G(at)
        if rig:
            for i, ws in enumerate(p.weights):
                for bone, w in ws.items():
                    if w > 0:
                        (ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)).add([i], w, "REPLACE")
            ob.modifiers.new("Esqueleto", "ARMATURE").object = rig


def save(path):
    for a in bpy.data.actions:
        a.use_fake_user = True
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    print("%s %.0f KB" % (path.name, path.stat().st_size / 1024))


def write(path, script, content):
    body = ",\n".join("  %s: %s" % (json.dumps(k), json.dumps(v, ensure_ascii=False, separators=(",", ":")))
                      for k, v in content.items())
    path.write_text("// Gerado por %s.\nexport default {\n%s\n};\n" % (script, body), encoding="utf8", newline="\n")
    print("%s %.0f KB" % (path.name, path.stat().st_size / 1024))
