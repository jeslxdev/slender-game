import * as T from "three";

// Bundle the twisted strands into one skin per arm. Each fibre samples the
// same six joints as the core, including the loose tips on the outside.
export function sinews(curve, tier, side, joints) {
  const rings=52, frames=curve.computeFrenetFrames(rings,false);
  const pos=[], colors=[], ids=[], weights=[], faces=[];
  function strand(start, end, sides, size, offset, turns, angle, fork) {
    for(let i=start;i<=end;i++) {
      const t=i/rings, p=curve.getPointAt(t), u=(i-start)/(end-start);
      const n=frames.normals[i], b=frames.binormals[i];
      const scale=(.092-.009*tier)*(1-t)**.78+.001;
      const twist=angle+side*(turns*t+.51*Math.sin(t*11+tier));
      const split=fork ? .17*u**2 : 0;
      const r=size*scale*(fork ? (1-u)**.8+.03 : 1);
      const radius=offset*scale+split;
      p.addScaledVector(n,radius*Math.cos(twist)).addScaledVector(b,radius*Math.sin(twist));
      const bone=Math.min(joints-1,Math.floor(t*joints)), blend=t*joints-bone;
      const first=pos.length/3;
      for(let j=0;j<sides;j++){
        const a=2*Math.PI*j/sides;
        const groove=.91+.09*Math.cos(3*a-2*twist);
        const v=p.clone().addScaledVector(n,r*groove*Math.cos(a))
          .addScaledVector(b,r*groove*Math.sin(a));
        pos.push(v.x,v.y,v.z);
        const tone=(offset===0 ? .007 : .018)*(.8+.2*Math.sin(17*t+a));
        colors.push(tone*1.08,tone,tone*1.24);
        ids.push(bone,bone+1,0,0); weights.push(1-blend,blend,0,0);
        if(i!==start) {
          const l=first+j,h=first+(j+1)%sides;
          faces.push(l-sides,h-sides,l,l,h-sides,h);
        }
      }
      if(i===end) for(let k=1;k<sides-1;k++) faces.push(first,first+k,first+k+1);
    }
  }
  strand(0,rings,9,.82,0,11,0);
  for(let j=0;j<3;j++) strand(0,rings,5,.28,.76,15+tier,j*2.094);
  for(let j=0;j<4;j++) {
    const from=7+j*9+tier;
    strand(from,from+9+(j%2)*3,5,.37,.46,6,3.7*j+side,true);
  }
  const geo=new T.BufferGeometry();
  for(const [name,data,width] of [['position',pos,3],['color',colors,3],['skinWeight',weights,4]])
    geo.setAttribute(name,new T.Float32BufferAttribute(data,width));
  geo.setAttribute("skinIndex",new T.Uint16BufferAttribute(ids,4));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

// Two split, pleated tails. The upper edge enters the coat below the waist.
// Weight the moving hem separately so the waistband cannot drift.
export function tails() {
  const pos=[],shade=[],faces=[],flow=[];
  const cols=48;
  for(const side of [-1,1]) {
    for(let i=0;i<=9;i++) {
      const t=i/9;
      for(let j=0;j<=cols;j++){
        const u=j/cols;
        const a=.34+u*2.79+t*(.36+.1*Math.sin(u*9));
        const edge=Math.abs(Math.sin(j*36.86+side))**10;
        const length=.21+.46*Math.sin(u*2.38)+.14*edge+.079*Math.sin(j*.62);
        const wrinkle=Math.sin(41*u+1.2*t)*.018+Math.sin(u*85)*.005;
        const flare=.204+t**1.5*(.21+wrinkle)+.028*Math.sin(3*t)+t*wrinkle;
        const x=side*Math.sin(a)*flare;
        const z=Math.cos(a)*(.134+.14*t+t*wrinkle)-t*t*.26;
        const y=1.315-t*length;
        const k=pos.length/3;
        pos.push(x,y,z);
        const m=.019+wrinkle*.4-.008*t;
        shade.push(m,m*1.04,m*1.34);
        flow.push(t*t);
        if(i&&j) faces.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(shade,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const billow=pos.map((v,i)=>i%3===1?v:v+flow[Math.floor(i/3)]*
    (i%3===0?.072*Math.sin(pos[i+2]*7+v*11):-.14));
  geo.morphAttributes.position=[new T.Float32BufferAttribute(billow,3)];
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.name='coat-tails';
  return mesh;
}

// Deterministic porcelain grain and branching hairline fractures. Generate
// once on the sphere's UV unwrap, including in the offline build.
export function porcelain(){
  const size=512, pixels=new Uint8Array(size*size*4);
  let seed=8721;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const k=(y*size+x)*4;
    const grain=216+rand()*33+7*Math.sin(x*.61+Math.sin(y*.073)*4)
      +6*Math.sin(x*.16+y*.08)*Math.cos(y*.13);
    pixels.set([Math.min(255,grain),Math.min(255,grain*.995),Math.min(255,grain*.982),255],k);
  }
  function fissure(x,y,angle,length,width,depth) {
    for(let i=0;i<length;i++){
      const turn=angle+(rand()-.5)*1.38;
      x+=Math.cos(turn); y+=Math.sin(turn);
      if(x<4||y<4||x>507||y>507) break;
      const radius=width*(1-i/length)**.6;
      for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
        const d=Math.hypot(Math.round(x)+a-x,Math.round(y)+b-y);
        const k=((Math.round(y)+b)*size+Math.round(x)+a)*4;
        const value=Math.min(255,43+150*d/(radius+.08));
        for(let ch=0;ch<3;ch++) pixels[k+ch]=Math.min(pixels[k+ch],value);
      }
      if(depth && rand()<.061) fissure(x,y,angle+(rand()>.5?1:-1)*.87,12+rand()*47,width*.56,depth-1);
      if(i%9===0) angle+=(rand()-.5)*.56;
    }
  }
  // SphereGeometry faces +Z at u=.25.
  fissure(172,446,-1.82,239,1.8,2);
  fissure(52,91,1.17,193,1.25,2);
  fissure(202,104,1.97,122,1.35,1);
  fissure(81,363,-1.08,97,1,1);
  const tex=new T.DataTexture(pixels,size,size);
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
