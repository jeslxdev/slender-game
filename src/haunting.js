import { Vector3 } from "three";

export function pressure(pages) {
  const level = Math.max(0, pages - 4);
  return {
    harmless: pages <= 3,
    speed: 2.55 + level * 0.39,
    stalk: 15 - level * 2.25,
    repel: 1.4 + level * 0.2,
    grace: 2.5 - level * 0.28,
  };
}

// A visão é local. Nunca desloca o corpo físico ou o alvo da perseguição.
export function haunting() {
  const anchor = new Vector3(), screen = new Vector3();
  let next = 7, until = 0, echo = 0, steps = 0, side = 1;
  return function haunt(s, world, sound) {
    const { camera, enemy } = world;
    const { time, pages, physics } = s;
    const early = pressure(pages.size).harmless;
    if (early) enemy.visible = false;
    if (s.dead) return 0;
    if (early && time < until) {
      camera.updateMatrixWorld();
      screen.copy(anchor).project(camera);
      if (side * screen.x < 0.72 || side * screen.x > 1.04 ||
          Math.abs(screen.y) > 0.88 || screen.z > 1 || screen.z < -1 ||
          !physics.clearSight(s.x, s.z, anchor.x, anchor.z)) {
        until = 0;
      } else {
        enemy.position.set(anchor.x, 0, anchor.z);
        enemy.rotation.y = Math.atan2(s.x - anchor.x, s.z - anchor.z);
        world.pose(0, 0, time, 0.15);
        enemy.visible = true;
      }
    }
    if (time >= next && s.interference < 0.25) {
      if (early) {
        camera.updateMatrixWorld();
        // Tenta as duas bordas, de longe para perto, sem atravessar paredes.
        let found = false;
        for (const distance of [6, 4.5, 3.2, 2.4]) {
          for (const edge of [-side, side]) {
            anchor.set(edge * 0.89, 0, 0.5).unproject(camera).sub(camera.position);
            anchor.y = 0;
            anchor.setLength(distance).add(camera.position);
            anchor.y = 1.8;
            screen.copy(anchor).project(camera);
            if (edge * screen.x < 0.78 || edge * screen.x > 0.98 ||
                Math.abs(screen.y) > 0.65 ||
                !physics.clearSight(s.x, s.z, anchor.x, anchor.z)) continue;
            side = edge;
            found = true;
            break;
          }
          if (found) break;
        }
        if (!found) {
          next = time + 0.65;
          return 0;
        }
        until = time + 0.55 + pages.size * 0.07;
        sound.effect("rush", .27, { x: anchor.x, y: 1.5, z: anchor.z });
      }
      if (!early || pages.size >= 2) {
        echo = time + 2.2;
        steps = 3;
      }
      next = time + 19 - pages.size * 1.2 + Math.random() * 6;
    }
    if (time >= echo) return 0;
    if (steps && echo - time <= 0.65 + steps * 0.44) {
      // Passos logo atrás, que param quando se vira para olhar.
      const turn = s.yaw + side * .5;
      sound.step("office", .85 - .09 * steps, { x: s.x + Math.sin(turn) * 3.2, z: s.z + Math.cos(turn) * 3.2 }, true);
      steps--;
    }
    return Math.sin(Math.PI * (echo - time) / 2.2);
  };
}
