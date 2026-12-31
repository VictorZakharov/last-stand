// `lab decor`'s shots: the game's own camera put where a player would look from (a step back walking up to a display,
// straight over it, close round a piece), the room's walls cut away for it as the game cuts them for its camera, the
// frame drawn and read off the engine's canvas, the camera put back. The game's views frame the hero: in the house
// of records' corners by the door the displays fell at a frame's edge or behind him, and a close-up on the hero's
// turn was taken from inside the music box's lid.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { frameRect } from '../../../src/core/renderer';
import { updateSeeThrough } from '../../../src/core/seeThrough';
import { canvasOf, readOpaque, type Area } from './pixels';
import { builtRoom } from './roomFrame';

/** Where a shot looks from: the point it looks at, the way back from it to the camera, how far, and its field of
 *  view (degrees). */
export interface Aim {
  at: Vec3;
  from: Vec3;
  distance: number;
  fov: number;
}

/** the camera's near plane for a shot (m): a close-up stands 0.3 m off a piece */
const NEAR = 0.02;

/** The middle square of the frame as drawn (css px, as `readOpaque` reads them): the frame is as wide as the window
 *  but may be shorter, and read by the window's height the shots held a band of it between black. */
function squareArea(): Area {
  const frame = frameRect();
  const tall = frame.height / (frame.width / innerWidth);
  const side = Math.min(innerWidth, tall);
  return { left: (innerWidth - side) / 2, top: (tall - side) / 2, width: side, height: side };
}

/** The frame drawn now by the game's camera, read off the engine's canvas. */
function drawnNow(lab: Lab): ImageData {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
  return readOpaque(squareArea());
}

/** The game's camera on `aim`, the room shown cut away for it; returns what puts both back. */
function aimed(aim: Aim): () => void {
  const camera = G.camera;
  const kept = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov,
    near: camera.near };
  camera.position.copy(aim.at).addScaledVector(aim.from.clone().normalize(), aim.distance);
  camera.fov = aim.fov;
  camera.near = NEAR;
  camera.updateProjectionMatrix();
  camera.lookAt(aim.at);
  camera.updateMatrixWorld();
  const room = G.arena.room ? builtRoom(G.arena.room) : null;
  room?.cutAway(camera.position);
  // (what stands between him and the camera stands whole: its thinning round the hero is the game views')
  updateSeeThrough(aim.at.x, aim.at.y, aim.at.z, 0, 0);
  return () => {
    camera.position.copy(kept.position);
    camera.quaternion.copy(kept.quaternion);
    camera.fov = kept.fov;
    camera.near = kept.near;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    room?.cutAway(camera.position);
  };
}

/** The frame drawn from `aim` with `node` shown and then hidden (the hero hidden throughout), each drawn steady: the
 *  pixels that differ are the node's (and its shadow's, which a reading tells apart by their being darker shown). */
export function shownAndHidden(
  lab: Lab,
  aim: Aim,
  node: { visible: boolean }
): { shown: ImageData; hidden: ImageData } {
  const hero = G.player.obj.visible;
  const was = node.visible;
  G.player.obj.visible = false;
  const restore = aimed(aim);
  try {
    node.visible = true;
    drawnNow(lab);
    const shown = drawnNow(lab);
    node.visible = false;
    drawnNow(lab);
    const hidden = drawnNow(lab);
    return { shown, hidden };
  } finally {
    node.visible = was;
    restore();
    G.player.obj.visible = hero;
  }
}

/** `image` as a picture named `view`. */
export function tileOf(image: ImageData, view: string): Tile {
  const canvas = canvasOf(image);
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** The same camera as a close-up, sampled once per film frame. JPEG keeps
 * the full set small enough to return to the lab's encoder in one pass. */
export function filmFrame(lab: Lab, aim: Aim, showHero = false): string {
  const hero = G.player.obj.visible;
  const restore = aimed(aim);
  try {
    G.player.obj.visible = showHero;
    return canvasOf(drawnNow(lab)).toDataURL('image/jpeg', 0.95).split(',')[1];
  } finally {
    G.player.obj.visible = hero;
    restore();
  }
}

/** Each of `aims` drawn as the player would see it from there, the hero hidden, as one moment. */
export function shot(lab: Lab, label: string, notes: string[], aims: Record<string, Aim>, showHero = false): Pictured {
  const hero = G.player.obj.visible;
  G.player.obj.visible = showHero;
  const tiles: Tile[] = [];
  try {
    for (const [view, aim] of Object.entries(aims)) {
      const restore = aimed(aim);
      try {
        // (the engine's first frame after the camera moves isn't its steady one: it's drawn and let go)
        drawnNow(lab);
        tiles.push(tileOf(drawnNow(lab), view));
      } finally {
        restore();
      }
    }
  } finally {
    G.player.obj.visible = hero;
  }
  return { label, tiles, notes };
}
