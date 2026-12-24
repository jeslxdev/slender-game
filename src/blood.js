import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// A dried edge, a translucent stain in the fibres and a denser centre.
export function stain(g, r, x, y, radius, stretch = 1, angle = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(radius, radius * stretch);
  const contour = Array.from({ length: 31 }, () => .77 + r() * .39);
  for (const [size, ink] of [[1.14,"#82231150"],[1,"#62110ad6"],[.77,"#410607ad"]]) {
    g.fillStyle = ink;
    g.beginPath();
    contour.forEach((d,i) => {
      const a = i * Math.PI * 2 / contour.length;
      g.lineTo(Math.cos(a) * size * d, Math.sin(a) * size * d);
    });
    g.closePath();
    g.fill();
  }
  g.restore();
}

// A palm slipping down, with uneven contact across each fingertip.
export function smear(g, r, x, y, length) {
  g.save();
  g.translate(x, y);
  g.rotate(-.24);
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 11, v = i === 3 ? 13 : i === 0 ? 5 : 0;
    stain(g, r, u, v, 4.5, 1.5);
    for (let k = 0; k < 17; k++) {
      const a = u + (r() - .5) * 9;
      const end = v + length * (.23 + .77 * r());
      g.beginPath();
      g.moveTo(a, v);
      g.quadraticCurveTo(a + 5, end * .58, a + 2 + r() * 3, end);
      g.lineWidth = .3 + r() * 1.2;
      g.strokeStyle = "rgba(106,13,6," + (.08 + .22 * r()) + ")";
      g.stroke();
    }
  }
  g.restore();
}

// Four independent trails leading away from the mounting surface into its own bay.
export function bloodTrails(scene, notes, kind, canvasTexture, rng) {
  const snow = kind === "snow";
  const material = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: T.CustomBlending, blendSrc: T.DstColorFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    map: canvasTexture(512,512, (g,w,h) => {
      for (let i = 0; i < 4; i++) {
        const r = rng(137 + 131 * i);
        g.save();
        g.translate(64 + 128*i, 0);
        g.beginPath();
        g.rect(-64,0,128,h);
        g.clip();
        const bend = r() * 5;
        for (let j = 0; j < 9; j++) {
          const x = 19 * Math.sin(bend + j * .49) + r()*15 - 7;
          const y = 63 + j * 49 + r() * 18;
          const radius = (j === 0 ? 16 + 4*i : 3 + r() * 5) * (1 - j * .065);
          if (j === 0 && i % 2) smear(g,r,x-6,y,120);
          stain(g,r,x,y,radius,snow ? 1.1 : 1.45,-.16);
          for (let n=0; n<15; n++) {
            const dx = (r()-.5)*64, dy = (r()-.5)*62;
            stain(g,r,x+dx,y+dy,.4+r()**3*2.4,1+r(),-dx*.012);
          }
        }
        g.globalCompositeOperation = "destination-out";
        g.fillStyle = snow ? "#0008" : "#0005";
        for (let j=0;j<2300;j++) g.fillRect(r()*128-64,r()*512,1.2,r()*3);
        g.restore();
      }
    },false),
  });
  const mesh = new T.Mesh(new T.BufferGeometry(),material);
  mesh.name = "blood-trails";
  scene.add(mesh);
  // Refeito a cada partida, quando as páginas mudam de lugar.
  function lay() {
    const plane = new T.PlaneGeometry(.56,2.24);
    const pieces = [];
    for (const [variant, index] of [0,2,5,7].entries()) {
      const note = notes[index];
      const yaw = note.rotation.y;
      const geo = plane.clone();
      const uv = geo.attributes.uv;
      for (let j=0;j<uv.count;j++) uv.setX(j,(variant+uv.getX(j))*.25);
      geo.rotateX(-Math.PI/2).rotateY(yaw);
      geo.translate(note.position.x + Math.sin(yaw)*1.18,.008,note.position.z + Math.cos(yaw)*1.18);
      pieces.push(geo);
    }
    plane.dispose();
    mesh.geometry.dispose();
    mesh.geometry = mergeGeometries(pieces);
    pieces.forEach(geo=>geo.dispose());
  }
  lay();
  return lay;
}
