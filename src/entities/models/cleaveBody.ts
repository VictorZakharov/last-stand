// A compact set of posed volumes. Navigation radii stay upright while
// the visible head, ribs and limbs move with the actor's reaction.
import { Vec3 } from '../../engine/api/index.ts';
import type { Joints } from './rig';

export interface Link {
  name: string;
  a: Vec3;
  b: Vec3;
  r: number;
}

export function silhouette(j: Joints) {
  const { P } = j;
  const link: Link[] = [];
  const at = (node: typeof j.root, y = 0) => node.localToWorld(new Vec3(0, y, 0));
  const base = at(j.hips);
  const scale = at(j.hips, 1).distanceTo(base);
  const add = (name: string, a: Vec3, b: Vec3, radius: number) =>
    link.push({ name, a, b, r: radius * scale });
  const head = at(j.head, P.headR * 0.9);
  add('head', head, head, P.headR);
  const centre = at(j.chest);
  add('torso', base, centre, Math.min(P.waistW, P.chestD));
  add('ribs', centre, at(j.neck), P.chestD);
  for (const s of ['R', 'L'] as const) {
    const shoulder = at(j[`shoulder${s}`]), elbow = at(j[`elbow${s}`]);
    const knee = at(j[`knee${s}`]);
    add('upper' + s, shoulder, elbow, P.upperR);
    add('fore' + s, elbow, at(j[`hand${s}`]), P.foreR);
    add('thigh' + s, at(j[`thigh${s}`]), knee, P.thighR);
    add('shin' + s, knee, at(j[`ankle${s}`]), P.shinR);
  }
  return link;
}

/** His legs alone, the thighs and the shins. */
export function legLinks(j: Joints): Link[] {
  const at = (node: typeof j.root) => node.getWorldPosition(new Vec3());
  const scale = j.root.scale.x;
  return (['R', 'L'] as const).flatMap((s) => {
    const knee = at(j[`knee${s}`]);
    return [
      { name: 'thigh' + s, a: at(j[`thigh${s}`]), b: knee, r: j.P.thighR * scale },
      { name: 'shin' + s, a: knee, b: at(j[`ankle${s}`]), r: j.P.shinR * scale },
    ];
  });
}

// Closest positions on two finite segments. Clamping the second can
// move the first closest point back off an endpoint.
const d = new Vec3(), e = new Vec3(), w = new Vec3();
export function nearestLink(a: Vec3, b: Vec3, link: Link, onProp: Vec3, onLink: Vec3) {
  d.subVectors(b, a);
  e.subVectors(link.b, link.a);
  w.subVectors(a, link.a);
  const aa = d.lengthSq(), bb = d.dot(e), cc = e.lengthSq();
  const dd = d.dot(w), ee = e.dot(w), det = aa * cc - bb * bb;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  let t = det > 1e-12 ? clamp((bb * ee - cc * dd) / det) : 0;
  const u = cc > 1e-12 ? clamp((ee + bb * t) / cc) : 0;
  t = aa > 1e-12 ? clamp((u * bb - dd) / aa) : 0;
  onProp.copy(a).addScaledVector(d, t);
  onLink.copy(link.a).addScaledVector(e, u);
}
