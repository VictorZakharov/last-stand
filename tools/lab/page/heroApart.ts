// Two frames of a hero at one moment held to each other, pixel by pixel (`lab bothways`, `bothWays.ts`): how many of
// his are apart, by how much, and on which of his pieces, as the engine says what shows at each (`seen.ts`).
import type { Lab } from './lab';
import type { Color, Mesh, Node } from './sceneApi.ts';
import type { Canvas, CanvasBox } from './light';
import type { Seen } from './seen';

/** how far a channel must be off to be another pixel (levels of 255) */
export const APART_LEVELS = 12;
/** how far round it a pixel's like is looked for (pixels): an edge a rung moves by less is the same edge */
const LIKE_WITHIN = 1;

/** Whether `mesh` is a part of him: under his root, or one of his merged slots. */
export function isHis(lab: Lab, mesh: Mesh): boolean {
  if (mesh.userData.bodyOf === lab.player.obj) return true;
  for (let at: Node | null = mesh; at; at = at.parent) if (at === lab.player.obj) return true;
  return false;
}

/** What a line calls the node over a piece: the joint of his it hangs on, or the nearest named node's name. */
function hangsOn(lab: Lab, mesh: Mesh): string {
  const joints = Object.entries(lab.player.model.joints ?? {});
  for (let over: Node | null = mesh.parent; over; over = over.parent) {
    const joint = joints.find(([, node]) => node === over);
    if (joint) return joint[0];
    if (over.name) return over.name;
  }
  return 'nothing named';
}

/** A piece's name as a line says it: its own or its colour, and what it hangs on. */
export function pieceName(lab: Lab, mesh: Mesh): string {
  const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as { color?: Color };
  const colour = material.color ? `#${material.color.getHexString()}` : 'no colour';
  if (mesh.userData.bodyOf) return `${colour} in his merged body`;
  return `${mesh.name || colour} on ${hangsOn(lab, mesh)}`;
}

/** How far apart `one`'s pixel `from` and `other`'s pixel `to` are, by their channel furthest apart (levels). */
function levelsOff(one: Canvas, from: number, other: Canvas, to: number): number {
  let off = 0;
  for (let channel = 0; channel < 3; channel++) {
    off = Math.max(off, Math.abs(one.pixels[from * 4 + channel] - other.pixels[to * 4 + channel]) * 255);
  }
  return off;
}

/** How far off the likest pixel of `other` is, within `LIKE_WITHIN` of `one`'s pixel at (`x`, `y`) (levels). */
function likestOff(one: Canvas, other: Canvas, x: number, y: number): number {
  let likest = Infinity;
  for (let row = Math.max(0, y - LIKE_WITHIN); row <= Math.min(one.height - 1, y + LIKE_WITHIN); row++) {
    for (let column = Math.max(0, x - LIKE_WITHIN); column <= Math.min(one.width - 1, x + LIKE_WITHIN); column++) {
      likest = Math.min(likest, levelsOff(one, y * one.width + x, other, row * one.width + column));
    }
  }
  return likest;
}

/** How far apart `one` and `other` are at (`x`, `y`): each one's pixel there against the likest of the other's. */
function offAt(one: Canvas, other: Canvas, x: number, y: number): number {
  const here = levelsOff(one, y * one.width + x, other, y * one.width + x);
  if (here <= APART_LEVELS) return here;
  return Math.max(likestOff(one, other, x, y), likestOff(other, one, x, y));
}

/** What two frames of his box differ by: pixels of him apart, and on which of his pieces. */
export interface Apart {
  pixels: number;
  /** the pixel furthest apart: by how many levels, and what it lies on */
  most: number;
  mostOn: string;
  by: Map<string, number>;
}

/** The pixels of him (as `seen` has him, those showing a mesh `counts` takes) at which `one` and `other` differ, and
 *  what they lie on. */
export function apartOf(lab: Lab, one: Canvas, other: Canvas, seen: Seen, box: CanvasBox,
  counts = (mesh: Mesh): boolean => isHis(lab, mesh)): Apart {
  const by = new Map<string, number>();
  let pixels = 0;
  let most = 0;
  let mostOn = 'nothing';
  for (let at = 0; at < one.pixels.length / 4; at++) {
    const x = at % one.width;
    const y = Math.floor(at / one.width);
    const off = offAt(one, other, x, y);
    if (off <= APART_LEVELS) continue;
    const shows = seen.pixel(box.left + x, seen.height - 1 - (box.bottom + y))?.mesh;
    if (!shows || !counts(shows)) continue;
    pixels++;
    const name = pieceName(lab, shows);
    if (off > most) {
      most = off;
      mostOn = `${name} at ${x}, ${one.height - 1 - y}`;
    }
    by.set(name, (by.get(name) ?? 0) + 1);
  }
  return { pixels, most: Math.round(most), mostOn, by };
}

/** `apart`'s pieces as a line says them, the most pixels first. */
export function piecesSaid(apart: Apart, count: number): string {
  const sorted = [...apart.by].sort((a, b) => b[1] - a[1]);
  return sorted.slice(0, count).map(([name, pixels]) => `${name} ${pixels}`).join(', ') || 'none';
}

/** Where `frame` is apart from `whole`: those pixels red over the frame darkened. */
export function apartPicture(frame: Canvas, whole: Canvas): Canvas {
  const pixels = new Float32Array(whole.pixels.length);
  for (let at = 0; at < pixels.length; at += 4) {
    const apart = offAt(frame, whole, (at / 4) % whole.width, Math.floor(at / 4 / whole.width)) > APART_LEVELS;
    for (let channel = 0; channel < 3; channel++) pixels[at + channel] = whole.pixels[at + channel] * 0.35;
    if (apart) pixels.set([1, 0, 0], at);
    pixels[at + 3] = 1;
  }
  return { ...whole, pixels };
}
