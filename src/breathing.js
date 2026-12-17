// Start of each intake in the panting recording. Use the active portion as a
// seamless loop; each intake lifts the chest, then the longer exhale lowers it.
const intakes = [
  0, 1.3, 2.63, 3.94, 5.23, 6.56, 7.94, 9.29, 10.66, 12.08, 13.83,
];
export const BREATH_LOOP = intakes.at(-1);
export const exertion = (reserve) => Math.max(0, Math.min(1, 1 - reserve)) ** 1.55;
export const heartBpm = (effort) => 68 + 82 * effort;
export const breathRate = (effort) => 0.96 + 0.1 * effort;
export function chestLift(restPhase, clock, effort) {
  const t = clock % BREATH_LOOP;
  const i = intakes.findIndex((start) => start > t) - 1;
  const phase = (t - intakes[i]) / (intakes[i + 1] - intakes[i]);
  const inhale = 0.45;
  const u = phase < inhale ? phase / inhale : (1 - phase) / (1 - inhale);
  const pant = u * u * (3 - 2 * u);
  return (
    0.009 * Math.sin(restPhase) * (1 - effort) + 0.035 * (pant - 0.5) * effort
  );
}
