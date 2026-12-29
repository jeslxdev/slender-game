import * as T from "three";

const { clamp, smoothstep, lerp } = T.MathUtils;

// Periodic value noise. Integer lattice coordinates wrap before interpolation.
function lattice(x, y, period) {
  let n = Math.imul(x % period, 73856093) ^ Math.imul(y % period, 19349663);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise(u, v, period) {
  u -= Math.floor(u);
  v -= Math.floor(v);
  const x = Math.floor(u * period), y = Math.floor(v * period);
  const fx = smoothstep(u * period - x, 0, 1), fy = smoothstep(v * period - y, 0, 1);
  return lerp(
    lerp(lattice(x,y,period), lattice(x+1,y,period), fx),
    lerp(lattice(x,y+1,period), lattice(x+1,y+1,period), fx), fy);
}

// At most 64 KiB per finish. RG stores the tangent normal, B roughness,
// A cavity occlusion. Keep data linear even though the painted map is sRGB.
export function relief(pixels, size = 128) {
  const height = new Float32Array(size * size);
  const data = new Uint8Array(height.length * 4);
  for (let i = 0; i < height.length; i++) {
    const u = i % size / size, v = Math.floor(i / size) / size;
    const cloud = .53*noise(u,v,4) + .29*noise(u,v,9) + .18*noise(u,v,23);
    const luma = (pixels[i*4] + 2*pixels[i*4+1] + pixels[i*4+2]) / 1020;
    height[i] = luma + cloud*.19 + noise(u,v,58)*.053;
    data[i*4+2] = 255*clamp(.06 + cloud*.81 + luma*.12, 0, 1);
  }
  for (let i = 0; i < height.length; i++) {
    const x = i % size, row = i - x;
    const l = height[row + (x+size-1)%size], r = height[row + (x+1)%size];
    const t = height[(i+height.length-size)%height.length], b = height[(i+size)%height.length];
    const dx = (l-r)*3.8, dy = (b-t)*3.8;
    const unit = 127.5 / Math.hypot(dx, dy, 1);
    data[i*4] = 127.5 + dx*unit;
    data[i*4+1] = 127.5 + dy*unit;
    data[i*4+3] = 255*(1 - clamp(((t+b+l+r)*.25-height[i])*2,0,.34));
  }
  const map = new T.DataTexture(data, size, size);
  map.flipY = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.NearestFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// A single world-space lightmap for the static props, before sector merging.
// Discard flat markings, distant canopy, cables and large compound meshes.
export function bakeContacts(boxes, width, depth) {
  const w = Math.ceil(width*5), h = Math.ceil(depth*5);
  const data = new Uint8Array(w*h).fill(255);
  const bounds = new T.Box3();
  for (const [material, parts] of boxes) {
    if (material.transparent || material.alphaTest) continue;
    for (const part of parts) {
      const { min, max } = bounds.setFromBufferAttribute(part.attributes.position);
      if (min.y > .48 || max.y < .1 || max.x-min.x > 6 || max.z-min.z > 6) continue;
      const high = Math.min(2.2, max.y);
      const cx = (min.x+max.x)*.5, cz = (min.z+max.z)*.5;
      const rx = (max.x-min.x)*.5+.11, rz = (max.z-min.z)*.5+.11;
      const strength = Math.min(1,high*2) * (1 - Math.max(0,min.y));
      const endX = Math.min(w, Math.ceil((max.x+1.4)*5));
      const endZ = Math.min(h, Math.ceil((max.z+1.4)*5));
      for (let j = Math.max(0, Math.floor((min.z-.8)*5)); j < endZ; j++)
        for (let i = Math.max(0, Math.floor((min.x-.8)*5)); i < endX; i++) {
          const x = (i+.5)/5-cx, z = (j+.5)/5-cz;
          const contact = (x/(rx+.17))**2 + (z/(rz+.17))**2;
          const cast = ((x-.24*high)/(rx+.32*high))**2 + ((z-.18*high)/(rz+.26*high))**2;
          const shadow = .53*(1-smoothstep(contact,0,1.8)) + .26*(1-smoothstep(cast,0,1.6));
          data[j*w+i] = Math.min(data[j*w+i],255*(1-shadow*strength));
        }
    }
  }
  const map = new T.DataTexture(data,w,h,T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function groundLight(kind, boxes, width, depth, lamp, reflection) {
  const contacts = { value: bakeContacts(boxes, width, depth) };
  const shade = { value: new T.Vector3() };
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  function apply(material, type) {
    const floor = ["floor","vinyl","lot","road","trail"].includes(type);
    const wet = (kind === "garage" && floor) || ["lot","road","vinyl"].includes(type);
    const soft = type === "floor" && kind !== "garage";
    ctx.clearRect(0,0,128,128);
    ctx.drawImage(material.map.image,0,0,128,128);
    const detail = relief(ctx.getImageData(0,0,128,128).data);
    material.map.magFilter = T.NearestFilter;
    material.defines = { ...(floor && { GROUND: 1 }), ...(wet && { PUDDLE: 1 }) };
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, lamp, reflection?.uniforms, {
        detail: {value:detail}, contacts, shade,
        extent: {value:new T.Vector2(width,depth)},
        roughBase: {value:soft ? .91 : wet ? .57 : .74},
      });
      shader.vertexShader = "varying vec3 at, face;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nat=transformed; face=normal;");
      shader.fragmentShader = `
        varying vec3 at, face;
        uniform vec3 flashDirection, lampOrigin, shade;
        uniform float flashPower, roughBase, mainsLevel;
        uniform sampler2D detail, contacts;
        uniform vec2 extent;
        #ifdef PUDDLE
          uniform sampler2D mirror;
          uniform mat4 reflectedVP;
          uniform float reflectivity;
        #endif
      ` + shader.fragmentShader.replace("#include <color_fragment>", `
        vec3 paint=diffuseColor.rgb;
        #include <color_fragment>
        diffuseColor.rgb*=mainsLevel;
        vec4 relief=texture2D(detail,vMapUv);
        vec2 slope=2.*relief.rg-1.;
        vec3 axis=abs(face.y)>.5 ? vec3(1,0,0) : vec3(face.z,0,-face.x);
        vec3 second=abs(face.y)>.5 ? vec3(0,0,1) : vec3(0,1,0);
        vec3 n=normalize(face+.78*(axis*slope.x+second*slope.y));
        vec3 ray=at-lampOrigin;
        vec3 incoming=normalize(ray);
        vec3 eye=normalize(cameraPosition-at);
        float align=dot(incoming,flashDirection);
        float cone=.53*smoothstep(.84,.977,align)+.79*smoothstep(.965,.997,align);
        float power=flashPower*cone/(1.+dot(ray,ray)*.085);
        float rough=clamp(roughBase+(relief.b-.5)*.65,.25,1.);
        float occlusion=relief.a;
        vec3 reflected=vec3(0.);
        #ifdef GROUND
          occlusion*=texture2D(contacts,at.xz/extent).r;
          vec2 offset=at.xz-shade.xy;
          vec2 trail=(offset-vec2(.32,.24))/vec2(.75,.57);
          occlusion*=1.-shade.z*(.48*(1.-smoothstep(.01,.40,dot(offset,offset)))+
                                   .29*(1.-smoothstep(0.,1.,dot(trail,trail))));
        #endif
        #ifdef PUDDLE
          float pools=texture2D(detail,at.xz*vec2(.091,.137)).b;
          float wet=1.-smoothstep(.28,.493,pools+.29*(relief.b-.5));
          rough=mix(rough,.21,wet);
          vec4 p=reflectedVP*vec4(at,1.);
          vec2 uvMirror=.5+.5*p.xy/max(.01,p.w)+slope*.023;
          float fade=smoothstep(0.,.05,min(min(uvMirror.x,uvMirror.y),min(1.-uvMirror.x,1.-uvMirror.y)));
          float fresnel=pow(1.-clamp(eye.y,0.,1.),3.);
          reflected=texture2D(mirror,uvMirror).rgb*reflectivity*fade*(.018+.31*wet)*(.48+fresnel);
          diffuseColor.rgb*=1.-.34*wet;
        #endif
        float incidence=max(0.,dot(n,-incoming));
        float shine=pow(max(0.,dot(n,normalize(eye-incoming))),mix(54.,6.,rough));
        diffuseColor.rgb*=.89+.16*dot(n,normalize(vec3(-.5,1.,-.4)));
        diffuseColor.rgb+=vec3(1.,.934,.79)*power*(paint*(.47+.63*incidence)+.11*shine*(1.-rough));
        diffuseColor.rgb=occlusion*(diffuseColor.rgb+reflected);
      `);
    };
  }
  function update(enemy, opacity) {
    shade.value.set(enemy.position.x,enemy.position.z,enemy.visible ? opacity : 0);
  }
  return {apply, update};
}
