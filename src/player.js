import * as T from "three";
import { legsFor } from "./tailoring.js";
import { lighter, model, sweater, vector } from "./survivor.js";
import { SPRINT } from "./physics.js";

// One rig for the player's own body, the model viewer and other survivors.
export function createPlayer({remote=false,tint=0xffffff}={}) {
  const root=new T.Group();
  const {arms,spine}=sweater(root,tint);
  const walk=legsFor(root);
  const waist=root.getObjectByName("waist");
  const lamp=lighter(root);
  const {grip,wick}=lamp;
  const left=model("relaxed"), right=model("relaxed");
  left.name="left-hand";
  left.scale.x=-1;
  right.name="relaxed-hand";
  root.add(left,right);
  const head=remote ? model("portrait") : null;
  if(head) root.add(head);
  root.visible=false;
  const shoulder=vector(), elbow=vector(), wrist=vector();
  const armAxis=vector(), pole=vector(), tip=vector(), start=vector(), end=vector();
  const pocket=vector(), rest=vector(), pocketRotation=new T.Quaternion()
    .setFromEuler(new T.Euler(-.42,-.1,-.16,"YXZ"));
  const smooth=T.MathUtils.smoothstep;
  let stow=0, flamePower=0;
  function pose({
    x,y,z,yaw,pitch,phase,gait,velocityX,velocityZ,lift,aspect,light,
    fuel=1,reset=false,dt=1/60,reduced=false,physics,
  }) {
    root.visible=true;
    root.position.set(x,y,z);
    root.rotation.y=yaw;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const lateral=(velocityX*cos-velocityZ*sin)/SPRINT;
    const forward=(-velocityX*sin-velocityZ*cos)/SPRINT;
    const bounce=(1-Math.cos(2*phase))*.011*gait;
    const lookingDown=Math.max(0,-Math.sin(pitch));
    const lowerAim=smooth(-pitch,.26,1.42);
    const back=remote ? 0 : .018+.073*lookingDown;
    spine.position.set(0,bounce+lift,back);
    waist.position.z=.065+back;
    walk(phase,gait,forward,lateral);
    if(head) {
      head.position.set(0,1.585+bounce+lift,.036);
      head.rotation.set(-.025+.025*Math.sin(phase)*gait,.035*Math.sin(phase*.5),0);
    }
    const sway=reduced ? 0 : gait, breath=reduced ? lift*.33 : lift;
    const swing=reduced ? 0 : Math.sin(phase)*T.MathUtils.clamp(forward,-1,1)*.39;
    shoulder.set(-.213,1.331+bounce+lift,.065+back);
    elbow.set(-.26,1.042+bounce+.11*swing*swing,.093+back+.29*swing);
    left.position.set(-.251,.768+bounce+.23*swing*swing,.023+back+.56*swing);
    left.rotation.x=-swing+.14;
    arms[0](shoulder,elbow,left.position);

    // Closing the lid kills the flame immediately. Reversing midway through
    // the motion retraces the same wrist path, including the pocket release.
    const target=light && fuel>0 ? 0 : 1;
    stow=reduced || reset ? target : T.MathUtils.clamp(stow+(target ? 1 : -1)*dt/.52,0,1);
    const lower=smooth(stow,0,.68), release=smooth(stow,.68,1);
    grip.visible=stow<.68;
    right.visible=!grip.visible;
    const open=1-smooth(stow,.025,.29);
    flamePower=lamp.update(open,target ? 0 : .53+.47*smooth(fuel,0,.19),dt,reduced);
    const reach=.396+.08*lowerAim;
    const drop=-.205+breath*.76+(reduced ? 0 : bounce*.45);
    grip.position.set(
      T.MathUtils.clamp(aspect*.122,.059,.183)+Math.min(.105,aspect*.092)*lowerAim+.009*Math.sin(phase)*sway,
      1.58+drop*Math.cos(pitch)+reach*Math.sin(pitch),
      drop*Math.sin(pitch)-reach*Math.cos(pitch)-(.219*lookingDown**2+.071*lowerAim),
    );
    grip.rotation.set(.14*pitch+.018*Math.cos(2*phase)*sway,-.33+.26*lowerAim,
      -.06+.018*Math.sin(phase)*sway,"YXZ");
    pocket.set(.18,1.008+bounce+lift,-.038+back);
    grip.position.lerp(pocket,lower);
    grip.position.x+=.057*Math.sin(Math.PI*lower);
    grip.quaternion.slerp(pocketRotation,lower);
    if(grip.visible && physics) {
      tip.copy(wick.position).applyQuaternion(grip.quaternion).add(grip.position);
      start.set(x,y+1.35,z);
      end.set(x+tip.x*cos+tip.z*sin,y+tip.y,z-tip.x*sin+tip.z*cos);
      const clearance=physics.lampClearance(start,end);
      if(clearance<1) {
        grip.position.x-=tip.x*(1-clearance);
        grip.position.y-=(tip.y-1.35)*(1-clearance);
        grip.position.z-=tip.z*(1-clearance);
      }
    }
    wrist.set(.043,-.049,.072).applyQuaternion(grip.quaternion).add(grip.position);
    if(right.visible) {
      rest.set(.251,.768+bounce+.23*swing*swing,.023+back-.56*swing);
      wrist.lerp(rest,release);
      wrist.x+=.046*Math.sin(Math.PI*release);
      right.position.copy(wrist);
      right.rotation.set(swing+.14,.09,-.05);
    }
    shoulder.set(.213,1.331+bounce+lift,.065+back);
    armAxis.subVectors(wrist,shoulder);
    const length=armAxis.length();
    armAxis.normalize();
    pole.set(.42+.13*lowerAim,-1+.61*lowerAim,.22+1.2*lower+.66*lookingDown)
      .addScaledVector(armAxis,-pole.dot(armAxis)).normalize();
    elbow.copy(shoulder).lerp(wrist,.5)
      .addScaledVector(pole,Math.sqrt(Math.max(0,.294**2-(length/2)**2)));
    arms[1](shoulder,elbow,wrist);
  }
  return {root,wick,pose,get flamePower(){return flamePower;}};
}
