"""O Slender: corpo contínuo, esqueleto e quatro animações.

Rodar na raiz do projeto: blender -b --factory-startup --python-exit-code 1 -P art/figures.py
"""
import math

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector, noise
from mathutils.bvhtree import BVHTree

from kit import (G, J, Part, add_object, ball, fuse, lerp, linear, modify, nearest_weights,
                 occlusion, recalc, reduce, rounded, rows, sculpt, sheet, smooth, tube)

V = Vector
gauss = lambda x, s: math.exp(-(x / s) ** 2)

# ---------------------------------------------------------------- esqueleto
SHOULDER, ELBOW, WRIST = V((.198, 1.915, -.008)), V((.385, 1.435, -.03)), V((.525, .893, .012))
ARM_DOWN = (WRIST - ELBOW).normalized()
# Mão em coordenadas próprias: -Y para os dedos, +Z para o polegar, -X para a palma.
HAND = Matrix((V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)))).to_quaternion()
HAND = V((0, -1, 0)).rotation_difference(ARM_DOWN)
FINGERS = {
    # nome: (z na palma, y da base, comprimento, raio)
    "ind": (.032, -.108, .182, .0098), "med": (.011, -.114, .204, .0100),
    "anu": (-.011, -.110, .192, .0095), "min": (-.031, -.099, .152, .0084),
}
THUMB = [V((-.004, -.026, .030)), V((-.014, -.075, .066)), V((-.026, -.142, .082))]


def hand_point(p):
    return WRIST + HAND @ V(p)


def finger_points(name):
    z, y, length, _ = FINGERS[name]
    base = V((0, y, z))
    mid = base + V((-.004, -length * .47, z * .10))
    tip = mid + V((-.020, -length * .53, -z * .04))
    return [base, mid, tip]


BONES = {}


def bone(name, head, tail, parent=None):
    BONES[name] = (V(head), V(tail), parent)


bone("hips", (0, 1.21, 0), (0, 1.36, 0))
bone("spine", (0, 1.36, 0), (0, 1.62, 0), "hips")
bone("chest", (0, 1.62, 0), (0, 1.97, -.008), "spine")
bone("neck", (0, 1.985, -.008), (0, 2.09, .008), "chest")
bone("head", (0, 2.09, .008), (0, 2.42, .03), "neck")
for s, side in ((1, "E"), (-1, "D")):
    m = lambda p: V((s * p[0], p[1], p[2]))
    bone("clav." + side, m((.035, 1.945, .01)), m(SHOULDER), "chest")
    bone("arm." + side, m(SHOULDER), m(ELBOW), "clav." + side)
    bone("fore." + side, m(ELBOW), m(WRIST), "arm." + side)
    bone("hand." + side, m(WRIST), m(hand_point((0, -.1, 0))), "fore." + side)
    for f in FINGERS:
        a, b, c = (m(hand_point(p)) for p in finger_points(f))
        bone(f + "1." + side, a, b, "hand." + side)
        bone(f + "2." + side, b, c, f + "1." + side)
    a, b, c = (m(hand_point(p)) for p in THUMB)
    bone("pol1." + side, a, b, "hand." + side)
    bone("pol2." + side, b, c, "pol1." + side)
    bone("thigh." + side, m((.1, 1.2, 0)), m((.1, .642, .012)), "hips")
    bone("shin." + side, m((.1, .642, .012)), m((.1, .085, -.005)), "thigh." + side)
    bone("foot." + side, m((.1, .085, -.005)), m((.112, .025, .135)), "shin." + side)
    bone("toe." + side, m((.112, .025, .135)), m((.118, .02, .235)), "foot." + side)
    bone("tail1." + side, m((.155, 1.26, -.05)), m((.20, .98, -.11)), "hips")
    bone("tail2." + side, m((.20, .98, -.11)), m((.24, .66, -.17)), "tail1." + side)
bone("tail1.C", (0, 1.26, -.12), (0, .98, -.2), "hips")
bone("tail2.C", (0, .98, -.2), (0, .66, -.27), "tail1.C")
ORDER = list(BONES)


def flip(name):
    return name[:-1] + {"E": "D", "D": "E"}.get(name[-1], name[-1]) if name[-2:-1] == "." else name


def armature():
    data = bpy.data.armatures.new("Esqueleto")
    ob = add_object("Slender", data)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in BONES.items():
        b = data.edit_bones.new(name)
        b.head, b.tail = G(head), G(tail)
        if parent:
            b.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for b in ob.pose.bones:
        b.rotation_mode = "QUATERNION"
    return ob


def bind(rig, part, allowed):
    """Pesos por difusão de calor do Blender, limitados aos ossos da peça."""
    for b in rig.data.bones:
        b.use_deform = b.name in allowed
    ob = part.ob
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    names = {g.index: g.name for g in ob.vertex_groups}
    missing = 0
    for v in ob.data.vertices:
        w = {names[g.group]: g.weight for g in v.groups if g.weight > .004}
        if not w:
            missing += 1
            co = J(v.co)

            def away(name):
                a, b, _ = BONES[name]
                d = b - a
                k = min(1, max(0, (co - a).dot(d) / d.length_squared))
                return (co - a - d * k).length
            best = min(allowed, key=away)
            w = {best: 1}
        part.weights[v.index] = w
    if missing:
        print("  pesos por proximidade:", part.name, missing)
    for b in rig.data.bones:
        b.use_deform = True


# ---------------------------------------------------------------- roupa
def along(p, a, b):
    d = b - a
    k = (p - a).dot(d) / d.length_squared
    return k, (p - a - d * min(1, max(0, k)))


def cloth_noise(p, scale):
    return noise.noise(p * scale + V((3.1, 7.7, 1.3)))


def jacket():
    body = rows([
        [1.085, .200, .146, 0, -.004], [1.12, .203, .148, 0, -.004], [1.22, .193, .140], [1.32, .174, .126],
        [1.42, .157, .116], [1.52, .160, .119], [1.64, .178, .129, 0, -.002],
        [1.76, .200, .139, 0, -.006], [1.86, .206, .138, 0, -.010], [1.93, .172, .118, 0, -.012],
        [1.975, .118, .098, 0, -.010], [2.012, .086, .084, 0, -.006], [2.03, .078, .078, 0, -.004],
    ], 48, .94)
    # A frente abre em curva abaixo do último botão.
    for v in body.data.vertices:
        p = J(v.co)
        if p.y < 1.2 and p.z > 0:
            v.co.z += .13 * gauss(p.x, .062) * smooth(1.2, 1.085, p.y)
    parts = [body]
    for s in (1, -1):
        m = lambda p: V((s * p[0], p[1], p[2]))
        a, b, c = m(SHOULDER), m(ELBOW), m(WRIST)
        end = b.lerp(c, .955)
        parts.append(tube([m((.02, 1.925, -.012)), m((.115, 1.940, -.012)), m((.186, 1.922, -.010)),
                           a.lerp(b, .10), a.lerp(b, .30), a.lerp(b, .55), a.lerp(b, .82), b,
                           b.lerp(c, .12), b.lerp(c, .35), b.lerp(c, .65), b.lerp(c, .88), end],
                          [.078, .078, (.079, .083), (.074, .083), (.063, .073), (.058, .067), (.055, .061),
                           (.055, .060), (.056, .061), (.054, .059), (.049, .053), (.047, .050), (.048, .051)],
                          28, (1, 0, 0)))
    ob = fuse(parts, "paleto", .0085, 7)

    def folds(p, n):
        s = 1 if p.x > 0 else -1
        a, b, c = (V((s * q[0], q[1], q[2])) for q in (SHOULDER, ELBOW, WRIST))
        k, off = along(p, a, b)
        k2, off2 = along(p, b, c)
        sleeve = smooth(.205, .25, abs(p.x)) if p.y > 1.2 else 1
        depth = 0
        if sleeve > 0 and abs(p.x) > .2:
            d = (k - 1) * .51 if off.length < off2.length and k < 1 else max(0, k2) * .56
            ring = math.atan2(p.z - b.z, (p.x - b.x) * s)
            inner = .55 + .45 * math.sin(ring)
            warp = 5 * cloth_noise(p + V((s, 0, 0)), 9)
            depth += sleeve * .0050 * gauss(d, .10) * inner * math.sin(d * 92 + 1.9 * math.sin(ring + .4) + s + warp)
            depth += sleeve * .0024 * gauss(d - .47, .075) * math.sin(d * 105 + 2 * math.sin(ring * 1.5) + warp)
            depth += sleeve * .0034 * gauss(d + .45, .10) * math.sin(ring * 3 + d * 40 + warp)
        torso = 1 - sleeve if p.y > 1.2 else (1 if abs(p.x) < .3 else 0)
        front = smooth(0, .06, p.z)
        # Tecido repuxado em volta do botão e caimento nas laterais.
        dx, dy = p.x, p.y - 1.46
        r = math.hypot(dx, dy)
        depth += torso * front * .0050 * gauss(r - .085, .075) * math.sin(math.atan2(dy, dx) * 7 + 1.2)
        depth += torso * .0040 * gauss(p.y - 1.40, .10) * smooth(.06, .15, abs(p.x)) * math.sin(p.y * 82 + p.z * 26 + 5 * cloth_noise(p, 8))
        depth += torso * smooth(1.32, 1.12, p.y) * .0040 * math.sin(math.atan2(p.x, p.z) * 7 + 2 * cloth_noise(p, 5))
        back = smooth(0, -.06, p.z)
        depth += torso * back * .0045 * gauss(p.y - 1.78, .14) * math.sin(p.x * 48 + p.y * 9)
        # Sobreposição do lado esquerdo sobre o direito.
        if p.y < 1.60:
            depth += torso * front * .0045 * smooth(-.004, .004, p.x + .012) * smooth(.09, .03, p.x)
        return depth + .0022 * cloth_noise(p, 14)
    sculpt(ob, folds)
    return reduce(ob, 3500)


def trousers():
    parts = [rows([[1.07, .155, .104], [1.14, .166, .112], [1.24, .160, .110], [1.34, .148, .102]], 32, .92)]
    for s in (1, -1):
        parts.append(tube([(s*.085, 1.25, 0), (s*.096, 1.14, .002), (s*.1, .96, .006), (s*.1, .78, .010),
                           (s*.1, .642, .014), (s*.1, .54, .004), (s*.1, .38, -.010), (s*.1, .20, -.006),
                           (s*.1, .105, .004), (s*.1, .088, .006)],
                          [(.076, .09), (.087, .099), (.077, .090), (.067, .078), (.062, .070), (.061, .070),
                           (.061, .073), (.061, .070), (.064, .078), (.064, .079)], 26))
    ob = fuse(parts, "calca", .0085, 5)

    def folds(p, n):
        if p.y > 1.16:
            return 0
        s = 1 if p.x > 0 else -1
        ring = math.atan2(p.z, (p.x - s * .1))
        d = p.y - .642
        depth = .0055 * gauss(d + .02, .085) * (.45 - .55 * math.sin(ring)) * math.sin(d * 120 + 1.7 * math.cos(ring))
        # Quebra da barra sobre o sapato.
        depth += .0085 * gauss(p.y - .17, .070) * math.sin(p.y * 96 + 1.4 * math.sin(ring + s))
        depth += .0045 * gauss(p.y - 1.07, .09) * math.sin((p.y * .8 + abs(p.x)) * 85)
        # Vinco passado na frente e atrás.
        depth += .0050 * (gauss(math.cos(ring), .14)) * smooth(1.05, .9, p.y)
        return depth + .002 * cloth_noise(p, 13)
    sculpt(ob, folds)
    return reduce(ob, 1750)


def shoe():
    s = 1
    upper = tube([(.1, .118, -.012), (.1, .082, -.012), (.101, .060, .010), (.104, .052, .060),
                  (.110, .046, .115), (.115, .041, .170), (.118, .037, .215), (.119, .034, .238)],
                 [(.050, .055), (.045, .056), (.040, .046), (.041, .034), (.044, .029), (.041, .025),
                  (.030, .019), (.012, .010)], 24)
    heel = ball((.1, .046, -.040), (.041, .040, .040))
    top = fuse([upper, heel], "sapato", .005, 4)
    top = reduce(top, 330)
    sole = tube([(.1, .012, -.078), (.1, .012, -.068), (.1, .012, -.03), (.102, .012, .03), (.111, .012, .10),
                 (.117, .012, .17), (.121, .012, .225), (.122, .012, .246), (.122, .012, .252)],
                [(.010, .012), (.034, .012), (.043, .012), (.040, .012), (.050, .012), (.049, .012),
                 (.034, .012), (.016, .012), (.004, .010)], 18, (1, 0, 0), .8)
    sole = reduce(sole, 150)
    return top, sole


def hand():
    palm = tube([(0, .055, 0), (0, .01, 0), (-.001, -.03, .001), (-.002, -.068, .001), (-.002, -.100, 0), (-.002, -.116, 0)],
                [(.021, .025), (.018, .024), (.018, .034), (.0165, .041), (.0135, .042), (.008, .038)], 26)
    pieces = [palm]
    for name, (z, y, length, r) in FINGERS.items():
        a, b, c = finger_points(name)
        d = (c - b)
        path = [a + V((0, .035, 0)), a, a.lerp(b, .3), a.lerp(b, .75), b, b + d * .18, b + d * .42,
                b + d * .52, b + d * .64, b + d * .86, c]
        k = [.95, 1.22, .86, .84, 1.14, .82, .78, .92, .72, .52, .16]
        pieces.append(tube(path, [r * q for q in k], 14))
    a, b, c = THUMB
    pieces.append(tube([a + V((.004, .018, -.014)), a, a.lerp(b, .5), b, b.lerp(c, .3), b.lerp(c, .55), b.lerp(c, .85), c],
                       [.013, .0155, .0125, .0128, .0098, .0098, .0062, .0018], 14))
    ob = fuse(pieces, "mao", .0025, 3)

    def bones(p, n):
        # Tendões no dorso e pele funda entre eles.
        back = smooth(.2, .7, n.x)
        depth = 0
        if -.105 < p.y < .01:
            spread = p.z / lerp(.55, 1, smooth(0, -.1, p.y))
            depth = .0017 * back * math.cos(spread * math.tau / .0212) * smooth(.01, -.03, p.y)
        return depth - .0010 * back
    sculpt(ob, bones, 1)
    ob.data.transform(Matrix.Translation(G(WRIST)) @ (
        Matrix.Rotation(0, 4, "X") @ blender_rotation(HAND).to_matrix().to_4x4()))
    return reduce(ob, 1050)


def blender_rotation(q):
    return Quaternion((q.w, q.x, -q.z, q.y))


def game_rotation(q):
    return Quaternion((q.w, q.x, q.z, -q.y))


def neck():
    ob = fuse([tube([(0, 1.97, -.010), (0, 2.03, -.004), (0, 2.085, .006), (0, 2.13, .016), (0, 2.19, .026)],
                    [(.062, .062), (.052, .055), (.047, .051), (.050, .056), (.052, .058)], 30)], "pescoco", .005, 2)

    def tendons(p, n):
        ring = math.atan2(p.x, p.z)
        cord = gauss(abs(ring) - .62 - (p.y - 2.0) * 3.2, .17) + .6 * gauss(ring, .13)
        return .0052 * cord * smooth(1.99, 2.04, p.y) - .003 * gauss(abs(ring) - .3, .16)
    sculpt(ob, tendons, 1)
    return reduce(ob, 420)


# ---------------------------------------------------------------- peças costuradas
def stitched(base):
    tree = BVHTree.FromPolygons(base.pos, base.faces)

    def front(x, y, offset):
        hit, normal, _, _ = tree.ray_cast(V((x, y, 1)), V((0, 0, -1)))
        if hit is None:
            raise ValueError("fora do paletó: %.3f %.3f" % (x, y))
        if normal.z < 0:
            normal = -normal
        return hit + normal * offset

    def strip(name, data, offset, side=1, cols=6, roll=0, sub=3):
        """Linhas [y, borda interna, borda externa] projetadas sobre o tecido."""
        fine = []
        for a, b in zip(data, data[1:]):
            fine += [[lerp(a[k], b[k], i / sub) for k in range(3)] for i in range(sub)]
        fine.append(data[-1])
        grid = []
        for i, (y, a, b) in enumerate(fine):
            line = []
            for j in range(cols + 1):
                u = j / cols
                edge = smooth(0, .2, u) * smooth(1, .8, u)
                lift = offset * (.35 + .65 * edge) + roll * math.sin(math.pi * u) * math.sin(math.pi * i / (len(fine) - 1))
                line.append(front(side * lerp(a, b, u), y, lift))
            grid.append(line if side > 0 else line[::-1])
        part = sheet(name, grid)
        for i, n in enumerate(part.normal):
            if n.z < 0:
                part.faces = [tuple(reversed(f)) for f in part.faces]
                recalc(part)
                break
        return part
    out = []

    def put(part, color):
        part.tint = color
        out.append(nearest_weights(base, part))
    ivory, wine, satin, dark = 0xcbc6b4, 0x7c1519, 0x3f3f4b, 0x101014
    put(strip("camisa", [[1.60, -.004, .004], [1.70, -.032, .032], [1.82, -.062, .062], [1.92, -.084, .084],
                         [1.975, -.090, .090], [2.000, -.080, .080], [2.020, -.066, .066]], .0035, cols=10), ivory)
    put(strip("gravata", [[1.605, -.004, .004], [1.66, -.024, .024], [1.72, -.031, .031], [1.84, -.024, .024],
                          [1.95, -.015, .015], [1.972, -.014, .014]], .010, cols=6, roll=.004), wine)
    knot = strip("no", [[1.966, -.013, .013], [1.984, -.021, .021], [2.004, -.026, .026], [2.014, -.022, .022]],
                 .016, cols=6, roll=.007)
    put(knot, 0x6a1115)
    for s in (1, -1):
        put(strip("lapela", [[1.575, .002, .010], [1.63, .008, .044], [1.70, .028, .078], [1.79, .050, .116],
                             [1.86, .064, .139], [1.888, .070, .150], [1.894, .072, .118], [1.915, .078, .112],
                             ], .0085, s, 7, .006), satin)
        put(strip("gola", [[1.900, .076, .134], [1.925, .080, .138], [1.955, .084, .116], [1.990, .078, .092]],
                  .0100, s, 5, .004, 2), satin)
        put(strip("colarinho", [[1.945, .040, .046], [1.970, .024, .062], [1.995, .016, .066], [2.012, .018, .058]],
                  .0125, s, 5, .002, 2), 0xe2dcc9)
        put(strip("bolso", [[1.262, .072, .142], [1.270, .072, .143], [1.286, .072, .143]], .006, s, 5, 0, 1), dark)
    put(strip("lenco", [[1.768, .090, .128], [1.776, .090, .129], [1.790, .092, .127], [1.803, .101, .112]], .006, 1, 5, .003, 1), 0x9d9888)
    for y in (1.555, 1.46, 1.365):
        p = front(.012, y, .003)
        b = reduce(ball(p, (.0105, .0105, .0055), "botao", 12), 60)
        put(b, dark)
    return out


def tails():
    """Abas longas e rasgadas, presas à cintura e com fenda nas costas."""
    out = []
    for s in (1, -1):
        cols, lines, grid = 34, 8, []
        for i in range(lines + 1):
            t = i / lines
            line = []
            for j in range(cols + 1):
                u = j / cols
                a = 1.18 + u * 1.90 + t * .10 * math.sin(u * 8)
                tear = max(0, math.sin(j * .83 + s * .7)) ** 5 * .13 + max(0, math.sin(j * .37 + s)) ** 9 * .16 + .025 * math.sin(j * 1.9 + s)
                length = .26 + .40 * smooth(0, .75, u) - tear
                pleat = math.sin(23 * u + s) * .55 + math.sin(51 * u + 2 * t) * .25
                r = 1 + t ** 1.25 * (.42 + .10 * pleat) + .02
                x = s * math.sin(a) * .176 * r
                z = math.cos(a) * .130 * r - t * t * .10
                line.append(V((x, 1.27 - t * length - .02 * t * pleat, z)))
            grid.append(line if s < 0 else line[::-1])
        part = sheet("abas", grid)
        for k, p in enumerate(part.pos):
            down = smooth(1.27, 1.02, p.y)
            low = smooth(1.05, .74, p.y)
            center = smooth(.17, .02, abs(p.x))
            side = "E" if s > 0 else "D"
            w = {"hips": 1 - down}
            for name, share in ((side, 1 - center), ("C", center)):
                w["tail1." + name] = down * (1 - low) * share
                w["tail2." + name] = down * low * share
            part.weights[k] = {b: v for b, v in w.items() if v > .004}
        out.append(part)
    return out


# ---------------------------------------------------------------- cabeça
HEAD_CENTER, HEAD_SIZE = V((0, 2.246, .032)), V((.122, .202, .151))


def head():
    """Rosto vazio: cavidades rasas sob a pele esticada, sem olhos nem boca."""
    cols, lines = 52, 38
    pos, uv, faces = [], [], []
    for i in range(lines + 1):
        v = i / lines
        for j in range(cols + 1):
            u = j / cols
            # Mais colunas na frente do rosto (u = .25).
            u -= .045 * math.sin((u - .25) * math.tau)
            x = -math.cos(u * math.tau) * math.sin(v * math.pi)
            y = math.cos(v * math.pi)
            z = math.sin(u * math.tau) * math.sin(v * math.pi)
            ax, front = abs(x), max(0, z)
            jaw = 1 - .36 * smooth(.12, -1, y) - .05 * gauss(y + .30, .16)
            cheek = .060 * gauss(ax - .56, .20) * gauss(y + .16, .17) * smooth(-.1, .5, z)
            temple = -.055 * gauss(ax - .80, .20) * gauss(y - .28, .22)
            nx = x * (jaw + cheek + temple)
            nz = z * (.97 if z > 0 else jaw * 1.02) + .13 * max(0, -y)
            brow = .040 * gauss(y - .20, .085) * gauss(ax - .30, .30)
            socket = -.150 * gauss(ax - .37, .165) * gauss(y - .035, .125)
            bridge = .085 * gauss(x, .115) * gauss(y + .07, .22)
            under = -.050 * gauss(ax - .47 + .22 * y, .12) * gauss(y + .42, .20)
            mouth = -.030 * gauss(y + .49, .055) * gauss(x, .30) + .018 * gauss(y + .60, .08) * gauss(x, .24)
            stretch = .0055 * math.sin(58 * x + 7 * y) * smooth(-.15, -.55, y) * front
            nz += (brow + socket + bridge + under + mouth) * smooth(0, .45, z) + stretch
            pos.append(V((nx, y, nz)))
            uv.append((u if 0 <= u <= 1 else min(1, max(0, u)), 1 - v))
            if i and j:
                a, b, c, d = (i-1)*(cols+1)+j-1, (i-1)*(cols+1)+j, i*(cols+1)+j, i*(cols+1)+j-1
                if i > 1:
                    faces.append((a, d, b))
                if i < lines:
                    faces.append((d, c, b))
    part = Part("cabeca", [V((p.x * HEAD_SIZE.x, p.y * HEAD_SIZE.y, p.z * HEAD_SIZE.z)) for p in pos],
                [V() for _ in pos], faces)
    recalc(part)
    # Costura e polos compartilham a normal.
    seam = {}
    for k, p in enumerate(part.pos):
        key = tuple(round(c * 5000) for c in p)
        seam.setdefault(key, []).append(k)
    for group in seam.values():
        n = sum((part.normal[k] for k in group), V()).normalized()
        for k in group:
            part.normal[k] = n
    part.uv = uv
    shade = occlusion([part], .16, 64)[0]
    key, tone = V((-.42, .62, .66)).normalized(), []
    for p, n, unit, ao in zip(part.pos, part.normal, pos, shade):
        ax, front = abs(unit.x), max(0, unit.z)
        light = .20 + .74 * max(0, n.dot(key)) + .10 * max(0, n.z)
        hollow = gauss(ax - .37, .19) * gauss(unit.y - .03, .15) * smooth(.1, .6, unit.z)
        gaunt = gauss(ax - .50 + .24 * unit.y, .11) * gauss(unit.y + .42, .21) * front
        line = gauss(unit.y + .49, .035) * gauss(unit.x, .24) * front
        pleat = (.5 + .5 * math.sin(58 * unit.x + 7 * unit.y)) * smooth(-.2, -.6, unit.y) * front
        value = light * (.35 + .65 * ao) * (1 - .62 * hollow) * (1 - .36 * gaunt) * (1 - .34 * line) * (1 - .10 * pleat)
        value = max(.02, value)
        tone.append((value * .87, value * .82, value * .71))
    part.color = tone
    return part


# ---------------------------------------------------------------- animação
class Pose:
    """Cinemática direta no sistema do jogo, com IK de dois ossos para pernas e braços."""

    def __init__(self):
        self.local = {b: Quaternion() for b in ORDER}
        self.shift = V()

    def turn(self, name, x=0, y=0, z=0):
        self.local[name] = Euler((x, y, z), "XYZ").to_quaternion() @ self.local[name]

    def world(self, name):
        q, chain = Quaternion(), []
        while name:
            chain.append(name)
            name = BONES[name][2]
        for b in reversed(chain):
            q = q @ self.local[b]
        return q

    def at(self, name):
        parent = BONES[name][2]
        if not parent:
            return BONES[name][0] + self.shift
        return self.at(parent) + self.world(parent) @ (BONES[name][0] - BONES[parent][0])

    def face(self, name, q):
        """Orienta o osso no mundo, qualquer que seja a pose do pai."""
        parent = BONES[name][2]
        self.local[name] = self.world(parent).inverted() @ q

    def reach(self, upper, lower, end, target, pole, hinge):
        a, rest_mid, rest_end = self.at(upper), BONES[lower][0], BONES[end][0]
        d1, d2 = rest_mid - BONES[upper][0], rest_end - rest_mid
        l1, l2 = d1.length, d2.length
        line = target - a
        length = min(line.length, (l1 + l2) * .9985)
        line.normalize()
        pole = (pole - line * pole.dot(line)).normalized()
        k = (l1 * l1 - l2 * l2 + length * length) / (2 * length)
        mid = a + line * k + pole * math.sqrt(max(0, l1 * l1 - k * k))
        tip = a + line * length
        axis = line.cross(-pole).normalized()

        def frame(d, h):
            d = d.normalized()
            h = (h - d * h.dot(d)).normalized()
            return Matrix((d, h, d.cross(h))).transposed().to_quaternion()
        self.face(upper, frame(mid - a, axis) @ frame(d1, V(hinge)).inverted())
        self.face(lower, frame(tip - mid, axis) @ frame(d2, V(hinge)).inverted())
        return tip


SIDES = ((1, "E"), (-1, "D"))
STRIDE = 2.24  # metros por ciclo: casa com o relógio de passos de main.js
ANKLE = V((0, .085, -.005))
HEEL, BALL = V((0, 0, -.07)), V((0, 0, .145))


def rot_x(a):
    return Quaternion((1, 0, 0), a)


def step(u):
    """Tornozelo relativo ao quadril e inclinação do pé em um ciclo."""
    def stance(u):
        ground = STRIDE * (.262 - u)
        if u < .075:
            pitch, pivot = -.33 * (1 - smooth(0, .075, u)), HEEL
        else:
            pitch, pivot = .98 * smooth(.27, .57, u) ** 1.25, BALL
        spot = pivot + rot_x(pitch) @ (ANKLE - pivot)
        return V((0, spot.y, spot.z + ground)), pitch
    lift = .55
    if u <= lift:
        return stance(u)
    k = (u - lift) / (1 - lift)
    a, pa = stance(lift)
    b, pb = stance(0)
    va, vb = (stance(lift)[0] - stance(lift - .01)[0]) / .01, (stance(.01)[0] - b) / .01
    span = 1 - lift
    h = lambda p, q, m, n: ((2*k**3 - 3*k*k + 1) * p + (k**3 - 2*k*k + k) * m * span
                            + (-2*k**3 + 3*k*k) * q + (k**3 - k*k) * n * span)
    pitch = lerp(pa, pb, smooth(0, .92, k))
    y = h(a.y, b.y, va.y, vb.y) + .045 * math.sin(math.pi * k) ** 2
    return V((0, max(y, ANKLE.y + .02 * math.sin(math.pi * k)), h(a.z, b.z, va.z, vb.z))), pitch


def fingers(p, side, curl, spread=0, ripple=0, t=0):
    s = 1 if side == "E" else -1
    axis = HAND if s > 0 else mirror_rotation(HAND)
    for k, name in enumerate(FINGERS):
        c = curl + ripple * math.sin(t - k * .75)
        fan = spread * (1.5 - k) * .5
        # Fechar gira em torno do eixo Z da mão; abrir, em torno do X.
        for joint, amount in (("1.", c * .85), ("2.", c * 1.2)):
            q = Euler((-fan if joint == "1." else 0, 0, -s * amount), "XYZ").to_quaternion()
            p.local[name + joint + side] = axis @ q @ axis.inverted()
    for joint, amount in (("pol1.", .35), ("pol2.", .7)):
        q = Euler((-spread * .5 if joint == "pol1." else 0, 0, -s * curl * amount), "XYZ").to_quaternion()
        p.local[joint + side] = axis @ q @ axis.inverted()


def mirror_rotation(q):
    return Quaternion((q.w, q.x, -q.y, -q.z))


def legs(p, place):
    for s, side in SIDES:
        spot, pitch = place(side)
        q = rot_x(pitch) if pitch else Quaternion()
        q = Quaternion((0, 1, 0), s * .10) @ q
        p.reach("thigh." + side, "shin." + side, "foot." + side, spot, V((s * .10, .05, 1)), (1, 0, 0))
        p.face("foot." + side, q)
        # A ponta do sapato dobra quando o calcanhar sobe.
        p.local["toe." + side] = rot_x(-max(0, pitch) * .92)


def hang(p, side, forward=0, out=0, bend=.20):
    """Braços compridos soltos ao lado do corpo."""
    s = 1 if side == "E" else -1
    p.local["arm." + side] = Euler((-.05 - forward, 0, s * (-.235 + out)), "XYZ").to_quaternion()
    p.local["fore." + side] = Euler((-bend, 0, s * (-.10)), "XYZ").to_quaternion()
    p.local["hand." + side] = Euler((-.05, s * -.25, s * .10), "XYZ").to_quaternion()


def walk(phase):
    p = Pose()
    c, sn = math.cos(phase), math.sin(phase)
    p.shift = V((-.016 * sn, -.105 + .012 * math.cos(2 * phase + .5), 0))
    p.turn("hips", .05, -.085 * c, .028 * sn)
    p.turn("spine", .085, .060 * c, -.020 * sn)
    p.turn("chest", .075, .105 * c, -.022 * sn)
    p.turn("neck", -.02, -.04 * c, .02 * sn)
    p.turn("head", -.12 + .018 * math.cos(2 * phase), -.04 * c, .055 + .015 * sn)

    def place(side):
        u = (phase / math.tau + (0 if side == "E" else .5)) % 1
        spot, pitch = step(u)
        return V(((1 if side == "E" else -1) * .082, spot.y, spot.z)), pitch
    legs(p, place)
    for s, side in SIDES:
        # O antebraço chega um pouco depois do ombro.
        swing, lag = -s * c, -s * math.cos(phase - .55)
        hang(p, side, .02 + .17 * swing, .13, .46 + .12 * lag)
        p.turn("clav." + side, 0, s * .03 * c, s * .012 * math.cos(2 * phase))
        fingers(p, side, .20 + .05 * lag, .10, .05, phase + s)
        p.local["tail1." + side] = Euler((.10 + .10 * math.cos(2 * phase - .9), 0, s * .05 * math.sin(phase - .6)), "XYZ").to_quaternion()
        p.local["tail2." + side] = Euler((.15 + .16 * math.cos(2 * phase - 1.9), 0, .10 * math.sin(phase - 1.4)), "XYZ").to_quaternion()
    p.local["tail1.C"] = Euler((.14 + .08 * math.cos(2 * phase - 1), 0, .07 * math.sin(phase - .7)), "XYZ").to_quaternion()
    p.local["tail2.C"] = Euler((.20 + .16 * math.cos(2 * phase - 2.1), 0, .13 * math.sin(phase - 1.6)), "XYZ").to_quaternion()
    return p


def stand(p, spread=.105):
    legs(p, lambda side: (V(((1 if side == "E" else -1) * spread, ANKLE.y, .045 if side == "E" else -.04)), 0))


def idle(a):
    """Parado: respira devagar, inclina a cabeça e tamborila os dedos."""
    p = Pose()
    breath = math.sin(2 * a)
    p.shift = V((.010 * math.sin(a), -.018 + .003 * breath, 0))
    p.turn("hips", .01, .02 * math.sin(a), .010 * math.sin(a))
    p.turn("spine", .035 + .008 * breath, 0, -.012 * math.sin(a))
    p.turn("chest", .035 - .016 * breath, .02 * math.sin(a + .6), 0)
    # Pequeno estalo do pescoço uma vez por ciclo.
    snap = smooth(2.0, 2.16, a) * (1 - smooth(4.3, 5.4, a))
    p.turn("neck", .02, 0, .03 * math.sin(a) + .07 * snap)
    p.turn("head", .01, .05 * math.sin(a + 1), .07 + .035 * math.sin(a) + .20 * snap)
    stand(p)
    for s, side in SIDES:
        hang(p, side, .03 + .012 * breath, .10 + .012 * math.sin(a + s), .20 + .02 * math.sin(a + s))
        p.turn("clav." + side, 0, 0, s * .022 * breath)
        fingers(p, side, .16, .12, .13, 4 * a + s)
        p.local["tail1." + side] = Euler((.03 * math.sin(a - .5), 0, s * .03 * math.sin(2 * a)), "XYZ").to_quaternion()
        p.local["tail2." + side] = Euler((.05 * math.sin(a - 1.2), 0, .05 * math.sin(2 * a - .8)), "XYZ").to_quaternion()
    p.local["tail1.C"] = Euler((.03 * math.sin(a), 0, .03 * math.sin(2 * a - .4)), "XYZ").to_quaternion()
    p.local["tail2.C"] = Euler((.06 * math.sin(a - .9), 0, .06 * math.sin(2 * a - 1.2)), "XYZ").to_quaternion()
    return p


def claw(p, side, target, pole, aim, twist, curl, spread, t=0, ripple=0):
    """Mão dirigida: `aim` é a direção dos dedos, `twist` gira a palma."""
    s = 1 if side == "E" else -1
    m = lambda q: V((s * q[0], q[1], q[2]))
    p.reach("arm." + side, "fore." + side, "hand." + side, m(target), m(pole), (-1, 0, 0))
    down = ARM_DOWN if s > 0 else m(ARM_DOWN)
    q = down.rotation_difference(m(aim).normalized())
    p.face("hand." + side, Quaternion(m(aim).normalized(), s * twist) @ q)
    fingers(p, side, curl, spread, ripple, t)


def threat(a):
    """Perto da presa: curvado, com os braços erguidos e os dedos abertos."""
    p = Pose()
    p.shift = V((0, -.03, 0))
    p.turn("spine", .13 + .012 * math.sin(a), 0, .015 * math.sin(a))
    p.turn("chest", .17 + .015 * math.sin(2 * a), .03 * math.sin(a), 0)
    p.turn("neck", -.06, 0, .06)
    p.turn("head", -.17, .05 * math.sin(a), .16 + .05 * math.sin(a + 1))
    stand(p)
    for s, side in SIDES:
        k = math.sin(a + s * .9)
        p.turn("clav." + side, 0, -s * .10, s * .10)
        claw(p, side, (.36 + .02 * k, 1.66 + .035 * k + (.05 if s > 0 else -.03), .86 + .03 * math.sin(2 * a + s)),
             V((1, -.55, -.35)), (-.16, .30 + .08 * k, 1), .95, .30, .62, 3 * a + s, .13)
    return p


def seize(t):
    """Captura: a cabeça tomba, o corpo avança e as mãos fecham sobre a lente."""
    p = Pose()
    tilt = smooth(.18, .53, t)
    load = smooth(.46, .60, t) * (1 - smooth(.60, .70, t))
    lunge = smooth(.61, .78, t)
    creep = smooth(.80, 1.55, t)
    shake = lunge * (1 - creep) * math.sin(t * 60) * .012
    p.shift = V((0, -.02 - .03 * load - .05 * lunge, -.03 * load + .05 * lunge))
    p.turn("spine", .03 - .06 * load + .13 * lunge, 0, .02 * tilt)
    p.turn("chest", .03 - .08 * load + .17 * lunge + .03 * creep, .05 * tilt * (1 - lunge), shake)
    p.turn("neck", .02 - .08 * lunge, 0, .10 * tilt - .16 * lunge)
    p.turn("head", .03 + .10 * tilt - .30 * lunge + .04 * creep, .14 - .22 * tilt + .06 * lunge,
           -.04 + .30 * tilt - .42 * lunge + .10 * creep + shake)
    stand(p)
    for s, side in SIDES:
        raise_ = smooth(.40 + .04 * s, .60, t)
        close = smooth(.86, 1.5, t)
        a = V((.33, 1.02, .10))
        b = V((.40, 1.66, .34))
        c = V((.245 - .035 * close, 2.03 + .02 * s, .47 + .02 * close))
        target = a.lerp(b, raise_).lerp(c, lunge)
        aim = V((-.10, -1, .05)).lerp(V((-.05, .35, 1)), raise_).lerp(V((-.42 - .30 * close, .62, .62)), lunge)
        p.turn("clav." + side, 0, -s * .10 * lunge, s * .16 * lunge)
        claw(p, side, target, V((1, -.55, -.45)), aim, .2 + .75 * raise_ + .15 * lunge,
             .16 + .10 * raise_ + .42 * close, .15 + .65 * raise_, 9 * t + s, .05)
    return p


CLIPS = {
    "andar": (32, lambda k: walk(math.tau * k), True),
    "parado": (48, lambda k: idle(math.tau * k), True),
    "ameaca": (24, lambda k: threat(math.tau * k), True),
    "captura": (45, lambda k: seize(2.2 * k), False),
}


def animate(rig):
    """Grava cada pose como quadro-chave e amostra a animação já avaliada pelo Blender."""
    clips = {}
    rest = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
    scene = bpy.context.scene
    rig.animation_data_create()
    for name, (frames, fn, loop) in CLIPS.items():
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        rig.animation_data.action = action
        for f in range(frames):
            pose = fn(f / frames if loop else f / (frames - 1))
            for b in rig.pose.bones:
                q = blender_rotation(pose.local[b.name])
                q = rest[b.name].inverted() @ q @ rest[b.name]
                b.rotation_quaternion = q
                b.keyframe_insert("rotation_quaternion", frame=f + 1)
            root = rig.pose.bones["hips"]
            root.location = rest["hips"].inverted() @ G(pose.shift)
            root.keyframe_insert("location", frame=f + 1)
        clips[name] = sample(rig, action, frames, rest)
    return clips


def sample(rig, action, frames, rest):
    scene = bpy.context.scene
    rig.animation_data.action = action
    if action.slots:
        rig.animation_data.action_slot = action.slots[0]
    data = {b: [] for b in ORDER}
    shift = []
    for f in range(frames):
        scene.frame_set(f + 1)
        turn = {}
        for b in ORDER:
            pose = rig.pose.bones[b]
            turn[b] = game_rotation(pose.matrix.to_quaternion() @ rest[b].inverted())
            parent = BONES[b][2]
            q = turn[parent].inverted() @ turn[b] if parent else turn[b].copy()
            last = data[b][-1] if data[b] else Quaternion()
            if q.dot(last) < 0:
                q.negate()
            data[b].append(q)
        shift.append(J(rig.pose.bones["hips"].head) - BONES["hips"][0])
    return {"frames": frames, "shift": shift, "tracks": data}


# ---------------------------------------------------------------- montagem
def build():
    rig = armature()
    arms = [n + s for n in ("clav.", "arm.", "fore.") for s in "ED"]
    print("SLENDER")
    coat = jacket()
    bind(rig, coat, ["hips", "spine", "chest"] + arms)
    pants = trousers()
    bind(rig, pants, ["hips"] + [n + s for n in ("thigh.", "shin.") for s in "ED"])
    top, sole = shoe()
    for p in (top, sole):
        for i, co in enumerate(p.pos):
            toe = smooth(.115, .165, co.z)
            leg = smooth(.095, .125, co.y) if p is top else 0
            p.weights[i] = {"toe.E": toe, "foot.E": (1 - toe) * (1 - leg), "shin.E": (1 - toe) * leg}
    palm = hand()
    names = [b for b in ORDER if b.endswith(".E") and b.split(".")[0].rstrip("12") in (*FINGERS, "pol", "hand", "fore")]
    bind(rig, palm, names)
    cuff = tube([ELBOW.lerp(WRIST, .90), ELBOW.lerp(WRIST, .965), ELBOW.lerp(WRIST, .985), ELBOW.lerp(WRIST, .987)],
                [(.038, .042), (.0415, .0455), (.041, .045), (.032, .036)], 22, name="punho")
    cuff = reduce(cuff, 130)
    cuff.weights = [{"fore.E": 1} for _ in cuff.pos]
    throat = neck()
    for i, co in enumerate(throat.pos):
        k = smooth(2.0, 2.06, co.y)
        h = smooth(2.10, 2.16, co.y)
        throat.weights[i] = {"chest": 1 - k, "neck": k * (1 - h), "head": k * h}
    collar = tube([(0, 1.970, -.007), (0, 2.02, -.003), (0, 2.048, .002), (0, 2.052, .002), (0, 2.040, .001)],
                  [(.096, .092), (.080, .080), (.068, .070), (.063, .065), (.058, .060)], 28, name="gola alta")
    collar = reduce(collar, 260)
    collar.weights = [{"chest": 1 - .5 * smooth(1.99, 2.05, p.y), "neck": .5 * smooth(1.99, 2.05, p.y)} for p in collar.pos]
    sewn = stitched(coat)
    skirt = tails()

    wool, cloth, leather, skin = linear(0x1c1c23), linear(0x202128), linear(0x1b1a1b), linear(0xb9b3a3)
    parts = [coat, pants, throat, collar, *sewn, *skirt]
    for p in (top, sole, palm, cuff):
        parts += [p, p.mirror(flip)]
    shades = occlusion(parts, .30, 36)
    for p, ao in zip(parts, shades):
        kind = p.name.rstrip("'")
        base = {"paleto": wool, "calca": cloth, "sapato": leather, "sola": linear(0x0c0c0d), "tubo": linear(0x0c0c0d),
                "mao": skin, "pescoco": linear(0xa39c8d), "punho": linear(0xc9c4b3), "gola alta": linear(0xd4cfbe),
                "abas": linear(0x17171d)}.get(kind)
        if hasattr(p, "tint"):
            base = linear(p.tint)
        color = []
        for co, a in zip(p.pos, ao):
            k = .25 + .75 * a
            tone = [c * k for c in base]
            if kind == "mao":
                # As pontas escurecem até virar garra.
                q = HAND.inverted() @ (V((abs(co.x), co.y, co.z)) - WRIST)
                tip = smooth(-.20, -.31, q.y)
                claws = linear(0x1a1413)
                tone = [lerp(c, d, tip * .92) for c, d in zip(tone, claws)]
                vein = .5 + .5 * noise.noise(co * 60)
                tone = [c * (.86 + .14 * vein) for c in tone]
            elif kind == "abas":
                fade = smooth(1.0, .62, co.y)
                tone = [c * (1 - .55 * fade) for c in tone]
            elif kind in ("paleto", "calca"):
                tone = [c * (.92 + .16 * noise.noise(co * 23)) for c in tone]
            color.append(tone)
        p.color = color
    face = head()
    for p in [*parts, face]:
        print("  %-10s %5d tri" % (p.name, len(p.faces)))
    clips = animate(rig)
    return rig, parts, face, clips
