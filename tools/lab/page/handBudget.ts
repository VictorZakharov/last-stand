// Compare the same hand at the same instant. Keep a channel per bone so
// neighboring joints with the same *slot* in skinWeight stay distinct.
import { MeshoptSimplifier as simplify } from 'meshoptimizer/simplifier';
import { Attribute, Geometry, SkinnedMesh, type Node } from './sceneApi.ts';
import { drawnSkin, type Hand } from '../../../src/entities/models/hands';
import type { Tile } from './lab';

/** A failed swap planted by the lab's canary. */
export const unchanged = { name: 'hand unchanged', what: 'the full mesh was left in the reduced view' };

// Keep a curved plate and its buried rim together. Independent collapses on
// either side of the rim punched holes in the nails. Sample the sculpt's
// 7 by 8 grid at both ends and through the arch, including its matching rim.
function plates(small: boolean): Uint32Array {
  const cols = small ? [0, 3, 6] : [0, 1, 3, 5, 6];
  const rows = small ? [0, 3, 7] : [0, 1, 3, 6, 7];
  const out: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => out.push(a, b, c, a, c, d);
  for (let start = 0; start < 5 * 82; start += 82) {
    const at = (x: number, y: number) => start + 7 * y + x;
    for (let y = 1; y < rows.length; y++) for (let x = 1; x < cols.length; x++) {
      quad(at(cols[x - 1], rows[y - 1]), at(cols[x - 1], rows[y]), at(cols[x], rows[y]), at(cols[x], rows[y - 1]));
    }
    const edge = [...cols, ...rows.slice(1).map(y => 6 + y), ...cols.slice(0, -1).reverse().map(x => 19 - x),
      ...rows.slice(1, -1).reverse().map(y => 26 - y)];
    const top = (i: number) => i <= 6 ? at(i, 0) : i <= 13 ? at(6, i - 6) : i <= 19 ? at(19 - i, 7) : at(0, 26 - i);
    edge.forEach((a, i) => {
      const b = edge[(i + 1) % edge.length];
      quad(top(a), top(b), start + 56 + b, start + 56 + a);
    });
  }
  return Uint32Array.from(out);
}

/** Count just the hand for budgets. Include the wrist and sleeve for the orbit film. */
export function piece(mesh: SkinnedMesh, side?: 'L' | 'R', forearm = false) {
  const original = mesh.geometry;
  const { position, normal, skinIndex, skinWeight, uv } = original.attributes;
  const channels = new Map<number, number>();
  mesh.skeleton.bones.forEach(({ name }, i) => {
    const arm = forearm && /^dressed (forearm|twist)/.test(name);
    if (!side || (name.endsWith('.' + side) && (arm || /^dressed (hand|finger)/.test(name)))) {
      channels.set(i, channels.size);
    }
  });
  const inside = new Uint8Array(position.count);
  const stride = 3 + channels.size + (uv && !side ? 2 : 0);
  const data = new Float32Array(position.count * stride);
  for (let i = 0; i < position.count; i++) {
    const at = i * stride;
    let share = 0;
    for (let k = 0; k < 4; k++) {
      const channel = channels.get(skinIndex.getComponent(i, k));
      if (channel === undefined) continue;
      const weight = skinWeight.getComponent(i, k);
      share += weight;
      data[at + 3 + channel] += weight;
    }
    if (share < 0.5) continue;
    inside[i] = 1;
    for (let k = 0; k < 3; k++) data[at + k] = normal.getComponent(i, k);
    if (uv && !side) {
      data[at + stride - 2] = uv.getX(i);
      data[at + stride - 1] = uv.getY(i);
    }
  }
  const hand: number[] = [], rest: number[] = [];
  const index = original.index!.array;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    (inside[a] && inside[b] && inside[c] ? hand : rest).push(a, b, c);
  }
  const count = hand.length / 3;
  const weights = Array.from({ length: stride }, (_, i) => i < 3 ? 0.005 : 0.006);
  return { mesh, original, hand, count, reduce(target: number, plate?: Uint32Array) {
    const kept = plate ?? simplify.simplifyWithAttributes(Uint32Array.from(hand), Float32Array.from(position.array), 3,
      data, stride, weights, null, 3 * Math.min(count, target), 1, ['LockBorder', 'ErrorAbsolute', 'Sparse'])[0];
    // Compact every stream together. Never mutate a shared sculpt or its pooled levels.
    const indices = new Uint32Array(rest.length + kept.length);
    indices.set(rest);
    indices.set(kept, rest.length);
    const [remap, size] = simplify.compactMesh(indices);
    const geometry = new Geometry();
    for (const [name, attr] of Object.entries(original.attributes)) {
      const width = attr.itemSize;
      const packed = attr.array.slice(0, size * width);
      for (let i = 0; i < remap.length; i++) {
        if (remap[i] >= size) continue;
        packed.set(attr.array.subarray(i * width, (i + 1) * width), remap[i] * width);
      }
      geometry.setAttribute(name, new Attribute(packed, width, attr.normalized));
    }
    geometry.setIndex(indices);
    geometry.boundingSphere = original.boundingSphere;
    return { geometry, triangles: kept.length / 3 };
  } };
}

/** Capture the same pose with two smaller meshes, restoring the original after each capture. */
export async function handBudget(root: Node, hand: Hand, dressed: boolean, side: 'L' | 'R', label: string,
  reference: Tile[], capture: () => Tile[], lines: string[], problems: string[], canary: boolean) {
  await simplify.ready;
  const pieces: ReturnType<typeof piece>[] = [];
  if (dressed) {
    root.traverseVisible(node => {
      if (node instanceof SkinnedMesh && node.name.endsWith(' dressed 9')) {
        const skin = piece(node, side);
        if (skin.count) pieces.push(skin);
      }
    });
  } else {
    if (hand.nails.geometry.attributes.position.count !== 5 * 82) throw new Error('Expected the full five nail grids');
    pieces.push(piece(drawnSkin(hand)), piece(hand.nails));
  }
  const full = pieces.reduce((sum, p) => sum + p.count, 0);
  if (!full) throw new Error(label + ' missing hand geometry');
  const pictures = [];
  for (const target of [3400, 882]) {
    const plate = dressed ? undefined : plates(target === 882);
    const reduced = pieces.map(p => plate
      ? p.reduce(target - plate.length / 3, p.mesh === hand.nails ? plate : undefined)
      : p.reduce(Math.round(target * p.count / full)));
    try {
      if (!canary) pieces.forEach(({ mesh }, i) => {
        mesh.geometry = reduced[i].geometry;
        mesh.redraw();
      });
      const actual = pieces.reduce((sum, p, i) =>
        sum + (p.mesh.geometry === p.original ? p.count : reduced[i].triangles), 0);
      lines.push(label + ' triangles ' + full + ' -> ' + actual + ' (target ' + target + ')');
      const tiles = capture();
      if (!actual || actual >= full || tiles.every((tile, i) => tile.png === reference[i].png)) {
        problems.push(label + ' ' + unchanged.name);
      }
      if (!canary && actual > target + 1) problems.push(label + ' above target ' + target);
      pictures.push({ label: label + '-' + target, tiles, notes: [] });
    } finally {
      pieces.forEach(({ mesh, original }, i) => {
        mesh.geometry = original;
        mesh.redraw();
        reduced[i].geometry.dispose();
      });
    }
  }
  return pictures;
}
