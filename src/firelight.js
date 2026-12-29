// Diffuse flame for baked scenery. Distances in metres from the wick.
// The Wick's hue and falloff never read the mains switch or camera angle.
export const flameGLSL = `
  vec3 firelight(vec3 delta) {
    float d2=dot(delta,delta);
    float falloff=(1.-smoothstep(12.25,36.,d2))/(1.+.65*d2);
    return vec3(1.,.51,.185)*flashPower*falloff;
  }
`;

// The gaze is a gameplay check only. Cover is resolved by the physics world.
export function facesThreat(distanceSquared, alignment, burning) {
  return burning && distanceSquared < 36 && alignment > .90;
}
