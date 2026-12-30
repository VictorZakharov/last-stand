// A grown hero's head in every hair he may be shown with (`SHOWN_FROM` in src/entities/models/person/heroLook.ts), each
// drawn as large as he's seen from off, against his finest at that size: which is the least that looks the same there.
// Run
// in a live page: `lab live eval "(await import('/tools/lab/page/heroHairLevels.ts')).hairLevels(lab)"`; its sheet is
// shown on the page over the game, for `live picture`.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine/index';
import { pointScale } from '../../../src/core/renderer';
import { grownOn } from '../../../src/entities/models/person/heroHead';
import { SHOWN_FROM } from '../../../src/entities/models/person/heroLook';
import { grownAsPlayed, heroHeadsOn } from './heroHeads';
import { drawNow } from './light';
import { canvasOf, readOpaque } from './pixels';

/** how large he's drawn (pixels a metre: his head is 24 cm) and the ways he's looked at (degrees round from ahead) */
const USUAL = [500, 350, 250, 180, 130, 90, 60, 40], TURNS = [20, 180];
/** how much is held round his head (m); each is shown `TILE` px large on the sheet */
const HELD = 0.42;
/** a picture's pixels each blurred with those next to them before two are compared: a hair a pixel off is no fault */
const BLUR = 1;

function look(away: number, degrees: number): Vec3 {
  const { camera, player } = G, joint = player.model.joints!.head;
  joint.updateWorldMatrix(true, false);
  const ahead = new Vec3(0, 0, 1).transformDirection(joint.matrixWorld).setY(0).normalize();
  const turn = (degrees * Math.PI) / 180;
  const from = new Vec3(ahead.x * Math.cos(turn) + ahead.z * Math.sin(turn), 0,
    ahead.z * Math.cos(turn) - ahead.x * Math.sin(turn));
  const face = joint.getWorldPosition(new Vec3()).add(new Vec3(0, 0.12, 0));
  camera.position.copy(face).addScaledVector(from, away);
  camera.lookAt(face);
  camera.updateMatrixWorld();
  return face;
}

function blurred({ data, width, height }: ImageData): Float32Array {
  const out = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) {
    let sum = 0, count = 0;
    for (let v = Math.max(0, y - BLUR); v <= Math.min(height - 1, y + BLUR); v++) {
      for (let u = Math.max(0, x - BLUR); u <= Math.min(width - 1, x + BLUR); u++, count++) {
        sum += data[4 * (v * width + u) + c];
      }
    }
    out[3 * (y * width + x) + c] = sum / count;
  }
  return out;
}
/** How far two pictures are apart (0-255, the root of the mean square). */
function apart(a: ImageData, b: ImageData): number {
  const [x, y] = [blurred(a), blurred(b)];
  return Math.sqrt(x.reduce((sum, each, at) => sum + (each - y[at]) ** 2, 0) / x.length);
}

function hairDrawn(): number {
  let count = 0;
  const head = grownOn(G.player.model)?.onBody?.head ?? G.player.model.joints!.head;
  head.traverseVisible((piece) => {
    if (piece instanceof Mesh && /grown hair$/.test(piece.name)) count += piece.geometry.index!.count / 3;
  });
  return count;
}

/** The grown levels, the finest first. */
async function ready(lab: Lab): Promise<(keyof typeof SHOWN_FROM)[]> {
  const head = grownOn(G.player.model)!;
  // (each he may be seen in asked for in turn)
  const put = await grownAsPlayed(lab);
  for (const size of [2000, 800, 300]) {
    head.seenFrom(pointScale() / size);
    await heroHeadsOn();
  }
  put();
  return Object.keys(SHOWN_FROM) as (keyof typeof SHOWN_FROM)[];
}

/** What's seen as he goes from one to the next where he does (`SHOWN_FROM`), against what one frame of walking up to
 *  him changes there: a change of less than that isn't seen as one. A line a change. */
export async function hairChanges(lab: Lab, walked = 5 / 60): Promise<string> {
  const ordered = await ready(lab), head = grownOn(G.player.model)!, kept = { ...SHOWN_FROM }, lines: string[] = [];
  const eye = G.camera.position.clone(), turned = G.camera.quaternion.clone();
  const drawn = (level: keyof typeof SHOWN_FROM, size: number, away: number, turn: number): ImageData => {
    for (const each of ordered) SHOWN_FROM[each] = each === level ? 0 : Infinity;
    const side = Math.max(8, Math.round(size * HELD * (innerHeight / G.renderer.domElement.height)));
    look(away, turn);
    head.seenFrom(away);
    drawNow(lab);
    return readOpaque({ left: (innerWidth - side) / 2, top: (innerHeight - side) / 2, width: side, height: side });
  };
  try {
    for (let at = 0; at + 1 < ordered.length; at++) {
      const [finer, next] = [ordered[at], ordered[at + 1]], size = kept[finer], away = pointScale() / size;
      const told = TURNS.map((turn) => {
        const here = drawn(finer, size, away, turn);
        return `${apart(here, drawn(next, size, away, turn)).toFixed(1)} (a frame's walk ${
          apart(here, drawn(finer, size, away + walked, turn)).toFixed(1)})`;
      });
      lines.push(`${finer} to ${next} at ${size} px/m, ${away.toFixed(1)} m: from ahead ${told[0]}, from behind ${
        told[1]}`);
    }
  } finally {
    Object.assign(SHOWN_FROM, kept);
    G.camera.position.copy(eye);
    G.camera.quaternion.copy(turned);
  }
  return lines.join('\n');
}

/** the walk up to him (m from him) and a step of it: a frame's at a walk */
const WALK = { from: 14, to: 1.6, step: 0.05 };
/** his whole figure as it's framed on that walk: where its middle is over his feet and how much is held round it (m) */
const FIGURE = { middle: 0.95, held: 2.1 };

/** How he's drawn: in the detail he's drawn in where he is (`full`: all of him in his finest), until `back`. */
function detailOf(poolPixels: number): { drawnIn(full: boolean): void; back(): void } {
  const kept = { ...SHOWN_FROM };
  return {
    drawnIn(full) {
      for (const each of Object.keys(kept) as (keyof typeof kept)[]) {
        SHOWN_FROM[each] = full ? (each === 'near' ? 0 : Infinity) : kept[each];
      }
      RUST.bridge!.setPoolPixels(full ? 0.01 : poolPixels);
    },
    back() {
      Object.assign(SHOWN_FROM, kept);
      RUST.bridge!.setPoolPixels(poolPixels);
    },
  };
}

/** Pictures of all of him as large as he's seen from each of `aways` (m) and round him (`turns`, degrees), as he's
 *  drawn there and in his finest: two sheets laid out alike, for someone who isn't told which is which. */
export async function figureSheets(
  lab: Lab, poolPixels: number, aways: readonly number[], turns: readonly number[] = [25, 200],
): Promise<[string, string]> {
  await ready(lab);
  const { camera, player } = G, head = grownOn(player.model)!;
  const eye = camera.position.clone(), turned = camera.quaternion.clone(), detail = detailOf(poolPixels);
  const middle = player.obj.getWorldPosition(new Vec3());
  const ahead = new Vec3(0, 0, 1).transformDirection(player.model.joints!.root.matrixWorld).setY(0).normalize();
  middle.y += FIGURE.middle;
  const taken = (away: number, turn: number, full: boolean): HTMLCanvasElement => {
    detail.drawnIn(full);
    const way = ahead.clone().applyAxisAngle(new Vec3(0, 1, 0), (turn * Math.PI) / 180);
    camera.position.copy(middle).addScaledVector(way, away);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    head.seenFrom(away);
    drawNow(lab);
    const tall = Math.round((pointScale() / away) * FIGURE.held * (innerHeight / G.renderer.domElement.height));
    const high = Math.min(innerHeight, tall), wide = Math.round(high * 0.5);
    return canvasOf(readOpaque({
      left: (innerWidth - wide) / 2, top: (innerHeight - high) / 2, width: wide, height: high,
    }));
  };
  try {
    return [false, true].map((full) => {
      const shots = aways.flatMap((away) => turns.map((turn) => taken(away, turn, full)));
      const sheet = document.createElement('canvas');
      sheet.width = shots.reduce((sum, { width }) => sum + width, 0);
      sheet.height = Math.max(...shots.map(({ height }) => height));
      let x = 0;
      for (const shot of shots) {
        sheet.getContext('2d')!.drawImage(shot, x, 0);
        x += shot.width;
      }
      return sheet.toDataURL('image/png');
    }) as [string, string];
  } finally {
    detail.back();
    camera.position.copy(eye);
    camera.quaternion.copy(turned);
  }
}

/** Him walked up to a frame at a time, all of him in the detail he's drawn in where he is and in full: how much the
 *  picture changes in each step of the one over what it changes in the other. A piece of him going to another level is
 *  seen as a jump there. The worst steps, and what they'd be between two of full detail. */
export async function walkedUp(lab: Lab, poolPixels: number): Promise<string> {
  await ready(lab);
  const { camera, player } = G, detail = detailOf(poolPixels), head = grownOn(player.model)!;
  const eye = camera.position.clone(), turned = camera.quaternion.clone();
  const feet = player.obj.getWorldPosition(new Vec3()), middle = feet.clone().setY(feet.y + FIGURE.middle);
  const ahead = new Vec3(0, 0, 1).transformDirection(player.model.joints!.root.matrixWorld).setY(0).normalize();
  const taken = (away: number, full: boolean): ImageData => {
    detail.drawnIn(full);
    camera.position.copy(middle).addScaledVector(ahead, away);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    head.seenFrom(away);
    drawNow(lab);
    // (framed as he grows: what's left between two steps is the walk's own)
    const tall = Math.round((pointScale() / away) * FIGURE.held * (innerHeight / G.renderer.domElement.height));
    const side = Math.min(innerHeight, tall);
    const small = document.createElement('canvas');
    small.width = small.height = 320;
    const seen = canvasOf(readOpaque({
      left: (innerWidth - side) / 2, top: (innerHeight - side) / 2, width: side, height: side,
    }));
    small.getContext('2d')!.drawImage(seen, 0, 0, 320, 320);
    return small.getContext('2d')!.getImageData(0, 0, 320, 320);
  };
  const steps: { away: number; drawn: number; full: number; off: number }[] = [];
  try {
    let was: [ImageData, ImageData] | null = null;
    for (let away = WALK.from; away >= WALK.to; away -= WALK.step) {
      const now: [ImageData, ImageData] = [taken(away, false), taken(away, true)];
      if (was) {
        steps.push({ away, drawn: apart(was[0], now[0]), full: apart(was[1], now[1]), off: apart(now[0], now[1]) });
      }
      was = now;
      if (steps.length % 8 === 0) await new Promise((go) => { setTimeout(go, 0); });
    }
  } finally {
    detail.back();
    camera.position.copy(eye);
    camera.quaternion.copy(turned);
  }
  const mean = (of: 'drawn' | 'full' | 'off'): string => (
    steps.reduce((sum, each) => sum + each[of], 0) / steps.length).toFixed(2);
  const worst = [...steps].sort((a, b) => (b.drawn - b.full) - (a.drawn - a.full)).slice(0, 8);
  return [`${steps.length} steps: a step changes ${mean('drawn')} as drawn, ${mean('full')} in full detail; `
    + `the two are ${mean('off')} apart`,
    ...worst.map(({ away, drawn, full }) => (
      `at ${away.toFixed(2)} m: ${drawn.toFixed(2)} as drawn, ${full.toFixed(2)} in full`))].join('\n');
}

/** The table (a line a size: each hair's triangles and how far it is from the finest), and the sheet put on the
 *  page. */
export async function hairLevels(lab: Lab, SIZES = USUAL, TILE = 150): Promise<string> {
  const head = grownOn(G.player.model)!;
  const ordered = await ready(lab), kept = { ...SHOWN_FROM };
  const sheet = Object.assign(document.createElement('canvas'), {
    width: TILE * ordered.length, height: TILE * SIZES.length * TURNS.length,
  });
  const context = sheet.getContext('2d')!, lines: string[] = [];
  const eye = G.camera.position.clone(), turned = G.camera.quaternion.clone();
  context.imageSmoothingEnabled = false;
  context.font = '12px sans-serif';
  try {
    for (const [row, size] of SIZES.entries()) {
      const told = ordered.map(() => ({ off: 0, triangles: 0 }));
      for (const [way, turn] of TURNS.entries()) {
        let finest: ImageData | null = null;
        for (const [at, level] of ordered.entries()) {
          for (const each of ordered) SHOWN_FROM[each] = each === level ? 0 : Infinity;
          const away = pointScale() / size;
          const side = Math.max(8, Math.round(size * HELD * (innerHeight / G.renderer.domElement.height)));
          look(away, turn);
          head.seenFrom(away);
          drawNow(lab);
          const picture = readOpaque({
            left: (innerWidth - side) / 2, top: (innerHeight - side) / 2, width: side, height: side,
          });
          finest ??= picture;
          told[at].off = Math.max(told[at].off, apart(finest, picture));
          told[at].triangles = hairDrawn();
          const [x, y] = [at * TILE, (row * TURNS.length + way) * TILE];
          context.drawImage(canvasOf(picture), x, y, TILE, TILE);
          context.fillStyle = 'white';
          const triangles = (told[at].triangles / 1000).toFixed(1);
          context.fillText(`${level} at ${size}: ${triangles}k, ${apart(finest, picture).toFixed(1)}`, x + 4, y + 12);
        }
      }
      const words = told.map(({ off, triangles }, at) => (
        `${ordered[at]} ${(triangles / 1000).toFixed(1)}k ${off.toFixed(1)}`));
      lines.push(`${size} px/m: ${words.join(' | ')}`);
    }
  } finally {
    Object.assign(SHOWN_FROM, kept);
    G.camera.position.copy(eye);
    G.camera.quaternion.copy(turned);
  }
  document.getElementById('hair-levels')?.remove();
  Object.assign(sheet, { id: 'hair-levels' }).style.cssText = 'position:fixed;left:0;top:0;z-index:99999';
  document.body.append(sheet);
  return lines.join('\n');
}
