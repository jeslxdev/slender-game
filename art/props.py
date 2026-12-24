"""Atendente, carros, bomba e cadeira. Metros, no sistema do jogo, frente para +Z
(os carros apontam para +X, como nas vagas)."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

from kit import (G, J, Part, add_object, ball, from_object, fuse, lerp, linear, make, modify, occlusion,
                 recalc, reduce, rounded, rows, sculpt, sheet, smooth, tube)

V = Vector
gauss = lambda x, s: math.exp(-(x / s) ** 2)

# Materiais do carro e dos móveis, na ordem usada por src/themes.js.
PAINT, GLASS, DARK, METAL, LAMP, TAIL, AMBER, PLATE = range(8)


def lathe(center, profile, sides, axis="z", side=1, name="torno", caps=True):
    """Perfil [raio, avanço] girado em torno do eixo; `side` espelha o avanço."""
    verts, faces = [], []
    for r, d in profile:
        for j in range(sides):
            a = math.tau * j / sides
            u, w = r * math.cos(a), r * math.sin(a)
            p = {"z": (u, w, d * side), "y": (u, d * side, w), "x": (d * side, u, w)}[axis]
            verts.append(V(center) + V(p))
    for i in range(1, len(profile)):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a - sides, b - sides, b, a))
    if caps and profile[0][0] > 0:
        faces.append(tuple(range(sides)))
    if caps and profile[-1][0] > 0:
        faces.append(tuple(range(len(verts) - sides, len(verts))))
    ob = make(name, verts, faces)
    outward(ob)
    return ob


def outward(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def piece(ob, slot, sharp=40):
    part = from_object(ob, sharp)
    part.slot = slot
    return part


def tree_of(parts):
    pos, faces = [], []
    for p in parts:
        k = len(pos)
        pos += p.pos
        faces += [tuple(i + k for i in f) for f in p.faces]
    return BVHTree.FromPolygons(pos, faces)


def decal(tree, outline, axis, side, offset, slot, cols=2, lines=1):
    """Quadrilátero projetado sobre a lataria. `outline`: quatro cantos (h, v)
    em ordem baixo-trás, baixo-frente, alto-frente, alto-trás."""
    a, b, c, d = (V((*p, 0)) for p in outline)
    grid, coords = [], []
    for i in range(lines + 1):
        t = i / lines
        line = []
        for j in range(cols + 1):
            u = j / cols
            q = a.lerp(b, u).lerp(d.lerp(c, u), t)
            if axis == "z":
                start, ray = V((q.x, q.y, side * 3)), V((0, 0, -side))
            elif axis == "y":
                start, ray = V((q.x, 3, q.y)), V((0, -1, 0))
            else:
                start, ray = V((side * 4, q.y, q.x)), V((-side, 0, 0))
            hit, *_ = tree.ray_cast(start, ray)
            if hit is None:
                raise ValueError("projeção fora da peça: %s %s" % (axis, tuple(q)))
            # Afasta na direção da projeção: o adesivo não ondula com a normal.
            line.append(hit - ray * offset)
            coords.append((u, t))
        grid.append(line)
    part = sheet("adesivo", grid)
    want = V((0, 0, side)) if axis == "z" else V((0, 1, 0)) if axis == "y" else V((side, 0, 0))
    if sum((n.dot(want) for n in part.normal)) < 0:
        part.faces = [tuple(reversed(f)) for f in part.faces]
        recalc(part)
    part.uv, part.slot = coords, slot
    part.mapped = True
    return part


# ------------------------------------------------------------------ carros
LENGTH, WIDTH = 4.58, 1.84


def shell():
    """Lataria inferior: capô, laterais e porta-malas numa superfície só."""
    half = LENGTH / 2 - .03

    def top(x):
        if x > .95:
            return lerp(.965, .855, smooth(.95, 2.3, x)) + .012 * math.sin((x - .95) * 2.3)
        if x < -1.3:
            return lerp(.970, .905, smooth(-1.3, -2.3, x))
        return .968

    stations = [-1, -.98, -.93, -.84, -.62, -.40, 0, .40, .62, .84, .93, .98, 1]
    verts, faces, count = [], [], None
    for s in stations:
        x = s * half
        end = max(0, (abs(s) - .86) / .14)
        w = WIDTH / 2 - .012 - .012 * s * s - .125 * end ** 2.4
        t = top(x) - .075 * end ** 2.6
        low = .30 + .07 * end ** 2
        tuck = .045 * smooth(.62, 1, abs(s))
        section = [(0, low), (w - .10, low), (w - .025, low + .035), (w - .004, .50), (w, .62), (w - .004, .72),
                   (w - .022 - tuck * .3, .80), (w - .055 - tuck, t - .055), (w - .10 - tuck, t - .014),
                   (w - .20 - tuck, t + .004), (w * .45, t + .017), (0, t + .021)]
        ring = section + [(-a, b) for a, b in reversed(section[1:-1])]
        # Puxa a frente e a traseira para dentro perto do para-choque.
        verts += [(x - math.copysign(.028, s) * smooth(.66, .95, b) * end, b, a) for a, b in ring]
        count = len(ring)
    for i in range(1, len(stations)):
        for j in range(count):
            a, b = i * count + j, i * count + (j + 1) % count
            faces.append((a - count, b - count, b, a))
    faces.append(tuple(range(count)))
    faces.append(tuple(range(len(verts) - count, len(verts))))
    ob = make("lataria", verts, faces)
    outward(ob)
    cutters = []
    for x in (-1.43, 1.43):
        for s in (1, -1):
            cutters.append(lathe((x, .345, s * .80), [(.405, -.19), (.405, .19)], 22, "z", s, "caixa de roda"))
    for cut in cutters:
        mod = ob.modifiers.new("arco", "BOOLEAN")
        mod.operation, mod.solver, mod.object = "DIFFERENCE", "EXACT", cut
    from kit import apply
    apply(ob)
    for cut in cutters:
        bpy.data.objects.remove(cut)
    whole = from_object(ob, 32)
    paint, dark = split(whole, lambda c: any(
        math.hypot(c.x - x, c.y - .345) < .4045 and abs(c.z) > .6 for x in (-1.43, 1.43)) or c.y < .335)
    paint.slot, dark.slot = PAINT, DARK
    return paint, dark


def split(part, test):
    """Separa as faces cujo centro passa no teste."""
    sides = [[], []]
    for f in part.faces:
        c = sum((part.pos[i] for i in f), V()) / 3
        sides[int(test(c))].append(f)
    out = []
    for faces in sides:
        used = sorted({i for f in faces for i in f})
        remap = {i: k for k, i in enumerate(used)}
        out.append(Part(part.name, [part.pos[i] for i in used], [part.normal[i] for i in used],
                        [tuple(remap[i] for i in f) for f in faces]))
    return out


def cabin(wagon):
    """Cabine com cantos arredondados, colunas inclinadas e teto abaulado."""
    # [altura, x traseiro, x dianteiro, meia largura, raio do canto]
    # Entre 0,98 e 1,40 os lados são planos, para os vidros assentarem.
    back, top = (-2.00, -1.74) if wagon else (-1.52, -1.03)
    levels = [(.93, back - .02, 1.18, .862, .10), (.975, back, 1.13, .850, .10), (1.40, top, .60, .708, .10),
              (1.440, top + .05, .53, .672, .11), (1.464, top + .15, .42, .58, .12)]
    arc, sides = 4, 20
    verts, faces = [], []
    for y, x0, x1, w, r in levels:
        for q, (cx, cz) in enumerate(((x1 - r, w - r), (x0 + r, w - r), (x0 + r, r - w), (x1 - r, r - w))):
            for k in range(arc + 1):
                a = (q + k / arc) * math.pi / 2
                verts.append((cx + r * math.cos(a), y, cz + r * math.sin(a)))
    for i in range(1, len(levels)):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a - sides, b - sides, b, a))
    y, x0, x1, *_ = levels[-1]
    verts.append(((x0 + x1) / 2, 1.478, 0))
    last = (len(levels) - 1) * sides
    for j in range(sides):
        faces.append((last + j, last + (j + 1) % sides, len(verts) - 1))
    ob = make("cabine", verts, faces)
    outward(ob)
    part = piece(ob, PAINT, 50)
    tree = tree_of([part])
    out = [part]
    # Vidros sobre uma borracha um pouco maior.
    if wagon:
        side = [[(.17, 1.0), (.92, 1.0), (.53, 1.37), (.17, 1.375)], [(-.74, 1.0), (.08, 1.0), (.08, 1.375), (-.74, 1.375)],
                [(-1.80, 1.0), (-.83, 1.0), (-.83, 1.37), (-1.64, 1.37)]]
    else:
        side = [[(.17, 1.0), (.92, 1.0), (.53, 1.37), (.17, 1.375)], [(-1.24, 1.0), (.08, 1.0), (.08, 1.37), (-.93, 1.37)]]

    def grow(q, d):
        c = V((sum(p[0] for p in q) / 4, sum(p[1] for p in q) / 4))
        return [(p[0] + math.copysign(d, p[0] - c.x), p[1] + math.copysign(d, p[1] - c.y)) for p in q]
    for s in (1, -1):
        for q in side:
            out.append(decal(tree, grow(q, .018), "z", s, .003, DARK, 1, 2))
            out.append(decal(tree, q, "z", s, .008, GLASS, 1, 2))
    for s, low, high, wide, narrow in ((1, 1.0, 1.375, .70, .60), (-1, 1.02, 1.36, .68, .58)):
        q = [(-wide, low), (wide, low), (narrow, high), (-narrow, high)]
        out.append(decal(tree, grow(q, .02), "x", s, .003, DARK, 4, 2))
        out.append(decal(tree, q, "x", s, .009, GLASS, 4, 2))
    return out


TIRE = [(.205, .086), (.310, .099), (.345, .052), (.345, -.052), (.300, -.099)]
RIM = [(.215, .080), (.198, .094), (.172, .060), (.070, .086), (.0, .092)]


def wheels():
    out = []
    for x in (-1.43, 1.43):
        for s in (1, -1):
            at = (x, .345, s * .805)
            out.append(piece(lathe(at, TIRE, 16, "z", s, "pneu", False), DARK, 50))
            out.append(piece(lathe(at, RIM, 16, "z", s, "aro", False), METAL, 40))
            for k in range(5):
                a = k * math.tau / 5 + .3
                hole = lathe((x + .134 * math.cos(a), .345 + .134 * math.sin(a), s * (.805 + .066)),
                             [(.028, 0), (0, .003)], 6, "z", s, "furo", False)
                out.append(piece(hole, DARK))
    return out


def car(wagon):
    paint, dark = shell()
    body = tree_of([paint, dark])
    out = [paint, dark, *cabin(wagon), *wheels()]

    def box(center, size, radius, slot, segments=1, turn=None):
        out.append(piece(rounded(center, size, radius, "peca", segments, turn), slot, 45))
    seams = [.86, -.02, -.90] if not wagon else [.86, -.02, -.90]
    for s in (1, -1):
        for x in seams:
            lean = .10 if x == -.90 else 0
            out.append(decal(body, [(x - .007 + lean * .8, .40), (x + .007 + lean * .8, .40), (x + .007, .915), (x - .007, .915)], "z", s, .0030, DARK, 1, 4))
        # Friso de borracha entre as rodas e vinco cromado sob os vidros.
        out.append(decal(body, [(-.98, .555), (.98, .555), (.98, .605), (-.98, .605)], "z", s, .012, DARK, 4, 1))
        out.append(decal(body, [(-1.95, .895), (1.05, .895), (1.05, .912), (-1.95, .912)], "z", s, .005, METAL, 6, 1))
        for x in (.12, -.76):
            box((x, .795, s * .905), (.17, .030, .034), 0, METAL, 0)
            box((x, .795, s * .894), (.21, .056, .012), 0, DARK, 0)
        # Espelho retrovisor com haste.
        out.append(piece(ball((.80, 1.035, s * .955), (.055, .062, .095), "espelho", 8), PAINT, 60))
        box((.752, 1.035, s * .957), (.012, .078, .130), 0, METAL, 0)
        box((.80, .985, s * .88), (.05, .035, .10), 0, DARK, 0)
        # Para-lamas: lábio fino em volta da caixa de roda.
        for x in (-1.43, 1.43):
            grid = []
            for k in range(12):
                a = lerp(-.02, math.pi + .02, k / 11)
                line = []
                for r, d in ((.401, -.002), (.408, .011), (.434, -.004)):
                    px, py = x + r * math.cos(a), .345 + r * math.sin(a)
                    hit, *_ = body.ray_cast(V((x + .437 * math.cos(a), .345 + .437 * math.sin(a), s * 3)), V((0, 0, -s)))
                    line.append(V((px, py, (hit.z if hit else s * .9) + s * d)))
                grid.append(line)
            lip = sheet("para-lama", grid)
            if sum(n.z * s for n in lip.normal) < 0:
                lip.faces = [tuple(reversed(f)) for f in lip.faces]
                recalc(lip)
            lip.slot = PAINT
            out.append(lip)
    # Para-choques curvos que abraçam os cantos.
    for e in (1, -1):
        path = [(1.72, .92), (2.05, .928), (2.22, .885), (2.305, .76), (2.335, .45), (2.342, 0),
                (2.335, -.45), (2.305, -.76), (2.22, -.885), (2.05, -.928), (1.72, -.92)]
        path = [(1.95, .905), *path[2:9], (1.95, -.905)]
        bar = tube([(e * x, .44, z) for x, z in path], [(.082, .034)] * len(path), 8, (0, 1, 0), .6, "para-choque")
        outward(bar)
        out.append(piece(bar, DARK, 50))
        trim = tube([(e * (x + .030), .462, z * 1.018) for x, z in path], [(.013, .009)] * len(path), 4, (0, 1, 0), 1, "friso")
        outward(trim)
        out.append(piece(trim, METAL, 60))
        out.append(piece(rounded((e * 2.375, .50, 0), (.016, .125, .42), 0, "placa", 0), PLATE))
    front = body

    def lamp(e, z, y, size, slot, depth, turn):
        # Lentes retangulares com quina macia, giradas para acompanhar o canto.
        q = Matrix.Rotation(-e * math.copysign(turn, z), 3, "Z")
        part = piece(rounded((e * depth, y, z), size, .012 if slot != DARK else .006, "farol", 1, q), slot, 60)
        if slot != DARK:
            part.uv = [((co.z - z) / size[2] + .5, (co.y - y) / size[1] + .5) for co in part.pos]
            part.mapped = True
        out.append(part)

    def corner(e, s, y, slot):
        # Pisca no canto: assenta sobre a lataria, voltado para a diagonal.
        n = V((e * .72, 0, s * .69)).normalized()
        hit, *_ = front.ray_cast(V((e * 2.0, y, s * .60)) + n, -n)
        for grow, out_by, slot_ in ((.022, .004, DARK), (0, .012, slot)):
            c = hit - n * (.03 - out_by)
            turn = Matrix.Rotation(-math.atan2(n.z, n.x), 3, "Z")
            out.append(piece(rounded(c, (.06, .150 + grow, .100 + grow), .010, "pisca", 1, turn), slot_, 60))
    out.append(decal(front, [(-.44, .60), (.44, .60), (.44, .785), (-.44, .785)], "x", 1, .006, DARK, 6, 2))
    for k in range(4):
        y = .628 + k * .043
        out.append(decal(front, [(-.41, y), (.41, y), (.41, y + .013), (-.41, y + .013)], "x", 1, .018, METAL, 6, 1))
    for s in (1, -1):
        lamp(1, s * .600, .692, (.10, .195, .300), DARK, 2.215, .10)
        lamp(1, s * .585, .692, (.10, .155, .225), LAMP, 2.228, .10)
        corner(1, s, .692, AMBER)
        lamp(-1, s * .600, .712, (.10, .185, .300), DARK, 2.215, .10)
        lamp(-1, s * .580, .712, (.10, .150, .210), TAIL, 2.226, .10)
        corner(-1, s, .712, AMBER)
        # Limpadores e vincos do capô.
        out.append(piece(tube([(1.20, .975, s * .58), (1.11, 1.010, s * .30), (1.095, 1.012, s * .05)], [.008, .007, .005], 4), DARK))
        out.append(decal(body, [(1.24, s * .610), (2.05, s * .575), (2.05, s * .587), (1.24, s * .622)], "y", 1, .0035, DARK, 5, 1))
    out.append(decal(body, [(1.20, -.66), (1.212, -.66), (1.212, .66), (1.20, .66)], "y", 1, .0025, DARK, 1, 6))
    if not wagon:
        out.append(decal(body, [(-1.62, -.66), (-1.608, -.66), (-1.608, .66), (-1.62, .66)], "y", 1, .0025, DARK, 1, 6))
    else:
        for s in (1, -1):
            rail = tube([(-1.62, 1.468, s * .57), (-1.54, 1.548, s * .57), (.12, 1.552, s * .57), (.20, 1.468, s * .57)],
                        [.014, .016, .016, .014], 7, (0, 0, 1))
            outward(rail)
            out.append(piece(rail, METAL, 60))
        for x in (-1.2, -.25):
            bar = tube([(x, 1.552, -.57), (x, 1.560, 0), (x, 1.552, .57)], [.013] * 3, 6, (1, 0, 0))
            outward(bar)
            out.append(piece(bar, METAL, 60))
    for p in out:
        if not getattr(p, "mapped", False):
            p.uv = [(co.x / 4.8 + .5, min(1, max(0, co.y / 1.5))) for co in p.pos]
    return out


# ------------------------------------------------------------------ bomba de gasolina
def pump():
    out = []

    def box(center, size, radius, slot, segments=2):
        out.append(piece(rounded(center, size, radius, "peca", segments), slot, 45))
    box((0, 1.10, 0), (.70, 1.64, .53), .075, PAINT, 2)
    box((0, 2.00, 0), (.75, .24, .58), .085, PLATE, 2)
    box((0, .325, 0), (.74, .16, .57), .045, DARK, 1)
    for s in (1, -1):
        box((0, 1.555, s * .262), (.52, .37, .035), .015, DARK, 1)
        face = [(-.215 * s, 1.465), (.215 * s, 1.465), (.215 * s, 1.675), (-.215 * s, 1.675)]
        grid = [[V((lerp(face[0][0], face[1][0], u), y, s * .2815)) for u in (0, 1)] for y in (1.465, 1.675)]
        screen = sheet("visor", grid)
        screen.uv, screen.slot, screen.mapped = [(0, 0), (1, 0), (0, 1), (1, 1)], GLASS, True
        out.append(screen)
        box((0, 1.16, s * .268), (.54, .12, .030), .012, METAL, 1)
        for x in (-.15, 0, .15):
            box((x, 1.16, s * .288), (.085, .058, .022), 0, DARK, 0)
    # Mangueira e bico no coldre, do lado de fora (+X).
    path = [(.33, 1.80, .03), (.46, 1.76, 0), (.555, 1.60, -.05), (.60, 1.20, -.10), (.615, .80, -.15), (.585, .52, -.20),
            (.51, .405, -.24), (.43, .43, -.27), (.385, .62, -.285), (.375, .86, -.27), (.385, 1.02, -.22)]
    hose = tube(path, [.024] * len(path), 8, (0, 0, 1))
    modify(hose, "SUBSURF", levels=1)
    hose = reduce(hose, 180)
    hose.slot = DARK
    out.append(hose)
    box((.375, 1.10, -.10), (.07, .30, .17), .025, DARK, 1)
    nozzle = fuse([tube([(.385, 1.00, -.22), (.395, 1.10, -.17), (.40, 1.19, -.10), (.40, 1.20, -.02)], [.030, .034, .032, .024], 12),
                   tube([(.40, 1.20, -.03), (.40, 1.17, .05), (.40, 1.10, .10)], [.016, .014, .012], 10)], "bico", .008, 2)
    nozzle = reduce(nozzle, 90)
    nozzle.slot = AMBER
    out.append(nozzle)
    for p in out:
        if not getattr(p, "mapped", False):
            p.uv = [(co.x * .9 + co.z * .7 + .5, min(1, max(0, (co.y - .25) / 1.9))) for co in p.pos]
    return out


# ------------------------------------------------------------------ cadeira de escritório
def chair():
    out = []
    # Assento e encosto estofados: caixas moles com a borda caída.
    seat = rounded((0, .47, .01), (.50, .085, .48), .04, "assento", 3)
    modify(seat, "SUBSURF", levels=1)
    sculpt(seat, lambda p, n: (-.014 * gauss(math.hypot(p.x, p.z), .16) if n.y > .5 else 0) - .012 * smooth(.17, .25, p.z) * max(0, n.y), 1)
    out.append(reduce(seat, 150))
    back = rounded((0, .82, -.205), (.46, .42, .075), .035, "encosto", 3)
    modify(back, "SUBSURF", levels=1)
    for v in back.data.vertices:
        p = J(v.co)
        v.co = G((p.x * (1 - .10 * smooth(.85, 1.03, p.y)), p.y, p.z + .45 * p.x * p.x + .10 * (p.y - .82) ** 2 - .10 * (p.y - .82)))
    back.data.update()
    out.append(reduce(back, 150))
    for p in out:
        p.slot = DARK
    arm = tube([(0, .42, -.10), (0, .43, -.24), (0, .50, -.285), (0, .66, -.275), (0, .80, -.245)], [(.034, .012)] * 5, 8, (1, 0, 0))
    outward(arm)
    out.append(piece(arm, METAL, 50))
    out.append(piece(lathe((0, 0, 0), [(.0, .10), (.052, .10), (.050, .15), (.028, .17), (.028, .30), (.021, .30), (.021, .43)], 8, "y"), METAL, 40))
    for i in range(5):
        a = i * math.tau / 5
        c, s = math.cos(a), math.sin(a)
        leg = tube([(c * .03, .125, s * .03), (c * .15, .115, s * .15), (c * .275, .078, s * .275)], [(.026, .018), (.021, .014), (.015, .011)], 6, (-s, 0, c))
        outward(leg)
        out.append(piece(leg, METAL, 50))
        wheel = lathe((c * .276, .036, s * .276), [(.027, -.024), (.036, 0), (.027, .024)], 7, "x")
        out.append(piece(wheel, DARK, 45))
    for p in out:
        p.uv = [(co.x + .5, min(1, max(0, co.y))) for co in p.pos]
    return out


# ------------------------------------------------------------------ atendente
def clerk():
    """Magro e curvado, com as mãos espalmadas no balcão. Volta corpo e cabeça."""
    shirt, apron = 0x44523f, 0x7a2a22
    torso = rows([[.90, .150, .105], [1.02, .148, .108], [1.16, .146, .106, 0, .005], [1.32, .168, .112, 0, .010],
                  [1.44, .182, .112, 0, .008], [1.52, .158, .096, 0, .006], [1.575, .085, .075, 0, .012], [1.60, .062, .062, 0, .016]], 36, .92)
    limbs, hands = [], []
    for s in (1, -1):
        m = lambda p: V((s * p[0], p[1], p[2]))
        a, b, c = m((.175, 1.475, .005)), m((.285, 1.235, .02)), m((.262, 1.135, .285))
        limbs.append(tube([m((.03, 1.49, 0)), m((.12, 1.495, 0)), a, a.lerp(b, .35), a.lerp(b, .8), b, b.lerp(c, .18), b.lerp(c, .6), b.lerp(c, .94)],
                          [.062, .064, .062, .054, .050, .052, .050, .043, .043], 20, (1, 0, 0)))
        palm = [tube([b.lerp(c, .88), c, c + V((0, -.012, .045)), c + V((0, -.020, .092))], [(.024, .022), (.024, .019), (.036, .016), (.038, .012)], 14, (1, 0, 0))]
        for k, l in enumerate((.070, .082, .078, .060)):
            base = c + V((s * (.029 - k * .0195), -.018, .085))
            fan = V((s * (.018 - k * .012), 0, 1)).normalized()
            palm.append(tube([base - fan * .02, base, base + fan * l * .45 + V((0, .009, 0)), base + fan * l * .8 + V((0, 0, 0)), base + fan * l + V((0, -.008, 0))],
                             [.009, .0098, .0088, .0078, .004], 9, (1, 0, 0)))
        palm.append(tube([c + V((-s * .018, -.008, .02)), c + V((-s * .046, -.016, .05)), c + V((-s * .060, -.024, .085))], [.012, .0105, .006], 9, (0, 1, 0)))
        hand = reduce(fuse(palm, "mao", .0035, 2), 330)
        hands.append(hand)
    body = fuse([torso, *limbs], "camisa", .009, 5)

    def folds(p, n):
        arm = smooth(.17, .23, abs(p.x))
        d = p.y - 1.24
        ring = math.atan2(p.z, abs(p.x) - .28)
        k = .0055 * arm * gauss(d, .07) * math.sin(d * 105 + p.z * 70 + ring)
        k += .0045 * (1 - arm) * gauss(p.y - 1.08, .10) * math.sin(p.y * 90 + p.x * 20 + 4 * noise.noise(p * 8))
        return k + .003 * noise.noise(p * 13)
    sculpt(body, folds)
    body = reduce(body, 1250)
    legs = [rows([[.86, .150, .105], [.93, .152, .107], [.97, .150, .106]], 24)]
    for s in (1, -1):
        legs.append(tube([(s * .075, .92, 0), (s * .085, .70, .004), (s * .088, .45, .002), (s * .088, .10, -.004), (s * .088, .06, -.004)],
                         [(.074, .090), (.070, .078), (.056, .064), (.056, .066), (.058, .070)], 18))
        legs.append(tube([(s * .088, .045, -.05), (s * .088, .045, .03), (s * .092, .038, .13), (s * .094, .032, .18)],
                         [(.040, .042), (.043, .044), (.044, .036), (.022, .020)], 14))
    legs = reduce(fuse(legs, "calca", .010, 4), 620)
    tree = BVHTree.FromPolygons(body.pos + [p for p in legs.pos], body.faces + [tuple(i + len(body.pos) for i in f) for f in legs.faces])

    def bib(data, lift, cols=8, sub=2):
        fine = []
        for a, b in zip(data, data[1:]):
            fine += [[lerp(p, q, i / sub) for p, q in zip(a, b)] for i in range(sub)]
        fine.append(data[-1])
        grid = []
        for y, x0, x1 in fine:
            line = []
            for j in range(cols + 1):
                x = lerp(x0, x1, j / cols)
                hit, *_ = tree.ray_cast(V((x, y, .5)), V((0, 0, -1)))
                z = hit.z if hit else 0
                line.append(V((x, y, z + lift + (.006 * math.sin(x * 60 + 1) if y < .95 else 0))))
            grid.append(line)
        part = sheet("avental", grid)
        if sum(n.z for n in part.normal) < 0:
            part.faces = [tuple(reversed(f)) for f in part.faces]
            recalc(part)
        return part
    # Prende o avental à silhueta para não cair no vão entre as pernas.
    apron_part = bib([[.66, -.115, .115], [.82, -.135, .135], [.96, -.140, .140], [1.10, -.135, .135], [1.20, -.112, .112], [1.42, -.095, .095]], .010)
    for i, p in enumerate(apron_part.pos):
        if p.y < .97:
            apron_part.pos[i] = V((p.x, p.y, max(p.z, .118 - .9 * p.x * p.x)))
    recalc(apron_part)
    straps = [bib([[1.40, s * .080 - .012, s * .080 + .012], [1.50, s * .070 - .012, s * .070 + .012], [1.545, s * .058 - .011, s * .058 + .011]], .007, 2) for s in (1, -1)]
    neck = reduce(fuse([tube([(0, 1.52, .008), (0, 1.57, .018), (0, 1.62, .030), (0, 1.69, .034)], [(.054, .054), (.047, .050), (.047, .053), (.050, .056)], 20)], "pescoco", .006, 2), 180)
    collar = tube([(0, 1.530, .012), (0, 1.575, .018), (0, 1.603, .024), (0, 1.600, .023)], [(.092, .084), (.070, .070), (.062, .065), (.053, .056)], 22)
    collar = reduce(collar, 170)
    parts = [(body, shirt), (legs, 0x1b1a18), (apron_part, apron), *((p, apron) for p in straps), (neck, 0xa89b88), (collar, 0x4f5e49),
             *((h, 0xb7ab98) for h in hands)]
    shade([p for p, _ in parts], [c for _, c in parts])
    return [p for p, _ in parts], clerk_head()


KEY = V((-.30, .80, .55)).normalized()


def shade(parts, colors, reach=.22):
    for p, code, ao in zip(parts, colors, occlusion(parts, reach, 40)):
        base = linear(code) if isinstance(code, int) else None
        tone = []
        for co, n, a in zip(p.pos, p.normal, ao):
            light = (.30 + .70 * a) * (.42 + .62 * max(0, n.dot(KEY)) + .14 * max(0, n.z))
            tone.append([c * light for c in (base or code(co, n))])
        p.color = tone


def clerk_head():
    """Origem no centro da cabeça. Órbitas fundas e um sorriso largo demais."""
    skull = [ball((0, .035, -.012), (.082, .108, .102), "cranio", 36),
             tube([(0, .03, .018), (0, -.030, .026), (0, -.075, .034), (0, -.108, .044), (0, -.124, .048)], [(.076, .068), (.072, .064), (.060, .052), (.040, .036), (.020, .018)], 28),
             tube([(0, .035, .082), (0, .000, .098), (0, -.022, .108), (0, -.034, .092)], [(.010, .012), (.011, .014), (.0155, .014), (.011, .010)], 14)]
    for s in (1, -1):
        skull.append(ball((s * .046, -.014, .060), (.027, .020, .026), "maca", 16))
        skull.append(ball((s * .080, -.004, -.010), (.010, .028, .017), "orelha", 14))
    ob = fuse(skull, "rosto", .0035, 5)

    def carve(p, n):
        ax = abs(p.x)
        k = -.017 * gauss(ax - .034, .017) * gauss(p.y - .012, .015) * smooth(.02, .06, p.z)
        k += .006 * gauss(p.y - .036, .009) * gauss(ax - .034, .026) * smooth(.03, .07, p.z)
        k -= .005 * gauss(ax - .060, .018) * gauss(p.y + .050, .026) * smooth(-.01, .04, p.z)
        curve = p.y + .071 - 7.5 * p.x * p.x
        k -= .0065 * gauss(curve, .0055) * smooth(.050, .040, ax) * smooth(.02, .05, p.z)
        k += .0022 * gauss(curve - .013, .006) * smooth(.052, .03, ax) * smooth(.02, .05, p.z)
        k -= .003 * gauss(ax - .030 - (-.03 - p.y) * .5, .005) * gauss(p.y + .042, .022) * smooth(.03, .06, p.z)
        return k
    sculpt(ob, carve, 0)
    face = reduce(ob, 1300)

    def skin(co, n):
        ax = abs(co.x)
        base = linear(0xbdb09c)
        dark = linear(0x120d0a)
        curve = co.y + .071 - 7.5 * co.x * co.x
        k = .93 * gauss(ax - .034, .0165) * gauss(co.y - .012, .0145) * smooth(.03, .06, co.z)
        k = max(k, .95 * gauss(curve, .0055) * smooth(.052, .042, ax) * smooth(.02, .05, co.z))
        k = max(k, .22 * gauss(ax - .060, .022) * gauss(co.y + .058, .030) * smooth(0, .04, co.z))
        return [lerp(a, b, min(1, k)) for a, b in zip(base, dark)]
    # Dentes: faixa clara dentro da boca.
    tree = BVHTree.FromPolygons(face.pos, face.faces)
    grid = []
    for i in range(3):
        line = []
        for j in range(17):
            x = lerp(-.040, .040, j / 16)
            y = -.071 + 7.5 * x * x + lerp(-.0032, .0032, i / 2) * (1 - (x / .044) ** 4)
            hit, *_ = tree.ray_cast(V((x, y, .4)), V((0, 0, -1)))
            line.append(V((x, y, hit.z + .0012)))
        grid.append(line)
    teeth = sheet("dentes", grid)
    cap = rows([[.066, .092, .112, 0, -.012], [.082, .094, .114, 0, -.012], [.108, .091, .110, 0, -.013], [.138, .074, .090, 0, -.014],
                [.156, .046, .056, 0, -.014], [.163, .012, .015, 0, -.014]], 24)
    cap = reduce(cap, 230)
    visor = []
    for t in range(5):
        line = []
        for j in range(13):
            a = lerp(-1.05, 1.05, j / 12)
            r = t / 4
            line.append(V((.092 * math.sin(a), .082 - .014 * r - .026 * math.sin(a) ** 2 * r, -.012 + .112 * math.cos(a) + .068 * r * math.cos(a) ** .8)))
        visor.append(line)
    peak = sheet("aba", visor)
    if sum(n.y for n in peak.normal) < 0:
        peak.faces = [tuple(reversed(f)) for f in peak.faces]
        recalc(peak)
    under = Part("aba baixo", [p - V((0, .005, 0)) for p in peak.pos], [-n for n in peak.normal], [tuple(reversed(f)) for f in peak.faces])
    parts = [face, teeth, cap, peak, under]
    shade(parts, [skin, lambda co, n: [c * (.55 + .45 * (math.cos(co.x * 760) > -.72)) for c in linear(0xcfc3a0)], 0x7a2a22, 0x6b231c, 0x2b0f0c], .10)
    return parts
