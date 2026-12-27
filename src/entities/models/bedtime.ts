import { Vec3, type Material, type Node } from '../../engine/api/index.ts';
import { quiltDye, weave } from '../../world/quilt';
import { plate } from './armor';
import { part, resetPose, type Joints } from './rig';

const bell = (x: number) => Math.exp(-x * x);
const below = new Vec3(0, -1, 0);
const uv = (u: number, v: number): [number, number] => [u, v];

/** A continuous coverlet over the shoulders, knees and toes, loose down the sides of the mattress. */
export function quilt(root: Node, id: string, linen: Material) {
  const dye = quiltDye(id);
  const phase = dye * 1.37;
  const cloth = (u: number, v: number, out: Vec3) => {
    const a = 2 * u - 1, side = Math.abs(a), hem = Math.max(0, (side - 0.66) / 0.34);
    const x = a * (0.55 - 0.069 * hem * hem);
    const line = 17 * x + 2 * Math.sin(6 * v + phase) + phase;
    const shoulders = 0.12 * bell((v - 0.14) * 4) * bell(x * 3);
    const knees = 0.115 * bell((v - 0.66) * 6) * bell((Math.abs(x) - 0.114) * 5.8);
    const toes = 0.175 * bell((v - 0.876) * 13) * bell((Math.abs(x) - 0.12) * 7);
    const ridge = 0.017 * Math.sin(line) + 0.008 * Math.cos(2.4 * line + 3 * v);
    const height = 0.045 + shoulders + knees + toes + ridge - 0.19 * side ** 2 - 0.13 * hem ** 2;
    const fall = 0.14 * Math.max(0, (v - 0.913) / 0.087) ** 2;
    return out.set(x + hem * ridge, height - fall, 1.48 * v - 0.74 + 0.017 * Math.sin(9 * x + phase));
  };
  const cover = part(plate(cloth, 40, 44, 0.009, uv, below), weave(dye), root);
  cover.visible = false;
  const turn = (u: number, v: number, out: Vec3) => {
    cloth(u, 0.015 + 0.118 * v, out);
    out.y += 0.016 + 0.024 * Math.sin(Math.PI * v) + 0.028 * bell((v - 0.94) * 13);
    out.z += 0.013 * Math.sin(15 * u) * v;
    return out;
  };
  part(plate(turn, 40, 12, 0.012, undefined, below), linen, cover);
  return cover;
}

/** The feet are the rig origin. Lay the back down with the face turned towards the aisle. */
export function asleepPose(j: Joints, cover: Node, time: number) {
  resetPose(j);
  const side = j.root.position.x < 0 ? 1 : -1;
  const phase = time * (j.root.scale.x < 0.8 ? 1.54 : 1.19) + j.root.position.x;
  const breath = 0.007 * Math.sin(phase) - 0.001 * Math.sin(phase * 2);
  j.body.rotation.x = -Math.PI / 2;
  j.head.rotation.y = side * (0.46 + 0.018 * Math.sin(phase * 0.29));
  j.head.rotation.x = 0.12 - 0.55 * breath;
  j.chest.rotation.x = -0.027 + breath;
  j.elbowL.rotation.x = -0.17;
  j.elbowR.rotation.x = -0.14;
  j.shoulderR.rotation.z = -0.13;
  cover.visible = true;
  // Negative Z is the pillow. Lift the fold with the chest, leaving the hem at the feet.
  cover.position.set(0, 0.069 + breath * 0.5, -0.626);
  cover.rotation.x = breath / 1.48;
}
