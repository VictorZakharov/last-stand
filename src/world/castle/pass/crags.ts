import { InstancedMesh, type Node } from '../../../engine/api/index.ts';
import { drawAsClusters } from '../../../engine/clustered';
import { cullInCells, eachInstance } from '../../culling';
import { setInstance } from '../../props';
import { strewnPastWalls } from '../pastWalls';
import { cragStone } from './highland';
import { outcrops, type Outcrop } from './rocks';

/** The rocks set about the pass, under `parent`. */
export function* crags(parent: Node, prepared?: Outcrop[]): Generator<void> {
  const pieces = prepared ?? (yield* outcrops());
  const meshes: InstancedMesh[] = [];
  for (const [shape, { mine, coarse, fine }] of pieces.entries()) {
    const mesh = new InstancedMesh(coarse, cragStone(), mine.length);
    mine.forEach(({ x, y, z, wide, high, deep, turn, tip }, k) => setInstance(mesh, k, x, y, z, tip, turn, tip * 0.6, wide, high, deep));
    mesh.name = `pass rocks ${shape}`;
    mesh.castShadow = mesh.receiveShadow = false;
    drawAsClusters(mesh, fine);
    parent.add(...cullInCells(mesh, eachInstance));
    meshes.push(mesh);
    yield;
  }
  strewnPastWalls(meshes);
}
