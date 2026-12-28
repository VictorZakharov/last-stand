// What the castle's people wear on their arms and legs: sleeves, cuffs and plate, hose and boots.
import { Vec2, type Geometry, type Node, type Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { rowsSurface } from '../../entities/models/rowSurface';
import type { Joints } from '../../entities/models/rig';
import { clamp, lerp, TAU } from '../../util';
import type { Dress, Weights } from './dress';
import { DARK, inPlate, MAIL, PLATE } from './looks';
import { LIVERY } from './livery';
import type { Outfit } from './outfit';
import { smooth, V } from './tailoring';

/** The sleeves, the hose and the boots, each limb one piece bent at its middle joint. */
export function dressLimbs(dress: Dress, j: Joints, look: Outfit, skin: number): void {
  const { P } = j;
  const bent = (upper: Node, lower: Node, knee: number, from: number): Weights => (at, by) => {
    const share = smooth(knee + 0.05, knee - 0.05, at.y - from);
    by(lower, share);
    by(upper, 1 - share);
  };
  const tube = (rows: readonly (readonly [number, number])[]): Geometry =>
    shapes.lathe(rows.map(([y, r]) => new Vec2(r, y)), 16);
  const slim = look.woman ? 0.9 : 1;
  for (const [shoulder, elbow, side] of [[j.shoulderL, j.elbowL, 1], [j.shoulderR, j.elbowR, -1]] as const) {
    const top = shoulder.getWorldPosition(V(0, 0, 0)).y;
    const weights = bent(shoulder, elbow, -P.upperL, top);
    const wrist = -P.upperL - P.foreL + 0.012;
    // (rolled, it ends over the elbow: under it, the bend turned its mouth out of the arm, an empty tube)
    const cuff = look.rolled ? -P.upperL + (look.yoked ? 0.103 : 0.062) : wrist;
    const r = (y: number): number => slim * lerp(0.07, 0.045, clamp(y / wrist, 0, 1) ** 0.8);
    if (look.sleeve === MAIL) {
      // A single tapered tube is almost straight at rest. At a coarser level of detail the
      // simplifier could drop every elbow ring and stretch mail straight from shoulder to cuff.
      // End the two rigid sections under the cop, with a rounded joint visible as the arm bends.
      dress.add(tube([[-P.upperL - 0.015, 0], [-P.upperL, 0.058], [-0.19, r(-0.19) + 0.006], [-0.02, r(-0.02) + 0.006],
        [0.03, 0.058], [0.055, 0.03], [0.06, 0]]), MAIL, shoulder, 'metal');
      // Close the cuff down to the glove and overlap the rounded elbow on the inside of the bend.
      dress.add(tube([[-P.foreL - 0.006, 0], [-P.foreL - 0.004, 0.032], [cuff + P.upperL, 0.051],
        [-0.12, 0.056], [0, 0.06], [0.016, 0]]),
        MAIL, elbow, 'metal');
      dress.add(shapes.sphere(0.061, 10, 6), MAIL, elbow, 'metal');
    } else if (!look.rolled) {
      // Cloth can lose its elbow rings at distance too. End each sleeve section
      // on the joint, with a rounded fold filling the outside of the bend.
      const edge = -P.upperL, fold = r(edge) + 0.006;
      dress.add(tube([[edge - 0.009, 0], [edge, fold], [-0.16, r(-0.16) + 0.006],
        [-0.02, r(-0.02) + 0.006], [0.03, 0.058 * slim], [0.055, 0.03], [0.06, 0]]), look.sleeve, shoulder);
      dress.add(tube([[-P.foreL - 0.004, 0.03], [-P.foreL + 0.012, r(wrist) + 0.006],
        [-0.12, r(edge - 0.12) + 0.006], [0, fold], [0.009, 0]]), look.sleeve, elbow);
      dress.add(shapes.sphere(fold, 12, 8), look.sleeve, elbow);
    } else {
      const sleeve = [0, 0.2, 0.42, 0.56, 0.72, 0.88, 1].map((k) => [lerp(cuff, -0.02, k), r(lerp(cuff, -0.02, k)) + 0.006] as const);
      dress.add(tube([[cuff, 0.03], ...sleeve, [0.03, 0.058 * slim], [0.055, 0.03], [0.06, 0]]), look.sleeve, shoulder, 'cloth', weights);
    }
    if (look.rolled && look.yoked) {
      // The carrier spends most of the day at full flexion. Keep the folded
      // cuff high on his upper arm, with its inside tapered away from the wrist.
      dress.add(tube([[cuff - 0.012, 0.042], [cuff - 0.011, 0.057], [cuff - 0.005, 0.066],
        [cuff + 0.004, 0.069], [cuff + 0.013, 0.066], [cuff + 0.021, 0.07], [cuff + 0.03, 0.065],
        [cuff + 0.034, 0.058]]), look.sleeve, shoulder);
      // Carry the outer elbow around on the same surface as the forearm.
      // A ball over a collapsing weighted tube left a circular seam on the skin.
      dress.add(tube([[-0.036, 0], [-0.028, 0.026], [-0.014, 0.037], [0, 0.04],
        [0.036, 0.044], [0.074, 0.05], [0.127, 0.052]]).translate(0, -P.upperL, 0),
      skin, shoulder, 'skin');
      dress.add(tube([[-P.foreL + 0.002, 0.027], [-P.foreL + 0.068, 0.033], [-0.13, 0.043],
        [-0.092, 0.0465], [-0.053, 0.045], [-0.02, 0.041], [0, 0.04], [0.012, 0.038],
        [0.023, 0.032], [0.032, 0.023], [0.038, 0.013], [0.04, 0]]),
      skin, elbow, 'skin');
    } else if (look.rolled) {
      for (const [y, out] of [[0, 0.002], [0.02, 0.0045]]) {
        dress.add(shapes.torus(r(cuff) + out, 0.013, 8, 20).rotateX(Math.PI / 2).translate(0, cuff + y, 0), look.sleeve, shoulder, 'cloth', weights);
      }
      const elbowAt = -P.upperL;
      const bare = [[wrist - 0.01, 0.027], [wrist * 0.86, 0.034], [wrist * 0.68, 0.045], [elbowAt - 0.075, 0.0465], [elbowAt - 0.045, 0.045],
        [elbowAt - 0.02, 0.043], [elbowAt, 0.042], [elbowAt + 0.02, 0.042], [elbowAt + 0.045, 0.0435], [cuff + 0.03, 0.045]];
      dress.add(tube(bare.map(([y, wide]) => [y, wide * slim] as const)), skin, shoulder, 'skin', weights);
      // (the elbow's own bone, which the skin alone folds flat round)
      dress.add(shapes.sphere(0.0425 * slim, 14, 10).scale(0.94, 1.05, 1), skin, elbow, 'skin');
    }
    if (!look.rolled) {
      dress.add(tube([[wrist, 0.055], [wrist + 0.016, 0.057], [wrist + 0.073, 0.061], [wrist + 0.08, 0.056]]),
        look.belt, shoulder, 'cloth', weights);
      dress.add(tube([[wrist + 0.05, 0.061], [wrist + 0.06, 0.062]]), 0xb29561, shoulder, 'cloth', weights);
    }
    const binding = look.helm || look.tunic === LIVERY ? 0xd2ad64 : look.belt;
    for (const h of [-0.165, -0.138]) {
      dress.add(tube([[h, r(h) + 0.009], [h + 0.012, r(h) + 0.01]]), binding, shoulder);
    }
    if (look.rolled) {
      dress.add(tube([[wrist, 0.033], [wrist + 0.055, 0.04]]), look.belt, shoulder, 'cloth', weights);
      dress.add(tube([[wrist + 0.018, 0.038], [wrist + 0.027, 0.039]]), 0xc19450, shoulder, 'metal', weights);
    }
    if (look.light) {
      // (a bracer laced up either forearm, where the bow's string comes by)
      dress.add(tube([[wrist + 0.03, 0.052], [wrist + 0.034, 0.057], [wrist + 0.1, 0.064], [-P.upperL - 0.07, 0.069],
        [-P.upperL - 0.064, 0.062]]), 0x4d3320, shoulder, 'cloth', weights);
      for (const along of [0.05, 0.085, 0.12]) {
        dress.add(tube([[wrist + along, 0.06 + along * 0.06], [wrist + along + 0.007, 0.0605 + along * 0.06]]), 0xb08a55, shoulder, 'cloth', weights);
      }
    }
    // (a shoulder's cap where he's in plate)
    if (inPlate(look)) {
      // Vambrace with rolled ends, fluted metacarpal cuff and a floating elbow cop.
      dress.add(tube([[wrist + 0.015, 0.047], [wrist + 0.015, 0.058], [wrist + 0.078, 0.067],
        [-P.upperL - 0.061, 0.071], [-P.upperL - 0.042, 0.062], [-P.upperL - 0.042, 0.054]]),
        0x596978, shoulder, 'metal', weights);
      for (const y of [wrist + 0.033, wrist + 0.092, -P.upperL - 0.087]) {
        const width = y < wrist + 0.07 ? 0.064 : 0.073;
        dress.add(tube([[y, width], [y + 0.012, width + 0.002]]), binding, shoulder, 'metal', weights);
      }
      // (a shell-shaped cop over the elbow: a rolled rim, a ridge down it and a gilt boss)
      dress.add(shapes.sphere(1, 16, 9).scale(0.034, 0.072, 0.066).translate(side * 0.05, 0, -0.007), PLATE, elbow, 'metal');
      dress.add(shapes.torus(1, 0.075, 6, 22).rotateY(Math.PI / 2).scale(0.08, 0.07, 0.064).translate(side * 0.054, 0, -0.007), binding, elbow, 'metal');
      for (const turn of [-0.6, 0, 0.6]) {
        dress.add(shapes.torus(0.066, 0.0035, 5, 12, Math.PI * 0.62).rotateZ(Math.PI * 0.19).rotateY(side * 0.5 * Math.PI - side * Math.PI / 2).scale(side * 0.55, 1, 1)
          .rotateY(turn).translate(side * 0.052, 0, -0.007), MAIL, elbow, 'metal');
      }
      dress.add(shapes.sphere(0.012, 8, 6).translate(side * 0.086, 0, -0.007), binding, elbow, 'metal');
      for (let layer = 0; layer < 3; layer++) {
        const y = -0.105 + layer * 0.041, radius = 0.092 + layer * 0.007;
        dress.add(tube([[y, radius - 0.017], [y, radius], [y + 0.047, radius - 0.005]]),
          layer === 1 ? MAIL : PLATE, shoulder, 'metal');
        dress.add(tube([[y - 0.003, radius], [y + 0.006, radius + 0.002]]), binding, shoulder, 'metal');
        for (const sign of [-1, 1]) {
          dress.add(shapes.sphere(0.007, 6, 4).translate(side * 0.057, y + 0.017, sign * (radius - 0.025)), binding, shoulder, 'metal');
        }
      }
      dress.add(shapes.sphere(0.102, 16, 10, 0, TAU, 0, Math.PI * 0.52).scale(1, 0.85, 1.05).rotateZ(side * -0.35)
        .translate(side * 0.008, 0.002, 0), look.helm?.plate ?? PLATE, shoulder, 'metal');
      // (its rolled edge, and two flutes over it)
      dress.add(shapes.torus(0.101, 0.006, 6, 26).rotateX(Math.PI / 2).scale(1, 0.85, 1.05).rotateZ(side * -0.35), binding, shoulder, 'metal');
      for (const turn of [-0.5, 0.5]) {
        dress.add(shapes.torus(0.1015, 0.004, 5, 16, Math.PI * 0.8).rotateZ(Math.PI * 0.1).rotateY(turn).scale(1, 0.85, 1.05).rotateZ(side * -0.35), MAIL,
          shoulder, 'metal');
      }
      dress.add(shapes.cylinder(0.037, 0.042, 0.016, 12).rotateZ(Math.PI / 2)
        .translate(side * 0.108, -0.018, 0.003), binding, shoulder, 'metal');
      dress.add(shapes.box(0.017, 0.04, 0.04).rotateX(Math.PI / 4).translate(side * 0.115, -0.018, 0.003), look.tunic, shoulder);
    } else {
      dress.add(tube([[-0.128, 0.074], [-0.09, 0.087], [-0.024, 0.093], [0.033, 0.078], [0.063, 0.023]]),
        look.tunic, shoulder);
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6;
        dress.add(shapes.sphere(1, 7, 5).scale(0.011, 0.084, 0.014).translate(0, -0.038, 0.079).rotateY(a),
          look.sleeve === look.tunic ? 0xad8959 : look.sleeve, shoulder);
      }
      for (const y of [-0.121, -0.099]) dress.add(tube([[y, 0.09], [y + 0.01, 0.09]]), binding, shoulder);
    }
  }
  for (const [thigh, knee, ankle] of [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]] as const) {
    const top = thigh.getWorldPosition(V(0, 0, 0)).y;
    const weights = bent(thigh, knee, -P.thighL, top);
    dress.add(tube([[-0.86, 0.04], [-0.72, 0.056], [-0.58, 0.061], [-0.47, 0.058], [-0.3, 0.073], [-0.1, 0.086], [0.02, 0.07], [0.05, 0]]),
      look.hose, thigh, 'cloth', weights);
    dress.add(tube([[-P.shinL - 0.03, 0.047], [-P.shinL + 0.08, 0.052], [-0.24, 0.067], [-0.13, 0.071], [-0.105, 0.077], [-0.1, 0.06]]),
      look.boots, knee);
    dress.add(tube([[-0.17, 0.076], [-0.163, 0.079], [-0.109, 0.081], [-0.1, 0.077]]), look.belt, knee);
    dress.add(tube([[-P.shinL + 0.05, 0.056], [-P.shinL + 0.084, 0.058]]), look.belt, knee);
    for (const h of [-0.138, -P.shinL + 0.065]) {
      dress.add(shapes.box(0.03, 0.022, 0.01).translate(0, h, h > -0.2 ? 0.079 : 0.056), 0xa97e48, knee, 'metal');
    }
    if (inPlate(look)) {
      // A fluted cuisse opens behind the knee. Keep it on the thigh so
      // the lower lip rides over the kneecap when the recruit lunges.
      const lap = -P.thighL + 0.052;
      const guard = shapes.lathe([[0.073, lap], [0.082, lap + 0.017], [0.089, lap + 0.139],
        [0.093, lap + 0.167], [0.084, lap + 0.175]].map(([r, y]) => new Vec2(r, y)), 14, -1.94, 3.88);
      const pos = guard.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const angle = Math.atan2(pos.getX(k), pos.getZ(k));
        const flute = 1 + 0.038 * Math.cos(11.3 * angle);
        pos.setXYZ(k, pos.getX(k) * flute, pos.getY(k), pos.getZ(k) * flute + 0.004);
      }
      guard.computeVertexNormals();
      dress.add(guard, 0x566579, thigh, 'metal');
      dress.add(tube([[lap + 0.022, 0.083], [lap + 0.033, 0.085]]), 0xbc9655, thigh, 'metal');
      for (const sign of [-1, 1]) dress.add(shapes.sphere(0.007, 6, 4).translate(sign * 0.066, lap + 0.124, 0.063), 0xe2bb71, thigh, 'metal');
      dress.add(shapes.sphere(1, 12, 9).scale(0.078, 0.084, 0.051).translate(0, -0.021, 0.048), MAIL, knee, 'metal');
      dress.add(shapes.box(0.045, 0.045, 0.012).rotateZ(Math.PI / 4).translate(0, -0.02, 0.098), 0xd0ac62, knee, 'metal');
      dress.add(tube([[-0.31, 0.059], [-0.19, 0.074], [-0.10, 0.084], [-0.08, 0.075]]), 0x485666, knee, 'metal');
      dress.add(tube([[-0.108, 0.085], [-0.096, 0.085]]), 0xbc9655, knee, 'metal');
    }
    dress.add(foot(), look.boots, ankle);
    dress.add(sole(), DARK, ankle);
  }
}

/** a boot along its foot, the ankle at 0: how far ahead, how wide by half and how high (m) */
const BOOT = [[-0.079, 0.012, 0.03], [-0.072, 0.032, 0.05], [-0.05, 0.042, 0.075], [0, 0.044, 0.085], [0.05, 0.045, 0.064], [0.1, 0.05, 0.05],
  [0.145, 0.047, 0.041], [0.172, 0.034, 0.034], [0.186, 0.012, 0.022]] as const;

/** Both boots have this profile, including on figures dressed in the worker. */
export const CASTLE_BOOT = { sole: 0.034, heel: -BOOT[0][0], toe: BOOT[BOOT.length - 1][0], profile: BOOT };

/** Its sole and its heel, a welt's width outside it. */
function sole(): Geometry {
  const welt = 0.004;
  const [top, foot] = [-0.013, -CASTLE_BOOT.sole];
  const edge = [...BOOT.map(([z, w]) => [w + welt, z] as const), ...[...BOOT].reverse().map(([z, w]) => [-w - welt, z] as const)];
  const round = (y: number, size: number): Vec3[] => [...edge, edge[0]].map(([x, z]) => V(x * size, y, 0.055 + (z - 0.055) * size));
  return rowsSurface([round(foot, 0.02), round(foot, 0.97), round(foot + 0.004, 1), round(top, 1), round(top, 0.9)]);
}

/** A boot's foot, its ankle at the origin. */
function foot(): Geometry {
  const across = 18;
  return rowsSurface(BOOT.map(([z, w, h]) => Array.from({ length: across + 1 }, (_, k) => {
    const angle = -(TAU * k) / across;
    return V(Math.cos(angle) * w, Math.max(-0.02, Math.sin(angle) * h * 0.62 + h * 0.4 - 0.008), z);
  })));
}
