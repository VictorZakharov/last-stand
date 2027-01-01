// A sample pair or shield is bound to the lid of the Ironbridge chest.
// Keep the load inside the battens, clear of both sets of handholds.
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import { armouryLoad, KITS } from './dayBook';
import { board, framed } from './joinery';
import { drum, pole } from './kit';
import type { FreightMats } from './mats';
import { bent } from './wares';

const v = (x: number, y: number, z: number) => new Vec3(x, y, z);

function blades(root: Node, m: FreightMats) {
  for (const s of [-1, 1]) {
    const p = framed(root, 0, 0, s * 0.085, s < 0 ? Math.PI : 0);
    // Scabbard with a steel throat and chape. Crossguard rests flat.
    board(p, 0.377, 0.031, 0.052, 0.073, 0, 0, m.madder, { ease: 0.009 });
    for (const x of [-0.112, 0.258]) board(p, 0.027, 0.034, 0.055, x, 0, 0, m.steel, { ease: 0.005 });
    board(p, 0.018, 0.036, 0.145, -0.135, 0, 0, m.gold, { ease: 0.006 });
    const hilt = (x: number, w: number, r: number, paint: FreightMats['gold']) =>
      pole(p, v(x - w / 2, 0.019, 0), v(x + w / 2, 0.019, 0), r, paint, 10);
    hilt(-0.2, 0.113, 0.015, m.darkWood);
    for (let i = 0; i < 7; i++) hilt(-0.154 - 0.015 * i, 0.004, 0.016, m.copper);
    hilt(-0.263, 0.026, 0.019, m.gold);
    for (const x of [-0.064, 0.192]) {
      bent(p, [v(x, 0, -0.048), v(x, 0.035, -0.025), v(x, 0.035, 0.025),
        v(x, 0, 0.048)], 0.004, m.straw, 12);
    }
  }
}

function shield(root: Node, m: FreightMats) {
  drum(root, 0.165, 0.165, 0.022, 0, 0, 0, m.steel, 32);
  drum(root, 0.15, 0.155, 0.009, 0, 0.022, 0, m.blue, 32);
  drum(root, 0.064, 0.069, 0.006, 0, 0.031, 0, m.gold, 20);
  drum(root, 0.039, 0.057, 0.026, 0, 0.037, 0, m.steel, 20);
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * i / 8;
    drum(root, 0.004, 0.008, 0.005, Math.sin(a) * 0.135, 0.031, Math.cos(a) * 0.135, m.gold, 8);
  }
  for (const s of [-1, 1]) {
    const x = s * 0.09;
    bent(root, [v(x, 0, -0.163), v(x, 0.036, -0.124), v(x, 0.036, 0.124),
      v(x, 0, 0.163)], 0.005, m.leather, 16);
  }
}

function bracers(root: Node, m: FreightMats) {
  for (const s of [-1, 1]) {
    const p = framed(root, s * 0.125, 0, 0);
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.055;
      const radius = 0.063 + z * 0.12;
      board(p, 2 * radius, 0.026, 0.055, 0, 0, z, m.leather, { ease: 0.004 });
      board(p, 1.86 * radius, 0.023, 0.054, 0, 0.026, z, m.steel, { ease: 0.006 });
      drum(p, 0.006, 0.009, 0.005, 0, 0.049, z, m.gold, 8);
      if (Math.abs(i) === 1) {
        for (const d of [-1, 1]) {
          const x = d * radius;
          bent(p, [v(x * 1.4, 0, z), v(x, 0.053, z), v(0, 0.058, z)], 0.005, m.leather, 8);
        }
      }
    }
  }
}

export function armourySample(chest: Node, mats: FreightMats, kit: typeof KITS[number]) {
  const builders = { Swords: blades, Shield: shield, Bracers: bracers };
  const pad = framed(chest, 0, 0.348, 0);
  pad.name = 'Ironbridge ' + kit;
  board(pad, 0.58, 0.009, 0.366, 0, 0, 0, mats.leather, { ease: 0.003 });
  builders[kit](framed(pad, 0, 0.009, 0), mats);
  mergeRoom(pad);
  keepApart(pad);
  return pad;
}

export function armouryFreight(chest: Node, mats: FreightMats) {
  const loads = KITS.map(kit => {
    const pad = armourySample(chest, mats, kit);
    pad.visible = false;
    return pad;
  });
  let last = -1;
  return (index: number) => {
    if (last === index) return;
    const kit = armouryLoad(last = index);
    for (let i = 0; i < loads.length; i++) loads[i].visible = KITS[i] === kit;
  };
}
