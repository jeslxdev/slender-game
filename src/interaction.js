// Keep the interaction points fixed throughout a round. Only their
// availability changes as pages, cells and fuel are collected.
export function interactionPoints(world, roadside) {
  const points = [];
  world.notes.forEach(({ position }, i) =>
    points.push({
      x: position.x,
      z: position.z,
      id: i,
      available: (s) => !s.pages.has(i),
    }),
  );
  world.batteries.forEach(({ position }, i) =>
    points.push({
      x: position.x,
      z: position.z,
      id: "bat-" + i,
      available: (s) => !s.batteries.has(i),
    }),
  );
  points.push({ ...world.breaker, id: "breaker", available: (s) => !s.power });
  if (roadside) {
    for (const car of roadside.cars) {
      const available = (s) => !s.errands.searched.has(car.id);
      for (const offset of [0, -1.6, 1.6])
        points.push({ ...car, x: car.x + offset, available });
    }
    for (const pump of roadside.pumps)
      points.push({ ...pump, available: (s) => s.errands.gallon === 1 });
    points.push(roadside.clerk);
  }
  points.push({ ...world.door, id: "exit" });
  return points;
}

export function chooseTarget(s, previous) {
  if (s.dead) return null;
  const forwardX = -Math.sin(s.yaw),
    forwardZ = -Math.cos(s.yaw);
  let best = Infinity,
    result = null;
  for (const p of s.points) {
    const dx = p.x - s.x,
      dz = p.z - s.z,
      squared = dx * dx + dz * dz;
    if (squared > 2.25 ** 2 || (p.available && !p.available(s))) continue;
    const d = Math.sqrt(squared);
    const facing = d < 0.32 ? 1 : (forwardX * dx + forwardZ * dz) / d;
    if (facing < 0.43) continue;
    // Prefer the item under the crosshair. A small bias avoids prompt
    // flickering when two interaction points are almost aligned.
    const score = d + (1 - facing) * 1.6 - (previous === p.id ? 0.12 : 0);
    if (score >= best || !s.physics.clearSight(s.x, s.z, p.x, p.z)) continue;
    best = score;
    result = p.id;
  }
  return result;
}

export function focusTime(seconds, watching, dt) {
  return watching ? seconds + dt : Math.max(0, seconds - 2.5 * dt);
}

export function exitAction(highway, s) {
  if (highway && !s.errands.fueled)
    return s.errands.gallon === 2
      ? "Abastecer a viatura"
      : "Inspecionar a viatura";
  if (!highway && !s.power) return "Inspecionar a porta sem energia";
  if (s.pages.size < 8) return "Inspecionar saída";
  return highway ? "Fugir na viatura" : "Abrir saída";
}
