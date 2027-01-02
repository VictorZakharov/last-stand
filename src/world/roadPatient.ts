// A stranded carter uses his own luggage as a seat. His boots, the wheel
// and his chest are all placed in the road's frame, facing local +Z.
import { LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import { sphere, torus } from '../engine/api/shapes/index.ts';
import { socialActor } from '../game/social';
import { TAU } from '../util';
import { folkSteps } from './castle/folk';
import { framed } from './castle/joinery';
import { drum, pole } from './castle/kit';
import { block, put } from './castle/wallwork';
import { greeting } from './neighbourFace';
import { LID, patientPose } from './roadLinen';
import { keepApart } from './rooms';
import { mergeChildren } from './stillMerge';

function baggage(root: Node) {
  const oak = new LitMaterial({ color: 0x815331, roughness: 0.84 });
  const hide = new LitMaterial({ color: 0x482c20, roughness: 0.74 });
  const iron = new LitMaterial({ color: 0x45403c, metalness: 0.61, roughness: 0.62 });
  const brass = new LitMaterial({ color: 0xbb8c4c, metalness: 0.55, roughness: 0.47 });
  const chest = framed(root, 0, 0, -0.062);
  chest.name = 'Strapped oak trunk';
  block(chest, 0.72, LID, 0.476, 0, -0.024, 0, hide);
  for (let i = 0; i < 4; i++) block(chest, 0.73, 0.089, 0.48, 0, 0.092 * i, 0, oak);
  block(chest, 0.744, 0.045, 0.492, 0, LID - 0.045, 0, oak);
  for (const x of [-0.28, 0.28]) {
    block(chest, 0.052, LID + 0.012, 0.5, x, -0.007, 0, hide);
    for (const y of [0.046, 0.313, 0.391]) {
      put(chest, sphere(0.009, 8, 5), brass, x, y, 0.25);
    }
  }
  block(chest, 0.065, 0.135, 0.018, 0, 0.274, 0.245, iron);
  put(chest, torus(0.023, 0.005, 6, 14), brass, 0, 0.312, 0.257);
  mergeChildren(chest);

  // The wheel leans on the side of the trunk. One spoke has snapped,
  // leaving a stub in the nave and a shorter piece in the felloe.
  const wheel = framed(root, 0.502, 0.351, -0.136, 1.18);
  wheel.name = 'Split cart wheel';
  wheel.rotation.order = 'YXZ';
  wheel.rotation.x = -0.15;
  put(wheel, torus(0.327, 0.029, 8, 40), oak, 0, 0, 0);
  put(wheel, torus(0.349, 0.01, 6, 40), iron, 0, 0, 0);
  pole(wheel, new Vec3(0, 0, -0.079), new Vec3(0, 0, 0.079), 0.063, oak, 14);
  pole(wheel, new Vec3(0, 0, 0.062), new Vec3(0, 0, 0.094), 0.065, iron, 14);
  for (let i = 0; i < 10; i++) {
    const angle = i * TAU / 10;
    const at = (r: number) => new Vec3(Math.sin(angle) * r, Math.cos(angle) * r, 0);
    pole(wheel, at(0.047), at(i === 2 ? 0.116 : 0.32), 0.014, oak);
    if (i === 2) pole(wheel, at(0.258), at(0.319), 0.014, oak);
  }
  mergeChildren(wheel);
  return wheel;
}

/** Overlapping linen follows the taper of the bare forearm, above the wrist. */
function dressing(elbow: Node) {
  const wrap = framed(elbow, 0, 0, 0);
  wrap.name = 'Bound left forearm';
  const linen = new LitMaterial({ color: 0xeadbbb, roughness: 0.94 });
  const fold = new LitMaterial({ color: 0xc7b996, roughness: 0.97 });
  for (let i = 0; i < 5; i++) {
    const r = 0.042 + i * 0.002;
    drum(wrap, r + 0.002, r, 0.031, 0, -0.203 + i * 0.023, 0, i % 2 ? fold : linen)
      .rotation.z = 0.06 * (i % 2 ? 1 : -1);
  }
  put(wrap, sphere(0.012, 9, 6), linen, 0.048, -0.114, 0.002).scale.y = 1.34;
  mergeChildren(wrap);
}

export function* roadPatient(groundHeight: (x: number, z: number) => number) {
  const root = new Node();
  root.name = 'Injured carter';
  const wheel = baggage(root);
  yield;
  const man = yield* folkSteps('carrier', undefined, 1);
  root.add(man.root);
  man.head?.setHair([0.38, 0.2, 0.12]);
  dressing(man.j.elbowL);
  keepApart(root);
  man.root.traverse(node => { node.userData.noBake = true; });
  const face = greeting(man, 'carrier', false);
  const visitor = socialActor({ id: 'wagon:traveller', role: 'traveller', named: false,
    root, head: man.j.head, room: 'wagon' });
  return {
    ...patientPose(man, root, wheel, groundHeight),
    listen(dt: number, safe: boolean) { face(visitor.step(dt, safe, false)); },
  };
}
