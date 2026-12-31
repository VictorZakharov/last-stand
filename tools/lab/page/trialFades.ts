// `lab trialzoom --cover`'s fades: the Trials' room cut away from above as the eye rises, eased over a moment, never
// in a frame (from play: "when I move forward, the area opens like fades in over time... but the arch shows/hides
// instantly... can we make all geometry show/thin like a fade?"). From over his shoulder by the stone to above, frame
// by frame: what the cut takes away (the ceiling, the slices before him) fades through its twin, and the arch to its
// ghost, each seen part way at some frame and settled within a second. Its canary cuts everything at once
// (`holdCutFades`), as the room did.
import type { Lab, Pictured } from './lab';
import type { Material, Mesh } from '../../../src/engine/api/index.ts';
import { builtRoom } from './roomFrame';
import { coverRuleNow } from '../../../src/core/seeThrough';
import { viewMode, viewSettled } from '../../../src/core/renderer';

/** the room's fades' hold, where the tree has it (an A/B's other side may not: a named import would stop its page) */
const FADE_MODULES = import.meta.glob<{ holdCutFades?: (held: boolean) => void }>(
  ['../../../src/core/cutFade.ts', '../../../src/world/trials/cutFade.ts'], { eager: true },
);

/**
 * The Trials' room cut at once (`held`), as a check of what the cut shows reads it settled from each stand it's
 * set at (a few frames after the camera's cut, a part half faded read as standing), or eased as the game eases it.
 */
export function holdCutFades(held: boolean): void {
  for (const module of Object.values(FADE_MODULES)) module.holdCutFades?.(held);
}

/** Runs `work` with the room cut at once, and lets the fades go again after, whatever it throws. */
export async function cutAtOnce<T>(work: () => Promise<T>): Promise<T> {
  holdCutFades(true);
  try {
    return await work();
  } finally {
    holdCutFades(false);
  }
}

/** the frames read after the view changes, and the share a part must stand between, eased, at some frame */
const FRAMES = 60;
const PART_WAY = { least: 0.05, most: 0.95 } as const;
/** the arch's ghost by its name (`portal.ts`) */
const ARCH = 'tunnel portal ghost';

/** A cut part's twin or the arch's ghost, as it stands in a frame: shown, and at what share of its own opacity. */
interface Easing { name: string; shown: boolean; share: number }

/** The share of its full opacity a blended copy stands at (`fadeBase`, `cutFade.ts`; the arch's ghost is at 1). */
function shareOf(material: Material): number {
  const base = (material.userData.fadeBase as number | undefined) ?? 1;
  return material.opacity / base;
}

/** The room's fading parts now: every twin (named `... fade`) and the arch's ghost. */
function easings(): Easing[] {
  const found: Easing[] = [];
  builtRoom('trials').group.traverse((node) => {
    const mesh = node as Mesh;
    const named = mesh.name.endsWith(' fade') || mesh.name === ARCH;
    if (!mesh.isMesh || !named) return;
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material;
    found.push({ name: mesh.name, shown: mesh.visible && !!mesh.parent?.visible, share: shareOf(material) });
  });
  return found;
}

/** Whether `easing` stands part way, shown between none and whole. */
const partWay = (easing: Easing): boolean =>
  easing.shown && easing.share > PART_WAY.least && easing.share < PART_WAY.most;

/** the presses of V that may be needed to come round to the view from above */
const VIEW_PRESSES = 3;
/** the frames a view passed on the way is given to settle */
const SETTLE_MOST = 120;

/** Presses V till the view is the one from above, a frame each, the glide left as the player has it
 *  (`lab.useView` cuts it to a frame: the houses' rule comes in with the glide, and read so it came at once). */
async function glideAbove(lab: Lab): Promise<void> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== 'top'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    // (a press while the view glides is let go: each view but the last is let settle)
    for (let frame = 0; frame < SETTLE_MOST && viewMode() !== 'top' && !viewSettled(); frame++) await lab.step(1);
  }
  if (viewMode() !== 'top') throw new Error('trialzoom: V never came round to the view from above');
}

/** What the frames after the view changed showed: the first frame a part stood part way, and the last. */
interface Eased { parts: Set<string>; first: number | null; last: number | null; arch: number[]; rule: number[] }

/** Frame by frame, from where the view stands now, what eases. */
async function framesRead(lab: Lab): Promise<Eased> {
  const eased: Eased = { parts: new Set(), first: null, last: null, arch: [], rule: [] };
  for (let frame = 0; frame < FRAMES; frame++) {
    await lab.step(1);
    const now = easings();
    const between = now.filter((easing) => easing.name !== ARCH && partWay(easing));
    for (const easing of between) eased.parts.add(easing.name.replace(' fade', ''));
    const arch = now.find((easing) => easing.name === ARCH);
    if (arch?.shown) eased.arch.push(arch.share);
    eased.rule.push(coverRuleNow());
    if (between.length === 0) continue;
    eased.first ??= frame;
    eased.last = frame;
  }
  return eased;
}

/** The arch's ghost's shares in turn, said as how many differ and the last. */
function archSaid(shares: number[]): string {
  const kinds = new Set(shares.map((share) => share.toFixed(2)));
  const last = shares.at(-1);
  return `the arch's ghost at ${kinds.size} shares, ` +
    `${last === undefined ? 'never shown' : `settling at ${last.toFixed(2)}`}`;
}

/** What the fades read, and the problems in them. */
export interface FadesRead { lines: string[]; problems: string[] }

/**
 * From over his shoulder where he stands to above, the cut's fades read frame by frame (the hero stood in the chamber
 * already, the view over his shoulder settled).
 */
export async function fadesRead(lab: Lab, what: string): Promise<FadesRead> {
  const problems: string[] = [];
  await glideAbove(lab);
  const eased = await framesRead(lab);
  const parts = [...eased.parts].sort();
  const lines = [
    `${what}, over his shoulder to above: ${parts.length} parts seen part way (${parts.join(', ') || 'none'}), `
      + `frames ${eased.first ?? '-'} to ${eased.last ?? '-'}; ${archSaid(eased.arch)}; `
      + `the houses' rule at ${new Set(eased.rule.map((share) => share.toFixed(2))).size} shares`,
  ];
  if (parts.length === 0) problems.push(`${what}: the cut's parts went in a frame, none faded`);
  if (eased.last !== null && eased.last >= FRAMES - 1) problems.push(`${what}: a part still fading a second on`);
  // (where the houses' rule cuts the rock from above the arch has no ghost of its own: it's a cover, opened as
  // the rule comes on, which must ease as the arch's ghost did)
  const archEases = new Set(eased.arch.map((share) => share.toFixed(2))).size >= 3;
  const ruleEases = new Set(eased.rule.map((share) => share.toFixed(2))).size >= 3;
  if (eased.arch.length > 0 ? !archEases : !ruleEases) {
    problems.push(`${what}: the arch went to its ghost in a frame`);
  }
  return { lines, problems };
}

/** the frames between a film's pictures (the game at 60 a second, the film at 20: at 30, 150 pictures of a
 *  screen were past what one result's text may hold) */
const FILM_EVERY = 3;

/**
 * `count` frames filmed with the fades let go, a picture every `FILM_EVERY`, named `fade-<n>` on from `from`
 * (`lab trialzoom --film`).
 */
export async function fadesFilmed(lab: Lab, from: number, count: number): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  holdCutFades(false);
  try {
    for (let frame = 0; frame < count; frame += FILM_EVERY) {
      pictures.push(await lab.screenNow(`fade-${String(from + pictures.length).padStart(3, '0')}`));
      await lab.step(FILM_EVERY);
    }
  } finally {
    holdCutFades(true);
  }
  return pictures;
}
