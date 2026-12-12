import {
  Body,
  Box,
  Cylinder,
  Plane,
  RaycastResult,
  SAPBroadphase,
  Sphere,
  Vec3,
  World,
} from "cannon-es";
import {
  PLAN,
  TILE,
  HEIGHT,
  PAGES,
  SPAWN,
  ENEMY_START,
  center,
  mountPoint,
} from "./level.js";

export const TICK = 1 / 90;
export const WALK = 2.65;
export const SPRINT = 4.55;
const scenery = 1,
  characters = 2;
const boards = PAGES.map(([x, z]) => mountPoint(x, z)).filter(
  (p) => p.partition,
);

export function place(body, x, z, floor = 0) {
  body.position.set(x, floor + body.height / 2, z);
  body.previousPosition.copy(body.position);
  body.velocity.setZero();
  body.aabbNeedsUpdate = true;
}

export function createPhysics() {
  const world = new World({ gravity: new Vec3(0, -9.81, 0) });
  world.broadphase = new SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0; // Locomotion supplies ground traction.
  world.defaultContactMaterial.restitution = 0;
  function obstacle(shape, x, y, z) {
    const body = new Body({
      mass: 0,
      shape,
      position: new Vec3(x, y, z),
      collisionFilterGroup: scenery,
      collisionFilterMask: characters,
    });
    world.addBody(body);
    return body;
  }
  const floor = obstacle(new Plane(), 0, 0, 0);
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  for (const [z, row] of PLAN.entries()) {
    for (const run of row.matchAll(/#+/g)) {
      const width = run[0].length * TILE;
      obstacle(
        new Box(new Vec3(width / 2, HEIGHT / 2, TILE / 2)),
        run.index * TILE + width / 2,
        HEIGHT / 2,
        center(z),
      );
    }
  }
  for (const p of boards) {
    obstacle(new Box(new Vec3(0.475, 0.425, 0.034)), p.x, 1.45, p.z - 0.04);
    for (const side of [-1, 1]) {
      const x = p.x + side * 0.38;
      obstacle(new Box(new Vec3(0.019, 0.525, 0.02)), x, 0.525, p.z - 0.05);
      obstacle(new Box(new Vec3(0.035, 0.0225, 0.19)), x, 0.0225, p.z - 0.05);
    }
  }
  function capsule(radius, height, mass) {
    const body = new Body({
      mass,
      fixedRotation: true,
      linearDamping: 0,
      collisionFilterGroup: characters,
      collisionFilterMask: scenery,
    });
    const shaft = height - 2 * radius;
    body.addShape(new Cylinder(radius, radius, shaft, 12));
    for (const side of [-1, 1])
      body.addShape(new Sphere(radius), new Vec3(0, (side * shaft) / 2, 0));
    body.height = height;
    world.addBody(body);
    return body;
  }
  const player = capsule(0.27, 1.76, 75),
    enemy = capsule(0.26, 2.44, 82);
  place(player, center(SPAWN[0]), center(SPAWN[1]));
  place(enemy, center(ENEMY_START[0]), center(ENEMY_START[1]));
  const from = new Vec3(),
    to = new Vec3(),
    hit = new RaycastResult();
  function clearSight(ax, az, bx, bz) {
    from.set(ax, 1.55, az);
    to.set(bx, 1.55, bz);
    return !world.raycastAny(from, to, { collisionFilterMask: scenery }, hit);
  }
  function lampClearance(start, end) {
    from.set(start.x, start.y, start.z);
    to.set(end.x, end.y, end.z);
    if (!world.raycastClosest(from, to, { collisionFilterMask: scenery }, hit))
      return 1;
    return Math.max(0, (hit.distance - 0.075) / from.distanceTo(to));
  }
  return { world, player, enemy, clearSight, lampClearance };
}

// Change horizontal velocity by at most a * dt, including when reversing.
export function drive(body, targetX, targetZ, acceleration) {
  const dx = targetX - body.velocity.x,
    dz = targetZ - body.velocity.z;
  const change = Math.min(1, (acceleration * TICK) / (Math.hypot(dx, dz) || 1));
  body.velocity.x += dx * change;
  body.velocity.z += dz * change;
}

export function grounded(world, body) {
  return world.contacts.some(
    (c) =>
      (c.bi === body && c.ni.y < -0.65) || (c.bj === body && c.ni.y > 0.65),
  );
}

// Keep the pursuit route around the free-standing notice board.
export function steerAroundBoards(x, z, tx, tz) {
  for (const p of boards) {
    const axis = p.z - 0.05;
    if ((z - axis) * (tz - axis) >= 0) continue;
    const crossing = x + ((tx - x) * (axis - z)) / (tz - z);
    if (Math.abs(crossing - p.x) > 0.84) continue;
    const side = (x + tx) / 2 < p.x ? -1 : 1;
    const lane = p.x + side * 0.92;
    if (Math.abs(x - lane) > 0.05)
      return [lane, axis + Math.sign(z - axis) * 0.55];
    return [lane, axis + Math.sign(tz - axis) * 0.55];
  }
  return [tx, tz];
}
