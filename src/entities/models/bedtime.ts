import { LitMaterial, Vec3, type Material, type Node } from '../../engine/api/index.ts';
import { newCanvas } from '../../core/canvasMaker';
import { pbrMaterialMaps, textureFromCanvas, wool } from '../../core/textures';
import { plate } from './armor';
import { part, resetPose, type Joints } from './rig';

// Naturally dyed grounds with a contrast yarn and a warm undyed binding.
const yarn = [
  ['#356872', '#80a9a2'], ['#a24a39', '#ce8960'], ['#60734c', '#abb072'],
  ['#555481', '#a390ae'], ['#91542f', '#d09d52'],
];
const quilts = new Map<number, LitMaterial>();

function weave(dye: number): LitMaterial {
  const saved = quilts.get(dye);
  if (saved) return saved;
  const [base, thread] = yarn[dye];
  const canvas = newCanvas(384, 512);
  const c = canvas.getContext('2d')!;
  c.fillStyle = base;
  c.fillRect(0, 0, 384, 512);
  for (let j = 0; j <= 16; j++) {
    for (let i = j % 2; i <= 12; i += 2) {
      c.save();
      c.translate(32 * i, 32 * j);
      c.rotate(Math.PI / 4);
      c.fillStyle = (i + j + dye) % 4 ? base : thread;
      c.fillRect(-22, -22, 44, 44);
      c.strokeStyle = '#eed8ac';
      c.setLineDash([3, 3]);
      c.strokeRect(-20, -20, 40, 40);
      c.fillStyle = '#eed8ac';
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI / 2);
        c.fillRect(3, -2, 7, 4);
      }
      c.restore();
    }
  }
  for (const edge of [0, 1]) {
    c.save();
    if (edge) {
      c.translate(384, 512);
      c.rotate(Math.PI);
    }
    for (const [offset, width] of [[0, 5], [9, 2], [18, 3], [42, 2]]) {
      c.fillStyle = offset === 18 ? thread : '#f2d7aa';
      c.fillRect(offset, 0, width, 512);
      c.fillRect(0, offset, 384, width);
    }
    c.restore();
  }
  const fabric = wool();
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.34;
  c.fillStyle = c.createPattern(fabric.albedo, 'repeat')!;
  c.fillRect(0, 0, 384, 512);
  const mat = new LitMaterial({ ...pbrMaterialMaps(fabric, 1), map: textureFromCanvas(canvas), roughness: 0.98 });
  quilts.set(dye, mat);
  return mat;
}

const bell = (x: number) => Math.exp(-x * x);
const below = new Vec3(0, -1, 0);
const uv = (u: number, v: number): [number, number] => [u, v];

function quiltDye(id: string) {
  return ['nessa', 'pip', 'fenn', 'orrin', 'stockman'].includes(id) ? 0
    : ['bram', 'mara'].includes(id) ? 1 : id === 'marketGardener' ? 2 : id === 'lark' ? 3 : 4;
}

/** The tucked end remains on the mattress after the sleeper leaves. */
export function foldedQuilt(root: Node, id: string, x: number, y: number, z = 0) {
  const dye = quiltDye(id);
  const folded = (u: number, v: number, out: Vec3) => {
    // A continuous S fold with a little slack under the stitched selvedge.
    const phase = 3 * Math.PI * v, across = (u - 0.5) * 0.865;
    const seam = 0.006 * Math.cos(across * 14 + dye) + 0.003 * Math.sin(32 * across);
    const offset = -Math.cos(phase) * (0.087 + seam);
    const height = 0.011 + v * 0.069 + 0.004 * Math.sin(phase * 2) + seam;
    return out.set(offset, height, across + 0.008 * Math.sin(phase));
  };
  const end = part(plate(folded, 18, 36, 0.009, uv, below), weave(dye), root, x, y, z);
  end.name = 'folded quilt';
}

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
