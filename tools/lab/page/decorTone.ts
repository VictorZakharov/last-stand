// `lab decor`'s marble read as the player sees it (from review, the PC Manager's: the Marble Bust "reads warm tan under
// the firelight rather than marble"). The bust on its spot in the house of records, seen from where a player stands
// below it, its pixels told from the room's by drawing the frame with it shown and hidden: a pixel brighter shown, by
// more than `PIECE_STEP`, with every pixel round it so too, is the bust's (a pixel at its edge blends the wall's orange
// in; one darker shown is its shadow). The room's firelight makes anything pale warm: read against a fixed colour, a
// marble of no red at all still read 1.4 times as red as blue there, and a white one 2.4 (the edge pixels' orange and
// the light's). So it's read against the same bust drawn in a plain stone white (the curios' `marble`, a warm white,
// already drawn in the room by the owl's plinth, so nothing compiles), in the same light from the same place: the
// marble must read clearly cooler and greyer than that (`COOLER`), and none of it blown white (a glow). Its fine detail
// is said beside the plain white's, not held: the bust some 70 px across there, its veins add 7% to the carving's (they
// show plainly close up, `--pieces`), and no limit on so small a difference meant anything. `--canary` tints the
// marble tan and takes its cool fill away for its reading; it must be seen.
import { Box3, Vec3, boundsOf, type Mesh, type Node } from './sceneApi.ts';
import type { Lab } from './lab';
import type { LitMaterial } from '../../../src/engine/api/index.ts';
import { fineMats } from '../../../src/world/decorKit';
import { recordsDecor } from '../../../src/world/recordsDecor';
import { shownAndHidden, tileOf, type Aim } from './decorShots';
import type { Findings } from './decorStand';

/** the pieces read: carved stone, which should read as stone whatever the room's light */
const STONE = ['bust'] as const;
/** where a player looks from at a piece on a bookcase's top, 2.6 m up: a few steps back, his eyes below it */
const PLAYER_VIEW = { from: new Vec3(0.3, -0.35, 1), distance: 2.2, fov: 50 };
/** how much brighter a pixel must be shown than hidden to be the piece's (of white) */
const PIECE_STEP = 0.04;
/** the least pixels a reading needs to say anything */
const PIXELS_LEAST = 200;
/** how much of the plain white's warmth (red over blue) and saturation the marble may keep, at most */
const COOLER = 0.85;
/** a pixel counts as blown white with every channel past `BLOWN`; the share of the marble that may be */
const BLOWN = 0.97;
const BLOWN_MOST = 0.02;
/** what the canary tints the marble, its cool fill taken away: the tan it read as (tinted alone, the fill kept it
 *  cool enough to pass) */
const CANARY_TAN = 0xf0b080;

/** A reading of the pixels a piece covers: their mean colour (0 to 1 a channel), its warmth (red over blue) and
 *  saturation ((max - min) / max), their fine detail (`detailOf`), their share blown white, their count. */
interface Tone {
  mean: [number, number, number]; warm: number; saturated: number; detail: number; blown: number; count: number;
}

/** how far round a pixel its neighbourhood reaches (px): a 5 by 5 square */
const AROUND = 2;

/** How much fine detail `shown` holds under `mask`: each pixel's brightness against its neighbourhood's mean (those
 *  of it under the mask), in fractions of white. The veins, small against the piece, show here; the light's fall
 *  across it, broad, doesn't (read as the brightness's spread, a plain white's darker shaded side outread the veins; over the mean
 *  brightness, the marble's cool fill, lifting all of it alike, read as less detail). */
function detailOf(shown: ImageData, mask: Uint8Array): number {
  const { width, height } = shown;
  const light = (p: number): number => (shown.data[p * 4] + shown.data[p * 4 + 1] + shown.data[p * 4 + 2]) / (3 * 255);
  let off = 0;
  let count = 0;
  for (let y = AROUND; y < height - AROUND; y++) {
    for (let x = AROUND; x < width - AROUND; x++) {
      const p = y * width + x;
      if (!mask[p]) continue;
      let near = 0;
      let nearCount = 0;
      for (let dy = -AROUND; dy <= AROUND; dy++) {
        for (let dx = -AROUND; dx <= AROUND; dx++) {
          const q = p + dy * width + dx;
          if (!mask[q]) continue;
          near += light(q);
          nearCount++;
        }
      }
      off += Math.abs(light(p) - near / nearCount);
      count++;
    }
  }
  return count ? off / count : 0;
}

/** Which pixels are the piece's: brighter shown than hidden by `PIECE_STEP`, and every pixel round them too. */
function pieceMask(shown: ImageData, hidden: ImageData): Uint8Array {
  const { width, height } = shown;
  const brighter = new Uint8Array(width * height);
  for (let p = 0; p < brighter.length; p++) {
    const now = shown.data[p * 4] + shown.data[p * 4 + 1] + shown.data[p * 4 + 2];
    const before = hidden.data[p * 4] + hidden.data[p * 4 + 1] + hidden.data[p * 4 + 2];
    brighter[p] = (now - before) / (3 * 255) >= PIECE_STEP ? 1 : 0;
  }
  const inner = new Uint8Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let all = 1;
      for (let dy = -1; dy <= 1 && all; dy++) {
        for (let dx = -1; dx <= 1 && all; dx++) all = brighter[(y + dy) * width + x + dx];
      }
      inner[y * width + x] = all;
    }
  }
  return inner;
}

/** The tone of `shown`'s pixels under `mask`. */
function toneOf(shown: ImageData, mask: Uint8Array): Tone {
  const sum = [0, 0, 0];
  let count = 0;
  let blown = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const rgb = [shown.data[p * 4] / 255, shown.data[p * 4 + 1] / 255, shown.data[p * 4 + 2] / 255];
    for (let c = 0; c < 3; c++) sum[c] += rgb[c];
    count++;
    if (rgb.every((v) => v >= BLOWN)) blown++;
  }
  const mean = sum.map((v) => v / Math.max(count, 1)) as [number, number, number];
  const [r, g, b] = mean;
  const most = Math.max(r, g, b, 1e-6);
  return {
    mean, warm: r / Math.max(b, 1e-6), saturated: (most - Math.min(r, g, b)) / most, detail: detailOf(shown, mask),
    blown: blown / Math.max(count, 1), count,
  };
}

/** The aim at `node` from a player's distance below it, turned as it faces. */
function playerAim(node: Node): Aim {
  const at = boundsOf(node, new Box3(), true).getCenter(new Vec3());
  const from = PLAYER_VIEW.from.clone().applyAxisAngle(new Vec3(0, 1, 0), node.rotation.y);
  return { at, from, distance: PLAYER_VIEW.distance, fov: PLAYER_VIEW.fov };
}

/** `node`'s meshes in `material` worn in `instead` while `read` runs. */
function wearing<T>(node: Node, material: LitMaterial, instead: LitMaterial, read: () => T): T {
  const worn: Mesh[] = [];
  node.traverse((part) => {
    const mesh = part as Mesh;
    if (mesh.isMesh && mesh.material === material) worn.push(mesh);
  });
  for (const mesh of worn) mesh.material = instead;
  try {
    return read();
  } finally {
    for (const mesh of worn) mesh.material = material;
  }
}

/** A tone in a line's words. */
function said(tone: Tone): string {
  return `mean ${tone.mean.map((v) => v.toFixed(2)).join('/')}, warmth ${tone.warm.toFixed(2)}, saturation `
    + `${tone.saturated.toFixed(2)}, detail ${tone.detail.toFixed(3)}, ${(tone.blown * 100).toFixed(1)}% blown`;
}

/** Each stone piece shown in the house of records read for its tone against a plain stone white, and pictured. */
export function stoneToneRead(lab: Lab, f: Findings, canary: boolean): void {
  const stone = fineMats();
  const white = stone.veined.color.getHex();
  const fill = stone.veined.emissive.getHex();
  for (const id of STONE) {
    const piece = recordsDecor().find((p) => p.id === id && p.piece.visible);
    if (!piece) {
      f.problems.push(`the ${id} isn't shown in the house of records to read its tone`);
      continue;
    }
    const aim = playerAim(piece.piece);
    if (canary) {
      stone.veined.color.setHex(CANARY_TAN);
      stone.veined.emissive.setHex(0);
    }
    const frames = shownAndHidden(lab, aim, piece.piece);
    stone.veined.color.setHex(white);
    stone.veined.emissive.setHex(fill);
    const plainFrames = wearing(piece.piece, stone.veined, stone.marble, () => shownAndHidden(lab, aim, piece.piece));
    // (its pixels found in the plain white's frames, the same shape lit brighter: found in its own, the canary's tan,
    // darker than the bookcase behind it where Auto-place stands it, showed 43 px)
    const mask = pieceMask(plainFrames.shown, plainFrames.hidden);
    const tone = toneOf(frames.shown, mask);
    const plain = toneOf(plainFrames.shown, mask);
    f.lines.push(`the ${id} from a player's distance on ${piece.spot} (${tone.count} px): ${said(tone)}; `
      + `in plain stone white: ${said(plain)}`);
    f.moments.push({ label: `decor-tone-${id}`, notes: [`the ${id} as a player sees it, and in plain stone white`],
      tiles: [tileOf(frames.shown, 'its marble'), tileOf(plainFrames.shown, 'plain stone white')] });
    if (tone.count < PIXELS_LEAST) {
      f.problems.push(`the ${id} showed ${tone.count} px from a player's distance: too few to read`);
      continue;
    }
    if (tone.warm > plain.warm * COOLER || tone.saturated > plain.saturated * COOLER) {
      f.problems.push(`the ${id} reads warm, not stone: warmth ${tone.warm.toFixed(2)} and saturation `
        + `${tone.saturated.toFixed(2)}, against plain stone white's ${plain.warm.toFixed(2)} and `
        + `${plain.saturated.toFixed(2)} (at most ${COOLER} of them)`);
    }
    if (tone.blown > BLOWN_MOST) f.problems.push(`the ${id} glows: ${(tone.blown * 100).toFixed(1)}% of it blown white`);
  }
}

/** Whether the canary's tan marble was seen. */
export function toneCanaries(f: Findings): Record<string, boolean> {
  return { 'the marble tinted tan': f.problems.some((p) => p.includes('reads warm, not stone')) };
}
