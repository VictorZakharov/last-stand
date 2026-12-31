// Compare the same hand at the same instant. Keep a channel per bone so
// neighboring joints with the same *slot* in skinWeight stay distinct.
import { MeshoptSimplifier as simplify } from 'meshoptimizer/simplifier';
import { Attribute, Geometry, SkinnedMesh, type Node } from './sceneApi.ts';
import { drawnSkin, type Hand } from '../../../src/entities/models/hands';
import type { Tile } from './lab';

export const unchanged = { name: 'hand unchanged', what: 'the full mesh was left in the reduced view' };

function piece(mesh: SkinnedMesh, side?: 'L' | 'R') {
  const original = mesh.geometry;
  const { position, normal, skinIndex, skinWeight, uv } = original.attributes;
  const channels = new Map<number, number>();
  mesh.skeleton.bones.forEach(({ name }, i) => {
    if (!side || (name.endsWith('.' + side) && /^dressed (hand|finger)/.test(name))) channels.set(i, channels.size);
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
  const weights = Array.from({ length: stride }, (_, i) => i < 3 ? 0.003 : 0.009);
  return { mesh, original, count, reduce(target: number) {
    const [kept] = simplify.simplifyWithAttributes(Uint32Array.from(hand), Float32Array.from(position.array), 3,
      data, stride, weights, null, 3 * Math.min(count, target), 1, ['LockBorder', 'ErrorAbsolute', 'Sparse']);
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

export async function handBudget(root: Node, hand: Hand, dressed: boolean, side: 'L' | 'R', label: string,
  capture: () => Tile[], lines: string[], problems: string[], canary: boolean) {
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
    pieces.push(piece(drawnSkin(hand)), piece(hand.nails));
  }
  const full = pieces.reduce((sum, p) => sum + p.count, 0);
  if (!full) throw new Error(label + ' missing hand geometry');
  const pictures = [];
  for (const target of [3400, 882]) {
    const reduced = pieces.map(p => p.reduce(Math.round(target * p.count / full)));
    try {
      if (!canary) pieces.forEach(({ mesh }, i) => {
        mesh.geometry = reduced[i].geometry;
        mesh.redraw();
      });
      const actual = pieces.reduce((sum, p, i) => sum + (p.mesh.geometry === p.original ? p.count : reduced[i].triangles), 0);
      lines.push(label + ' triangles ' + full + ' -> ' + actual + ' (target ' + target + ')');
      if (!actual || actual >= full) problems.push(label + ' ' + unchanged.name);
      pictures.push({ label: label + '-' + target, tiles: capture(), notes: [] });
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
