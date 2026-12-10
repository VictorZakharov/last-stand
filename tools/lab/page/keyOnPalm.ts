// `lab ruinswake`'s read of the Sunken Key on his palm (round 23, Kenneth: "The way he holds key is still wrong"):
// held at `ON_PALM` s, as he shows it, the key's middle must lie over his palm's middle (between his wrist and his
// knuckles, `NEAR`), its flat face up (its plane's normal within `FLAT` of the upright), and none of its points
// sunk under the palm's face by more than `SUNK` within the hand's reach (a key through his hand); then it's pictured
// through the shot's own camera, as the player sees it, and close from beside him.
import type { Lab, Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { holdWake } from '../../../src/game/ruinsWake';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import type { Mesh } from '../../../src/engine/api/index.ts';

/** when the key lies on his palm (s: shown at 3.4, lifted from 3.8) */
const ON_PALM = 3.6;
/** how far the key's middle may lie from the palm's middle (m) */
const NEAR = 0.05;
/** how far the key's face may tilt off level (deg) */
const FLAT = 20;
/** how far a point of the key may sink under the palm's face, within `REACH` of the palm's middle (m) */
const SUNK = 0.004, REACH = 0.05;
/** frames held at the moment before it's read */
const SETTLE = 30;

/** His right palm as drawn: its middle and the way its face looks (the world), or null with no hands. */
function palmNow(): { middle: Vec3; face: Vec3 } | null {
  const hand = G.player.model.hands?.R;
  if (!hand) return null;
  hand.vis.updateWorldMatrix(true, false);
  const wrist = hand.vis.getWorldPosition(new Vec3()), knuckles = new Vec3();
  for (const finger of hand.f) knuckles.add(finger.j[0].getWorldPosition(new Vec3()));
  knuckles.divideScalar(hand.f.length);
  const face = new Vec3(0, 0, -1).transformDirection(hand.vis.matrixWorld).normalize();
  return { middle: wrist.lerp(knuckles, 0.5), face };
}

/** The key's points as drawn (the world). */
function keyPoints(): Vec3[] {
  const node = RUINS_WAKE.stair?.wake.key.node;
  if (!node) return [];
  node.updateWorldMatrix(true, true);
  const points: Vec3[] = [];
  const metal = node.children[0] as Mesh;
  const position = metal.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    points.push(new Vec3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(metal.matrixWorld));
  }
  return points;
}

/** The key held on his palm, read into `lines` and `problems`, pictured. */
export async function keyOnPalm(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  holdWake(ON_PALM);
  await lab.step(SETTLE);
  const palm = palmNow(), node = RUINS_WAKE.stair?.wake.key.node;
  if (!palm || !node) {
    problems.push('the key on his palm: no hand or no key to read');
    return [];
  }
  const middle = node.getWorldPosition(new Vec3());
  const off = middle.distanceTo(palm.middle);
  const plane = new Vec3(0, 0, 1).transformDirection(node.matrixWorld).normalize();
  const tilt = (Math.acos(Math.min(1, Math.abs(plane.y))) * 180) / Math.PI;
  let deepest = 0;
  for (const point of keyPoints()) {
    const from = point.clone().sub(palm.middle);
    if (from.length() > REACH) continue;
    deepest = Math.max(deepest, -from.dot(palm.face));
  }
  lines.push(`the key on his palm at ${ON_PALM} s: its middle ${(off * 100).toFixed(1)} cm from the palm's, its face `
    + `${tilt.toFixed(0)} deg off level, its deepest point ${(deepest * 1000).toFixed(1)} mm under the palm's face; `
    + `the palm faces ${palm.face.y > 0.7 ? 'up' : `y ${palm.face.y.toFixed(2)}`}`);
  if (!node.visible) problems.push('the key on his palm: hidden');
  if (off > NEAR) problems.push(`the key lies ${(off * 100).toFixed(1)} cm off his palm's middle`);
  if (tilt > FLAT) problems.push(`the key on his palm stands ${tilt.toFixed(0)} deg off flat`);
  if (deepest > SUNK) problems.push(`the key sinks ${(deepest * 1000).toFixed(1)} mm into his hand`);
  if (palm.face.y < 0.7) problems.push('his palm is not turned up under the key');
  return [await lab.screen('ruinswake-key-on-palm', [`${ON_PALM} s through the shot's camera: the key on his palm`])];
}
