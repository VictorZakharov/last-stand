// The travelling light is a continuous strip. Its curve lives on the model, even
// for a visitor who joins halfway through an action. Only spray and dust drift free.
import { additive } from '../../core/effectGlow';
import { AHEAD } from '../../engine/pipelinesAside';
import { Mesh, ring, Vec3, type Node } from '../../engine/api/index.ts';
import { plane } from '../../engine/api/shapes/index.ts';
import { lightStrip } from '../../fx/lightStrip';
import { G } from '../../state';

import { artFor, isTrail, patterns, strands, type Dial, type Pattern, type Trail } from './filigreeArt';
import type { Mechanism } from '../data/joinery';

export const ribbonSteps = 48;
// Filled and consumed synchronously. The posed vertices live in each strip's own attribute.
const path = Array.from({ length: ribbonSteps + 1 }, () => new Vec3());

function makeStrip(kind: Trail) {
  const rows = strands[kind];
  const inks = [...new Set(rows)], key = inks.join('+');
  const strip = lightStrip('Homestead ' + key, path.length, rows.length, kind !== 'surf', artFor(kind));
  const uv = strip.mesh.geometry.getAttribute('uv');
  rows.forEach((ink, j) => {
    const row = inks.indexOf(ink);
    for (let k = 0; k < path.length; k++) {
      const i = (j * path.length + k) * 2, u = k / ribbonSteps;
      uv.setXY(i, u, row / inks.length);
      uv.setXY(i + 1, u, (row + 1) / inks.length);
    }
  });
  return strip;
}

function makeDial(kind: Dial) {
  const material = additive(0xffffff, 1.65);
  material.map = artFor(kind);
  // The nearest marks are 118 or 142 px from the centre of the 512px
  // painting. Leave 30px for the halo, skip the empty middle and corners.
  const face = new Mesh(kind === 'whale' ? plane(1, 1) : ring(kind === 'corona' ? .17 : .215, .5, 48), material);
  face.visible = false;
  face.name = 'Homestead ' + kind;
  return { mesh: face, mat: material, dispose() { material.dispose(); face.geometry.dispose(); } };
}

// One instance of each design can be placed. Keep the prepared layers detached
// between uses and release their buffers with the piece, even if it is sold mid-pose.
const strips = new Map<Trail, ReturnType<typeof makeStrip>>();
const dials = new Map<Dial, ReturnType<typeof makeDial>>();
const pending = new Set<Pattern>();

function stripFor(key: Trail) {
  const strip = strips.get(key) ?? makeStrip(key);
  strips.set(key, strip);
  return strip;
}

function dialFor(key: Dial) {
  const face = dials.get(key) ?? makeDial(key);
  dials.set(key, face);
  return face;
}

export function queueLayers(id: Mechanism) {
  for (const key of patterns[id]) pending.add(key);
}

export function prepareLayer(key: Pattern) {
  if (!pending.delete(key)) return;
  const layer = isTrail(key) ? stripFor(key) : dialFor(key);
  AHEAD.prepare?.([layer.mesh]);
}

// A new placement can bypass the door's loading steps. Spread those uploads
// over separate frames, with a synchronous fallback for an immediate press.
export function prepareNextLayer() {
  if (!pending.size) return;
  const next = pending.values().next();
  if (!next.done) prepareLayer(next.value);
}

export function releaseLayers(id: Mechanism) {
  for (const key of patterns[id]) {
    pending.delete(key);
    if (isTrail(key)) {
      strips.get(key)?.dispose();
      strips.delete(key);
    } else {
      dials.get(key)?.dispose();
      dials.delete(key);
    }
  }
}

function attach(mesh: Mesh, restore: (() => void)[]) {
  mesh.visible = false;
  G.scene.add(mesh);
  restore.push(() => { mesh.visible = false; G.scene.remove(mesh); });
}

export function ribbons(owner: Node, restore: (() => void)[], kind: Trail) {
  const strip = stripFor(kind);
  attach(strip.mesh, restore);
  return (index: number, width: number, opacity: number, curve: (p: Vec3, u: number, j: number) => void, frame = owner) => {
    if (index === 0) {
      strip.mesh.visible = owner.visible && opacity > .001;
      strip.mat.opacity = opacity;
    }
    if (!strip.mesh.visible) return;
    const world = frame.matrixWorld;
    for (let j = 0; j < path.length; j++) {
      curve(path[j], j / ribbonSteps, j);
      path[j].applyMatrix4(world);
    }
    strip.lay(path, index, width, 0);
  };
}

export function dial(owner: Node, restore: (() => void)[], kind: Dial, y: number, z: number) {
  const { mesh: face, mat: material } = dialFor(kind);
  owner.localToWorld(face.position.set(0, y, z));
  attach(face, restore);
  return (diameter: number, turn: number, opacity: number, x = 0, lift = 0) => {
    if (kind === 'whale') owner.localToWorld(face.position.set(x, y + lift, z));
    face.visible = owner.visible && opacity > .001;
    face.scale.setScalar(diameter);
    if (kind === 'corona' || kind === 'whale') face.quaternion.copy(G.camera.quaternion);
    else {
      owner.getWorldQuaternion(face.quaternion);
      if (kind === 'compass') face.rotateX(-Math.PI / 2);
    }
    face.rotateZ(turn);
    material.opacity = opacity;
  };
}
