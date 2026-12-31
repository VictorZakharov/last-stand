// Build and tests only. Ask the game for the fixed stone and a unit roof.
import '../../src/headless/page';
import { bannerGeo, buildCryptSteps, buildHeadstoneGeo, gable } from '../../src/world/crypt';
import { buildForestSteps } from '../../src/world/forest';
import { canopyGeo } from '../../src/world/foliage';
import { built } from '../../src/entities/models/steps';
import { Wall, wallHit } from '../../src/world/wall';
import { hullOf } from '../../src/world/hull';
import { breakProp } from '../../src/world/destructible';
import { propTopAt, resolveWorld } from '../../src/world/collision';
import { G } from '../../src/state';
import { sigilPlates } from '../../src/world/standingSigil';
import { Mesh, Node, Vec3, World, type Geometry } from '../../src/engine/api/index.ts';
import type { Court } from './court.ts';

export function canopy() {
  let draws = 0;
  const { core, cards, lumps, leafLumps } = canopyGeo(() => ++draws / 256, [[0, 0, 0, 1], [0.5, 0, 0.1, 0.7]], 11, 1);
  return { draws, cards: cards.attributes.position.count,
    contacts: [core, ...lumps, ...leafLumps].map(g => Array.from(g.attributes.position.array)) };
}

/** The room's walkable boundary and the triangles an arrow or a blow meets.
 * Exercise the public queries after sealing and again after clearing a path. */
export function contacts(biome: 'crypt' | 'forest', seed: number) {
  G.scene = new World();
  const arena = built((biome === 'crypt' ? buildCryptSteps : buildForestSteps)(G.scene));
  arena.wall.seal();
  arena.roll?.(seed);
  const { wall, obstacles, props } = arena;
  G.arena = { biome, place: biome, wall, obstacles } as typeof G.arena;
  const rays = [], rim = [];
  for (let i = 0; i < 384; i++) {
    const a = Math.PI * 2 * i / 384, x = Math.cos(a), z = Math.sin(a);
    const h = [0.4, 1.5, 3, 5][i % 4], hit = wallHit();
    if (wall.cast(new Vec3(0, h, 0), new Vec3(57 * x, h, 57 * z), hit)) {
      rays.push([i, hit.t, hit.stone, hit.point.x, hit.point.z, hit.normal.x, hit.normal.y, hit.normal.z]);
    }
    const at = { x: x * 32, z: z * 32 };
    wall.keepIn(at, 0.46);
    rim.push([wall.reachAt(x, z), wall.rimAt(x, z), at.x, at.z]);
  }
  const probes = obstacles.map(({ x, z, r }) => ({ x: x + 0.19 * r, z: z - 0.27 * r }));
  const measure = () => probes.map(({ x, z }) => {
    const at = { x, z };
    resolveWorld(at, 0.33);
    return [propTopAt(x, z), at.x, at.z];
  });
  const circles = obstacles.map(({ x, z, r, h, prop }) => [x, z, r, h, prop?.id, prop?.max, prop?.kind]);
  const standing = measure();
  for (const prop of props) if (!(prop.id % 3)) breakProp(prop);
  return { rays, rim, circles, standing, broken: measure() };
}

function positions(g: Geometry): number[] {
  if (g.index) throw Error('The Crypt now builds indexed solids');
  return Array.from(g.attributes.position.array);
}

// Keep all the original Float32 bits, including the sign of zero. These
// attributes share the room's existing compressed data table.
function packed(g: Geometry): string {
  const points = g.attributes.position.array;
  if (!(points instanceof Float32Array)) throw Error('Expected Float32 collision positions');
  return Buffer.from(points.buffer, points.byteOffset, points.byteLength).toString('base64');
}

// Keep the face order chosen by Quickhull as indices into the procedural points.
function faces(g: Geometry) {
  const vertices = positions(g);
  const hull = positions(hullOf(g).geometry);
  const indices: number[] = [];
  for (let i = 0; i < hull.length; i += 3) {
    const found = vertices.findIndex((_, j) => j % 3 === 0
      && Object.is(vertices[j], hull[i]) && Object.is(vertices[j + 1], hull[i + 1]) && Object.is(vertices[j + 2], hull[i + 2]));
    if (found < 0) throw Error('A hull corner is missing from its source');
    indices.push(found / 3);
  }
  return indices;
}

class MeasuredWall extends Wall {
  readonly hulls: Court['hulls'] = {};
  override add(...args: Parameters<Wall['add']>) {
    const [node, , , hulled] = args;
    if (hulled) {
      const inputs = Array.isArray(hulled) ? hulled : node instanceof Mesh ? [node.geometry] : [];
      if (!inputs.length) throw Error('Unmeasured thicket');
      for (const input of inputs) {
        const key = positions(input).slice(0, 3).join();
        if (this.hulls[key]) throw Error('Ambiguous thicket shape');
        this.hulls[key] = faces(input);
      }
    }
    super.add(...args);
  }
}

export function shapes(width = 2, height = 1, length = 2): Court {
  const banners: Court['banners'] = {};
  // Record the actual stream. The setup roll for the Crypt's columns is independent.
  const scene = new Node();
  const crypt = buildCryptSteps(scene, undefined, rng => {
    const draws: number[] = [];
    const g = bannerGeo(() => { const roll = rng(); draws.push(roll); return roll; });
    if (!g.index || !draws.length || banners[draws[0]]) throw Error('Ambiguous Crypt banner');
    banners[draws[0]] = [draws.length, packed(g), Array.from(g.index.array)];
    return g;
  });
  for (const _ of crypt) { /* the wall is built in steps */ }
  if (!Object.keys(banners).length) throw Error('No Crypt banners measured');
  const { back, field } = sigilPlates(false);
  const plates = [back, sigilPlates(true).back, field].map(packed);
  const wall = new MeasuredWall('forest');
  built(buildForestSteps(new Node(), wall));
  return { banners, plates, stone: packed(buildHeadstoneGeo()), roof: positions(gable(width, height, length)), hulls: wall.hulls };
}
