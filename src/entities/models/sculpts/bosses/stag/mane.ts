// The Stag of Ash's mane (m): staves of charred timber hung in rows round its neck, each row over the next, down its
// breast and back along its spine, their broken ends still alight.
import { Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import { mulberry } from '../../../../../util';
import { met } from '../../../form/laid';
import { staves, type Stave } from '../../../form/staves';
import type { Field } from '../../../surfaceNets';
import { BODY_Y, NECK, NECK_TOP } from './rig';
import { BURNT, CHAR, DRIED, EMBER } from './tones';

const TONES = [CHAR, CHAR, BURNT, CHAR, BURNT, DRIED];

/** Four numbers of a break. */
const broken = (random: () => number): Stave['broken'] => (
  [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]
);

/** One round its neck, `down` of the way from its head to its breast and `turn` round it (0 ahead, half a turn behind). */
function neckStave(field: Field, down: number, turn: number, random: () => number): Stave | null {
  const [top, foot] = [new Vec3(...NECK_TOP), new Vec3(0, -0.72, -0.12)];
  const middle = foot.clone().lerp(top, 1 - down);
  const [ahead, side] = [Math.cos(turn), Math.sin(turn)];
  // (round its neck square to it, looked for in the root's space: the field's)
  const along = top.clone().sub(foot).normalize();
  const forward = new Vec3(0, -along.z, along.y).negate();
  const out = new Vec3(side, 0, 0).addScaledVector(forward, -ahead).normalize();
  const root = new Vec3(NECK[0], NECK[1] + BODY_Y, NECK[2]);
  const from = middle.clone().add(root);
  const on = met(field, from.clone().addScaledVector(out, 1.3), from, 0.02);
  if (!on) return null;
  const behind = (1 - ahead) / 2;
  // (at the throat it hangs straight down; behind it lies back along the neck)
  const hang = new Vec3(side * 0.12, -1, -0.02).lerp(new Vec3(side * 0.18, -0.72, -0.9), behind ** 0.8).normalize();
  const long = (0.46 + 0.26 * down) * (0.75 + random() * 0.55) * (1 - 0.1 * behind);
  const wide = (0.034 + 0.014 * down) * (0.7 + random() * 0.6);
  return {
    at: on.sub(root).addScaledVector(out, -0.035).addScaledVector(hang, -0.05),
    way: hang.addScaledVector(out, 0.24 + random() * 0.22).add(new Vec3((random() - 0.5) * 0.16, 0, (random() - 0.5) * 0.1)),
    face: out.clone().add(new Vec3((random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.3)),
    long, wide, thick: wide * (0.8 + random() * 0.3), taper: 0.34 + random() * 0.4, lift: 0.01 + random() * 0.07,
    tone: TONES[Math.floor(random() * TONES.length)],
    lit: random() < 0.4 ? 0.6 + random() * 0.4 : 0, broken: broken(random),
  };
}

/** Its mane on its neck's joint (its neck's space): `field` its neck and its breast. */
export function neckMane(field: Field): Geometry {
  const random = mulberry(1507);
  const list: Stave[] = [];
  const rows = 10;
  for (let row = 0; row < rows; row++) {
    const down = 0.1 + 0.86 * (row / (rows - 1));
    const count = 20 + Math.round(12 * down);
    for (let i = 0; i < count; i++) {
      const turn = ((i + (row % 2) * 0.5 + (random() - 0.5) * 0.5) / count) * Math.PI * 2;
      // (its lowest rows stop at its shoulders)
      if (down > 0.72 && Math.cos(turn) < -0.35 + (down - 0.72) * 2.2) continue;
      const stave = neckStave(field, down, turn, random);
      if (stave) list.push(stave);
    }
  }
  return staves(list, EMBER);
}

/** On its trunk (its body's space): the breast below the neck, and the ridge down its spine, shorter to its loins. */
export function trunkMane(field: Field): Geometry {
  const random = mulberry(1511);
  const list: Stave[] = [];
  const laid = (from: Vec3, to: Vec3, way: Vec3, long: number, wide: number, lit: number): void => {
    const root = new Vec3(0, BODY_Y, 0);
    const on = met(field, from.clone().add(root), to.clone().add(root), 0.02);
    if (!on) return;
    const out = from.clone().sub(to).normalize();
    list.push({
      at: on.sub(root).addScaledVector(out, -0.03), way, face: out.add(new Vec3((random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.3)),
      long, wide, thick: wide * 0.9, taper: 0.5 + random() * 0.35, lift: 0.03 + random() * 0.05,
      tone: TONES[Math.floor(random() * TONES.length)], lit: random() < lit * 0.8 ? 0.6 + random() * 0.4 : 0, broken: broken(random),
    });
  };
  for (let row = 0; row < 4; row++) {
    const y = 0.12 - row * 0.2;
    const count = 19 - row * 2;
    for (let i = 0; i < count; i++) {
      const turn = ((i + 0.5 + (random() - 0.5) * 0.5) / count - 0.5) * (2.1 - row * 0.35);
      const out = new Vec3(Math.sin(turn), 0, Math.cos(turn));
      const middle = new Vec3(0, y, 1.25);
      const way = new Vec3(out.x * 0.12 + (random() - 0.5) * 0.12, -1, -0.12).addScaledVector(out, 0.14 + random() * 0.12);
      laid(middle.clone().addScaledVector(out, 2), middle, way, (0.6 - 0.07 * row) * (0.75 + random() * 0.5), 0.034 + random() * 0.016, 0.5);
    }
  }
  // (down to its croup, each lying lower and smaller than the last: ending at its loins, they stood there as fins)
  for (let i = 0; i < 48; i++) {
    const along = i / 47;
    const z = 1.55 - along * 3.2;
    const across = (random() - 0.5) * 0.34 * (1 - 0.5 * along);
    const from = new Vec3(across * 1.6, 2, z);
    const way = new Vec3(across * 0.7, (0.14 + random() * 0.16) * (1 - along) - 0.03 * along, -1);
    laid(from, new Vec3(across, 0, z), way, (0.62 - 0.46 * along) * (0.75 + random() * 0.4), (0.042 + random() * 0.016) * (1 - 0.62 * along), 0.45 * (1 - 0.6 * along));
  }
  // its tail: a short brush of them hanging from its rump
  for (let i = 0; i < 18; i++) {
    const across = (random() - 0.5) * 0.2;
    const y = 0.42 - random() * 0.14;
    const way = new Vec3(across * 1.4, -1, -0.5 - random() * 0.5);
    laid(new Vec3(across * 0.5, y, -5), new Vec3(across * 0.5, y, -1), way, 0.4 + random() * 0.26, 0.034 + random() * 0.014, 0.5);
  }
  return staves(list, EMBER);
}
