import { WALK, SPRINT } from "./physics.js";

export const READY_AT = 0.35;

export function freshStamina() {
  return { reserve: 1, exhausted: false, recoveryDelay: 0 };
}

export function sprintSpeed(stamina) {
  if (stamina.exhausted) return WALK;
  // The last third of the reserve still allows a run, at a fading pace.
  const freshness = Math.min(1, stamina.reserve / READY_AT);
  return WALK + (SPRINT - WALK) * (0.55 + 0.45 * freshness);
}

export function updateStamina(stamina, groundSpeed, dt) {
  // Use horizontal speed after collision resolution. The energy cost grows
  // with the squared speed above walking pace, including during deceleration.
  const excess = groundSpeed * groundSpeed - WALK * WALK;
  if (!stamina.exhausted && groundSpeed > WALK + 0.03) {
    const effort = Math.min(1, excess / (SPRINT * SPRINT - WALK * WALK));
    stamina.reserve = Math.max(0, stamina.reserve - (dt * effort) / 7);
    stamina.exhausted = stamina.reserve === 0;
    stamina.recoveryDelay = stamina.exhausted ? 1.6 : 0.9;
    return;
  }
  const wait = Math.min(dt, stamina.recoveryDelay);
  stamina.recoveryDelay -= wait;
  const walking = Math.min(1, groundSpeed / WALK);
  const recoveryRate = 0.16 - 0.08 * walking;
  stamina.reserve = Math.min(1, stamina.reserve + (dt - wait) * recoveryRate);
  if (stamina.reserve >= READY_AT) stamina.exhausted = false;
}
