// `lab ui`'s `villageMapHeld` state (`uiVillageMapHeld.ts`): a bare forearm in the same skin as the hand it grows
// into. The mage's forearm was the plain skin, smooth and even, and his hand's copy of it had the skin's wrinkles and
// pores (`wrinkled` in `hands.ts`): through his eyes holding the map, the hand read as a glove pulled over the arm at
// his inked wrist band (from the owner: "why does his forearm look like he's wearing something, those are tattoos
// right ?", "yes, it should be same skin ofc"). It wears the hand's skin now (`armSkin`, marked `userData.armSkin`).
// Read off the open map's frame, where the hand and the forearm meet:
// - the hand's pixels and the forearm's, each what hiding it changes in the frame drawn in plain colours;
// - of those, each within `BAND` pixels of the other's, `INSIDE` in from its own rim and plain enough to be skin, not
//   the runes' ink (`SKIN_LEAST`);
// - the tone: its plain colour's median, the forearm's against the hand's, channel by channel (judged; by the mean, the
//   dark crease at the thumb's root read as another skin, 0.08 apart where the skins beside it are 0.03);
// - the grain: how far each pixel's light steps from its neighbours', over its light (the pores and wrinkles), the
//   forearm's against the hand's (said).
import { G } from '../../../src/state';
import type { Hand } from '../../../src/entities/models/hands';
import type { Material, Mesh, Node, Texture } from '../../../src/engine/api/index.ts';
import type { Lab } from './lab';
import type { Canvas } from './light';
import { allWithin, handPixels, plainFrame, plainWithout, settledFrame, shownMeshes } from './uiSkinDark';
import type { Side } from './uiVillageMapTurns';

/** how near the other's pixels a hand's or a forearm's must lie to be read, pixels */
const BAND = 40;
/** how far in from its own rim a pixel must lie to be read, pixels */
const INSIDE = 2;
/** how bright a pixel's brightest channel must be in plain colours to be skin (of white): the runes' ink is dark */
const SKIN_LEAST = 0.2;
/** the most two plain channels' medians may differ by (a share): in the hands' skin the mage's forearms read 0.06
 *  and 0.07 apart from their hands; the plain skin they had (the canary) reads past it (0.14 and 0.12 by the mean).
 *  The grain is said and not judged: in the same skin the forearm's read 0.52 to 0.75 of its hand's from run to run
 *  (the hand's has its nails' edges and its knuckles' creases too), the plain skin's 0.40 and 0.45, too near to
 *  tell apart. */
const TONE_APART = 0.08;
/** the fewest pixels each side must have to be read */
const PIXELS_LEAST = 200;

/** its canary: the forearm's skin back to the plain one, its maps taken off */
export const ARM_SKIN_CANARY = {
  name: 'its forearm in another skin',
  what: 'the forearm\'s skin maps taken off, the plain skin it had',
};

/** one side's read: the pixels read of each, their grain and their plain colour's mean */
interface ArmRead {
  side: Side;
  hand: SkinPatch;
  arm: SkinPatch;
}

/** a patch of skin's read: its pixels, its grain (its light's step to its neighbours over its light) and its plain
 *  colour's mean (of white) */
interface SkinPatch {
  pixels: number;
  grain: number;
  tone: [number, number, number];
}

/** the maps a canary takes off a forearm's skin */
interface SkinMaps {
  map: Texture | null;
  normalMap: Texture | null;
  roughnessMap: Texture | null;
}
type Mapped = Material & SkinMaps;

/** The meshes of the hero's bare forearms in the hands' skin, shown. */
function forearmMeshes(root: Node): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    if ((mesh.material as Material).userData?.armSkin) meshes.push(mesh);
  });
  return meshes;
}

/** `meshes`' skin maps taken off, and how to put them back. */
function plainSkinned(meshes: Mesh[]): () => void {
  const materials = meshes.map((mesh) => mesh.material as Mapped);
  const kept = materials.map(({ map, normalMap, roughnessMap }) => ({ map, normalMap, roughnessMap }));
  const lay = (material: Mapped, maps: SkinMaps): void => {
    Object.assign(material, maps);
    material.needsUpdate = true;
  };
  materials.forEach((material) => lay(material, { map: null, normalMap: null, roughnessMap: null }));
  return () => materials.forEach((material, index) => lay(material, kept[index]));
}

/** `mask` grown by `reach` pixels each way, a box round each set pixel. */
function grownMask(mask: Uint8Array, reach: number, canvas: Canvas): Uint8Array {
  const { width, height } = canvas;
  const across = grownAlong(mask, reach, height, width, (line, step) => line * width + step);
  return grownAlong(across, reach, width, height, (line, step) => step * width + line);
}

/** `mask` grown by `reach` pixels both ways along each of its `lines` lines of `steps` pixels, `index` a pixel's
 *  place in it by its line and its step along it. */
function grownAlong(mask: Uint8Array, reach: number, lines: number, steps: number,
  index: (line: number, step: number) => number): Uint8Array {
  const grown = new Uint8Array(mask.length);
  for (let line = 0; line < lines; line++) {
    let last = -Infinity;
    for (let step = 0; step < steps; step++) {
      if (mask[index(line, step)]) last = step;
      if (step - last <= reach) grown[index(line, step)] = 1;
    }
    let next = Infinity;
    for (let step = steps - 1; step >= 0; step--) {
      if (mask[index(line, step)]) next = step;
      if (next - step <= reach) grown[index(line, step)] = 1;
    }
  }
  return grown;
}

/** a pixel's channels summed in `canvas` */
function summed(canvas: Canvas, pixel: number): number {
  const at = pixel * 4;
  return canvas.pixels[at] + canvas.pixels[at + 1] + canvas.pixels[at + 2];
}

/** Whether a pixel is read: in `own`, `INSIDE` in from its rim, within the band of `other`, and skin. */
function readHere(own: Uint8Array, near: Uint8Array, plain: Canvas, pixel: number): boolean {
  if (!own[pixel] || !near[pixel]) return false;
  const at = pixel * 4;
  const bright = Math.max(plain.pixels[at], plain.pixels[at + 1], plain.pixels[at + 2]);
  if (bright < SKIN_LEAST) return false;
  return allWithin(own, pixel % plain.width, Math.floor(pixel / plain.width), INSIDE, plain);
}

/** The middle one of `values` by size (none: 0). */
function middleOf(values: number[]): number {
  values.sort((a, b) => a - b);
  return values[values.length >> 1] ?? 0;
}

/** The patch of `own`'s pixels within the band of `other`'s: its grain and its plain colour's median. */
function patchOf(shown: Canvas, plain: Canvas, own: Uint8Array, other: Uint8Array): SkinPatch {
  const near = grownMask(other, BAND, plain);
  const read = (pixel: number): boolean => readHere(own, near, plain, pixel);
  const tones: [number[], number[], number[]] = [[], [], []];
  let pixels = 0;
  let steps = 0;
  let light = 0;
  for (let pixel = 0; pixel < own.length; pixel++) {
    if (!read(pixel)) continue;
    pixels++;
    for (let channel = 0; channel < 3; channel++) tones[channel].push(plain.pixels[pixel * 4 + channel]);
    const here = summed(shown, pixel);
    light += here;
    for (const next of [pixel + 1, pixel + shown.width]) {
      if (read(next)) steps += Math.abs(summed(shown, next) - here);
    }
  }
  const tone: SkinPatch['tone'] = [middleOf(tones[0]), middleOf(tones[1]), middleOf(tones[2])];
  return { pixels, grain: light ? steps / light : 0, tone };
}

/** Each hand's skin against its forearm's where they meet, as the frame shows them now; with `plant`, the forearms'
 *  maps taken off for every frame (the canary). None where the hero has no bare forearm in the hands' skin. */
export function armSkinReads(lab: Lab, hands: Record<Side, Hand>, plant = false): ArmRead[] | null {
  const arms = forearmMeshes(G.player.model.root);
  if (!arms.length) return null;
  const putBack = plant ? plainSkinned(arms) : () => undefined;
  try {
    const shown = settledFrame(lab);
    const plain = plainFrame(lab);
    const arm = handPixels(plain, plainWithout(lab, arms));
    return (Object.keys(hands) as Side[]).map((side) => {
      const hand = handPixels(plain, plainWithout(lab, shownMeshes(hands[side])));
      return { side, hand: patchOf(shown, plain, hand, arm), arm: patchOf(shown, plain, arm, hand) };
    });
  } finally {
    putBack();
    settledFrame(lab);
  }
}

/** how far apart two plain colours' medians are, the most of their channels', a share of the brighter */
function toneApart(a: SkinPatch, b: SkinPatch): number {
  const apart = a.tone.map((channel, index) => Math.abs(channel - b.tone[index]) / Math.max(channel, b.tone[index]));
  return Math.max(...apart);
}

const fixed = (value: number): string => value.toFixed(2);

/** A line a side: the forearm's grain and tone against its hand's. */
export function armSkinLines(reads: ArmRead[] | null): string[] {
  if (!reads) return ['  no bare forearm in the hands\' skin'];
  return reads.map(({ side, hand, arm }) => `  his ${side} forearm's skin by its hand: its grain `
    + `${fixed(arm.grain / (hand.grain || 1))} of the hand's, its `
    + `plain colour ${fixed(toneApart(arm, hand))} apart (${fixed(TONE_APART)} at the most), read over `
    + `${arm.pixels} and ${hand.pixels} pixels`);
}

/** What's wrong with the forearms' skin against their hands'. */
export function armSkinProblems(reads: ArmRead[] | null): string[] {
  if (!reads) return [];
  return reads.flatMap(({ side, hand, arm }) => {
    if (arm.pixels < PIXELS_LEAST || hand.pixels < PIXELS_LEAST) {
      return [`his ${side} forearm and hand were read over ${arm.pixels} and ${hand.pixels} pixels where they `
        + `meet (${PIXELS_LEAST} each at the least): nothing to judge`];
    }
    if (toneApart(arm, hand) <= TONE_APART) return [];
    return [`${ARM_SKIN_CANARY.name}: his ${side} forearm's plain colour is ${fixed(toneApart(arm, hand))} `
      + `apart from its hand's (${fixed(TONE_APART)} at the most)`];
  });
}
