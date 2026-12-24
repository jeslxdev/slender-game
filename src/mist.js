import * as T from "three";

// Partículas macias calculadas no vertex shader. A CPU só atualiza uniforms.
const puff = `
  varying float opacity;
  uniform vec3 tint;
  void main(){
    float d=length(gl_PointCoord-.5)*2.;
    float a=opacity*exp(-d*d*3.2)*(1.-smoothstep(.72,1.,d));
    if(a<.004) discard;
    gl_FragColor=vec4(tint,a);
    #include <colorspace_fragment>
  }`;
const size = new T.Vector2();

function cloud(count, uniforms, vertexShader, options = {}) {
  const geo = new T.BufferGeometry();
  // x, y, z aleatórios estáveis; o índice dá a fase de cada partícula.
  let seed = 90173;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  geo.setAttribute("position", new T.BufferAttribute(
    Float32Array.from({ length: count * 3 }, random), 3));
  const material = new T.ShaderMaterial({
    uniforms: { screen: { value: 1 }, ...uniforms },
    vertexShader, fragmentShader: options.fragmentShader ?? puff,
    transparent: true, depthWrite: false, blending: options.blending ?? T.NormalBlending,
  });
  const points = new T.Points(geo, material);
  points.frustumCulled = false;
  // Tamanho em metros, qualquer que seja a resolução adaptativa.
  points.onBeforeRender = (renderer, scene, camera) => {
    const target = renderer.getRenderTarget();
    material.uniforms.screen.value = (target ? target.height : renderer.getDrawingBufferSize(size).y)
      * .5 * camera.projectionMatrix.elements[5];
  };
  return points;
}

/** Névoa escura que escorre do Slender e o sopro que fica quando ele some. */
export function slenderMist(scene, fogDensity, snow) {
  const tint = { value: new T.Color(snow ? 0x15171b : 0x050506) };
  const time = { value: 0 }, center = { value: new T.Vector3() }, strength = { value: 0 };
  const fog = { value: fogDensity };
  const trail = cloud(34, { time, center, strength, tint, fog }, `
    uniform float time,strength,screen,fog;
    uniform vec3 center;
    varying float opacity;
    void main(){
      float life=fract(time*(.16+.12*position.x)+position.y);
      float a=6.2832*position.z+time*.25*(position.x-.5);
      float r=(.12+.32*position.x)*(1.+.9*life);
      vec3 p=center+vec3(cos(a)*r+.1*sin(time+a*3.),.06+life*(.35+1.15*position.x*position.y),sin(a)*r+.1*cos(time*.8+a*2.));
      vec4 mv=viewMatrix*vec4(p,1.);
      float d=-mv.z;
      opacity=.30*strength*sin(3.1416*life)*smoothstep(.35,1.2,d)*exp(-pow(d*fog,2.));
      gl_Position=projectionMatrix*mv;
      gl_PointSize=min(.55*screen*(.34+.55*life)/max(.3,d),screen*.6);
    }`);
  const age = { value: 9 }, origin = { value: new T.Vector3() };
  const burst = cloud(58, { age, origin, tint, fog }, `
    uniform float age,screen,fog;
    uniform vec3 origin;
    varying float opacity;
    void main(){
      float a=6.2832*position.x, t=clamp(age/(.75+.65*position.z),0.,1.);
      float ease=1.-pow(1.-t,3.);
      // Começa com a silhueta do corpo e se abre em redemoinho.
      float r=.09+.13*position.z+ease*(.25+.55*position.y);
      a+=ease*1.7;
      vec3 p=origin+vec3(cos(a)*r,position.y*2.35+ease*(.25-.5*position.z)+.1,sin(a)*r);
      vec4 mv=viewMatrix*vec4(p,1.);
      float d=-mv.z;
      opacity=.62*(1.-t)*(1.-t)*smoothstep(.25,.9,d)*exp(-pow(d*fog,2.));
      gl_Position=projectionMatrix*mv;
      gl_PointSize=min(.55*screen*(.5+.95*ease)/max(.3,d),screen*.6);
    }`);
  scene.add(trail, burst);
  burst.visible = trail.visible = false;
  let seen = null, calm = true;
  return {
    /** Esquece a última posição: menu, nova partida e pausas não soltam fumaça. */
    reset() { seen = null; calm = true; age.value = 9; burst.visible = false; },
    /** Devolve quanto do corpo está formado, de 0 a 1. */
    update(enemy, dt, reduce) {
      const { x, y, z } = enemy.position;
      const jumped = seen && enemy.visible && Math.hypot(x - seen.x, z - seen.z) > 2.5;
      if (seen && !reduce && (jumped || !enemy.visible)) {
        origin.value.copy(seen);
        age.value = 0;
      }
      if (calm) strength.value = 1;
      else if (jumped || (enemy.visible && !seen)) strength.value = 0;
      calm = false;
      if (enemy.visible) seen = (seen ?? new T.Vector3()).set(x, y, z);
      else seen = null;
      time.value += dt;
      age.value += dt;
      burst.visible = age.value < 1.5;
      strength.value = Math.min(1, strength.value + dt / .55);
      center.value.set(x, y, z);
      trail.visible = enemy.visible && !reduce;
      return reduce ? 1 : strength.value;
    },
  };
}

/** Nevasca: flocos redondos e macios num volume que acompanha a câmera. */
export function blizzard(scene, random, { count, size: flake, fall, wind, spread }, shelter, flash, origin, direction) {
  const drift = { value: new T.Vector3() }, time = { value: 0 }, eye = { value: new T.Vector3() };
  const points = cloud(count, {
    drift, time, eye, flash, origin, direction, flake: { value: flake },
    span: { value: new T.Vector3(spread, 6.2, spread) },
    shelter: { value: shelter }, tint: { value: new T.Color(0xffffff) },
  }, `
    uniform float time,screen,flash,flake;
    uniform vec3 drift,eye,span,origin,direction;
    uniform vec4 shelter;
    varying float opacity;
    void main(){
      vec3 seed=fract(position*vec3(7.13,5.71,9.37));
      vec3 q=position*span+drift*vec3(1.,.7+.6*seed.y,1.);
      // Redemoinhos: cada floco oscila em ritmo próprio dentro da rajada.
      q+=vec3(sin(time*1.3+seed.x*40.),.35*sin(time*1.7+seed.y*30.),cos(time*1.1+seed.z*40.))*(.25+.35*seed.z);
      vec3 p;
      p.xz=eye.xz+mod(q.xz-eye.xz+span.xz*.5,span.xz)-span.xz*.5;
      p.y=mod(q.y,span.y);
      vec4 mv=viewMatrix*vec4(p,1.);
      float d=-mv.z;
      vec3 ray=p-origin;
      float beam=flash*smoothstep(.84,.975,dot(normalize(ray),direction))/(1.+dot(ray,ray)*.12);
      float edge=1.-smoothstep(.36,.5,max(abs(p.x-eye.x)/span.x,abs(p.z-eye.z)/span.z));
      bool covered=p.y<3.08&&abs(p.x-shelter.x)<shelter.z&&abs(p.z-shelter.y)<shelter.z;
      opacity=covered?0.:(.62+.38*seed.x+beam*.6)*edge*smoothstep(.25,1.3,d);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(flake*(.55+1.1*seed.y)*screen/max(.3,d),1.6,screen*.045);
    }`);
  scene.add(points);
  return (dt, t, gust, camera) => {
    time.value = t % 3600;
    eye.value.copy(camera.position);
    drift.value.x += dt * wind * gust;
    drift.value.y -= dt * fall;
    drift.value.z += dt * wind * .3 * gust;
  };
}

/** Dissolve o corpo em grãos quando ele aparece ou some. */
export function dissolvable(materials) {
  const formed = { value: 1 };
  for (const material of materials) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.formed = formed;
      shader.vertexShader = "varying vec3 grainAt;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\ngrainAt=position;");
      shader.fragmentShader = `varying vec3 grainAt; uniform float formed;
        float grainOf(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        ` + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `
        #include <clipping_planes_fragment>
        if(formed<.999){
          float grain=.6*grainOf(floor(grainAt*70.))+.4*(.5+.5*sin(grainAt.y*23.+4.*sin(grainAt.x*19.)));
          if(grain>formed) discard;
        }`);
    };
    material.customProgramCacheKey = () => "grain";
  }
  return formed;
}
