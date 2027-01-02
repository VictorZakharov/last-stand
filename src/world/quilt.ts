// This end of the quilt ships with the room, including rooms made in a worker.
// Use the engine's geometry API here so the builder never needs the live player rig.
import { LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import { box } from '../engine/api/shapes/index.ts';
import { newCanvas } from '../core/canvasMaker';
import { pbrMaterialMaps, textureFromCanvas, wool } from '../core/textures';

// Naturally dyed grounds with a contrast yarn and a warm undyed binding.
const yarn = [
  ['#356872', '#80a9a2'], ['#a24a39', '#ce8960'], ['#60734c', '#abb072'],
  ['#555481', '#a390ae'], ['#91542f', '#d09d52'],
];
const quilts = new Map<number, LitMaterial>();

export function weave(dye: number): LitMaterial {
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

export function quiltDye(id: string) {
  return ['nessa', 'pip', 'fenn', 'orrin', 'stockman'].includes(id) ? 0
    : ['bram', 'mara'].includes(id) ? 1 : id === 'marketGardener' ? 2 : id === 'lark' ? 3 : 4;
}

/** The tucked end remains on the mattress after the sleeper leaves. */
export function foldedQuilt(root: Node, id: string, x: number, y: number, z = 0) {
  const dye = quiltDye(id);
  const shape = box(1, 1, 0.009, 18, 36, 1);
  const pos = shape.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const across = pos.getX(i) * 0.865, v = pos.getY(i) + 0.5, phase = 3 * Math.PI * v;
    const seam = 0.006 * Math.cos(across * 14 + dye) + 0.003 * Math.sin(32 * across);
    const offset = -Math.cos(phase) * (0.087 + seam);
    const height = 0.011 + v * 0.069 + 0.004 * Math.sin(phase * 2) + seam;
    // Sweep the thickness along the normal even at the two curved returns.
    const dx = Math.sin(phase) * (0.087 + seam), dy = 0.069 / (3 * Math.PI) + 0.008 * Math.cos(phase * 2);
    const n = pos.getZ(i) / Math.hypot(dx, dy);
    pos.setXYZ(i, offset - n * dy, height + n * dx, across + 0.008 * Math.sin(phase));
  }
  shape.computeVertexNormals();
  const end = new Mesh(shape, weave(dye));
  end.name = 'folded quilt';
  end.position.set(x, y, z);
  root.add(end);
}
