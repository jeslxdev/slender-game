import { woodland, landmarks } from "./highway.js";
import { MAP } from "./maps.js";
import { SITES } from "./sites.js";
import { entrances, panelWidth, sedan, roadLights, stationSign } from "./roadside.js";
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
  PLAN, furniture,
  TILE,
  HEIGHT,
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
const boards = SITES.map(([x, z]) => mountPoint(x, z)).filter(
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
    for (const run of row.matchAll(/[#B]+/g)) {
      const width = run[0].length * TILE;
      obstacle(
        new Box(new Vec3(width / 2, HEIGHT / 2, TILE / 2)),
        run.index * TILE + width / 2,
        HEIGHT / 2,
        center(z),
      );
    }
  }
  const doors = [];
  function block(x, z, width, depth, height) {
    return obstacle(new Box(new Vec3(width / 2, height / 2, depth / 2)), x, height / 2, z);
  }
  for (const {x,z,side:[dx,dz],roll} of furniture) {
    if (roll < .18) {
      block(center(x)+dx*2.1,center(z)+dz*2.1,.6,.6,1.02);
      continue;
    }
    if (roll >= .44) continue;
    const drawer = roll < .34;
    const width = drawer ? .63 : 1.03, depth = drawer ? .94 : .62;
    const offset = TILE/2 + depth/2;
    block(center(x)+dx*offset, center(z)+dz*offset, dx ? depth : width, dx ? width : depth, drawer ? 1.49 : 1.98);
  }
  PLAN.forEach((row,z) => [...row].forEach((tile,x) => {
    if (tile !== "C") return;
    const wagon = x % 2 === 0;
    block(center(x), center(z), sedan.length, sedan.width, 0.95);
    block(center(x) - (wagon ? 0.43 : 0.18), center(z), wagon ? 3.18 : 2.68, 1.65, sedan.height);
  }));
  if (MAP.id === "mercado") {
    // Agrupa troncos próximos para evitar pares entre centenas de corpos estáticos.
    const groves = new Map();
    for (const { x, z } of woodland(PLAN, center)) {
      const a = Math.floor(x / 16) * 16 + 8, b = Math.floor(z / 16) * 16 + 8;
      const key = a + "," + b;
      if (!groves.has(key)) groves.set(key, obstacle(undefined, a, 2, b));
      groves.get(key).addShape(new Cylinder(0.19, 0.29, 4, 8), new Vec3(x - a, 0, z - b));
    }
    for (const light of roadLights) block(light.x,light.z,.28,.28,6.2);
    block(stationSign.x,stationSign.z,.3,.3,7);
    for (const [x, z, , width, depth, height] of landmarks)
      block(center(x), center(z), width, depth, height);
    PLAN.forEach((row, z) => [...row].forEach((tile, x) => {
      const a = center(x), b = center(z);
      if (tile === "A") block(a, b, 1.62, TILE, 1.95);
      if (tile === "K") block(a, b, TILE, 1.42, 1.08);
      if (tile === "P") {
        block(a, b, 3.24, 2.44, 0.27);
        block(a, b, 0.36, 0.36, 5);
        for (const side of [-1, 1]) {
          block(a + side * 0.95, b, 0.82, 0.62, 2.05);
          for (const end of [-1, 1]) block(a + side * 1.5, b + end * 1.1, 0.23, 0.23, 0.9);
        }
      }
    }));
    for (const { x, z } of entrances) {
      const panels = [-1, 1].map(side => {
        block(x + side * panelWidth * 1.5, z, panelWidth, 0.08, HEIGHT);
        return block(x + side * panelWidth / 2, z + 0.1, panelWidth, 0.08, 2.62);
      });
      doors.push({ x, z, panels, open: 0, hold: 0 });
    }
  }
  for (const p of boards) {
    obstacle(new Box(new Vec3(0.475, 0.425, 0.034)), p.x, 1.45, p.z - 0.04 * Math.cos(p.yaw));
    for (const side of [-1, 1]) {
      const x = p.x + side * 0.38;
      obstacle(new Box(new Vec3(0.019, 0.525, 0.02)), x, 0.525, p.z - 0.05 * Math.cos(p.yaw));
      obstacle(new Box(new Vec3(0.035, 0.0225, 0.19)), x, 0.0225, p.z - 0.05 * Math.cos(p.yaw));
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
  function slideDoors(dt, remote = []) {
    let chime = false;
    for (const d of doors) {
      const near = p => Math.abs(p.x - d.x) < 1.68 && Math.abs(p.z - d.z) < 2.45;
      const local = near(player.position);
      const trigger = local || near(enemy.position) || remote.some(p => p.alive !== false && near(p));
      if (local && d.open === 0) chime = true;
      d.hold = trigger ? 1.1 : Math.max(0, d.hold - dt);
      const next = Math.max(0, Math.min(1, d.open + dt * (d.hold ? 2.8 : -1.45)));
      if (next === d.open) continue;
      d.open = next;
      d.panels.forEach((body, i) => {
        body.position.x = d.x + (i ? 1 : -1) * panelWidth * (0.5 + next);
        body.aabbNeedsUpdate = true;
      });
      world.broadphase.dirty = true;
    }
    return chime;
  }
  return { doors, slideDoors, world, player, enemy, clearSight, lampClearance };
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
