"""Gera src/figureData.js e Slender-Personagens.blend.

Rodar na raiz do projeto:
blender -b --factory-startup --python-exit-code 1 -P art/figures.py
"""
import base64
import sys
import zlib
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "art"))
import kit
import props
import slender

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.name = "Slender"
bpy.context.scene.render.fps = 20


def pack_clips(clips, bones):
    """Quaternions em 14 bits. Ossos parados em um clipe guardam só o primeiro quadro."""
    out = {}
    for name, clip in clips.items():
        raw, moving = [], []
        for b in bones:
            track = clip["tracks"][b]
            still = all(abs(track[0].dot(q)) > .9999995 for q in track)
            moving.append(int(not still))
            # Uma componente por vez, ao longo do tempo.
            for part in "xyzw":
                raw += [round(getattr(q, part) * 8191) for q in (track[:1] if still else track)]
        for axis in range(3):
            raw += [round(s[axis] * 10000) for s in clip["shift"]]
        data = zlib.compress(kit.stream(raw, 1), 9)
        out[name] = {"frames": clip["frames"], "moving": "".join(map(str, moving)),
                     "data": base64.b64encode(data).decode()}
    return out


rig, parts, face, clips = slender.build()
content = {
    "slenderRig": [[n, slender.ORDER.index(p) if p else -1, *(round(c, 4) for c in h)]
                   for n, (h, _, p) in slender.BONES.items()],
    "slenderBody": kit.pack(parts, colors=True, skin=slender.ORDER),
    "slenderHead": kit.pack([face], colors=True, uv=True, unit=.00001),
    "slenderHeadAt": [round(c, 4) for c in slender.HEAD_CENTER - slender.BONES["head"][0]],
    "slenderClips": pack_clips(clips, slender.ORDER),
}
print("OBJETOS")
person, face_parts = props.clerk()
models = {}
for name, group, extra in (
        ("clerk", person, {"colors": True}), ("clerkHead", face_parts, {"colors": True}),
        ("sedan", props.car(False), {"uv": True}), ("wagon", props.car(True), {"uv": True}),
        ("pump", props.pump(), {"uv": True}), ("chair", props.chair(), {"uv": True})):
    content[name] = kit.pack(group, **extra)
    models[name] = group
    print("  %-10s %5d tri" % (name, content[name]["indices"] // 3))
kit.write(ROOT / "src" / "figureData.js", "art/figures.py", content)
print("corpo:", content["slenderBody"]["indices"] // 3, "tri; cabeça:", content["slenderHead"]["indices"] // 3, "tri")

# Arquivo editável: só o esqueleto com as animações e as malhas finais.
for ob in list(bpy.data.objects):
    if ob is not rig and ob != rig:
        bpy.data.objects.remove(ob)
for p in [*parts, face]:
    if p is face:
        p.weights = [{"head": 1} for _ in p.pos]
kit.keep("Slender", [*parts, face], rig=rig)
for i, (name, group) in enumerate(models.items()):
    x = {"clerk": 2, "clerkHead": 2, "pump": 4, "chair": 6, "sedan": 10, "wagon": 15}[name]
    kit.keep(name, group, (x, 1.785 if name == "clerkHead" else 0, 0))
bpy.data.orphans_purge(do_recursive=True)
kit.save(ROOT / "Slender-Personagens.blend")
