// `lab trialstatues`: the two Wardens carved into the stone chamber's far wall (`walls.ts`), as detailed as round 19
// asked (Kenneth: much more detailed: a hood, a face, sleeves, clasped hands, a belt with a clasp, cloak folds, a
// carved plinth with runes and weathering, the two in poses of their own). Each statue's triangles are said, its
// parts as the builder records them (`WARDEN_PARTS`, dev builds) each held present, and the two held to differ in
// pose; each is pictured whole and close from before it by the free camera. Its canary builds a statue again through the game's
// own builder with its belt left out (`wardenStatue`'s `skip`), which the parts' check must catch.
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { intoChamber } from './trialTunnel';
import { G } from '../../../src/state';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import * as walls from '../../../src/world/trials/walls';
import type { Mesh } from '../../../src/engine/api/index.ts';

/** What `lab trialstatues` is asked. */
export interface TrialStatuesOptions { canary: boolean }

/** the parts every Warden must have (round 19's list) */
const NEEDED = ['plinth', 'plinth runes', 'robe', 'cloak', 'belt', 'clasp', 'sleeves', 'hands', 'hood', 'face', 'sword'];
/** the shots of each statue, from before it over the drop (the free camera): how far out from it (a share of its
 *  height), and how high on it the eye stands and looks (shares of its height, from its foot) */
const SHOTS = [
  { name: 'whole', out: 1.05, eye: 0.55, at: 0.5 },
  { name: 'close', out: 0.4, eye: 0.82, at: 0.76 },
] as const;

/** The triangles of a geometry or mesh. */
function trianglesOf(mesh: Mesh): number {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
}

/** The parts the game's builder records, if this tree's walls have them (main's don't: an A/B reads its triangles). */
type Parts = Record<string, number>;
const recorded = (): readonly Parts[] | undefined => (walls as { WARDEN_PARTS?: Parts[] }).WARDEN_PARTS;

/** The parts of `NEEDED` missing from `parts`. */
const missingFrom = (parts: Parts): string[] => NEEDED.filter((name) => !(parts[name] > 0));

/** The statue's box: its foot and top, and its middle across. */
function extentOf(mesh: Mesh): { foot: number; top: number; middle: Vec3 } {
  const points = mesh.geometry.attributes.position;
  let foot = Infinity, top = -Infinity, sx = 0, sz = 0;
  for (let i = 0; i < points.count; i++) {
    foot = Math.min(foot, points.getY(i));
    top = Math.max(top, points.getY(i));
    sx += points.getX(i);
    sz += points.getZ(i);
  }
  return { foot, top, middle: new Vec3(sx / points.count, 0, sz / points.count) };
}

/** The statue pictured from before it, each of `SHOTS`. */
async function pictured(lab: Lab, mesh: Mesh, k: number): Promise<Pictured[]> {
  const { foot, top, middle } = extentOf(mesh), tall = top - foot;
  const out = new Vec3(-middle.x, 0, -middle.z).normalize();
  const shots: Pictured[] = [];
  for (const shot of SHOTS) {
    const eye = new Vec3(middle.x + out.x * tall * shot.out, foot + tall * shot.eye, middle.z + out.z * tall * shot.out);
    const aim = new Vec3(middle.x, foot + tall * shot.at, middle.z);
    const dx = aim.x - eye.x, dy = aim.y - eye.y, dz = aim.z - eye.z;
    placeFreeCam(eye, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
    await lab.step(6);
    shots.push(await lab.screen(`trialstatues-warden-${k}-${shot.name}`, [`warden ${k}, ${shot.name}, from before him`]));
  }
  return shots;
}

/** `lab trialstatues`: the Wardens' detail, their parts and their poses. */
export async function trialStatues(lab: Lab, options: TrialStatuesOptions): Promise<Report> {
  await intoChamber(lab);
  const group = G.arena.rooms.trials?.group;
  if (!group) throw new Error('lab: trialstatues: the chamber was never built');
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const statues = [0, 1].map((k) => group.getObjectByName(`warden ${k}`) as Mesh | undefined);
  const parts = recorded();
  for (const [k, mesh] of statues.entries()) {
    if (!mesh) {
      problems.push(`warden ${k}: not in the chamber`);
      continue;
    }
    lines.push(`warden ${k}: ${trianglesOf(mesh)} triangles`);
    const own = parts?.[k];
    if (own) {
      lines.push(`warden ${k}'s parts: ${Object.entries(own).map(([name, n]) => `${name} ${n}`).join(', ')}`);
      const missing = missingFrom(own);
      if (missing.length) problems.push(`warden ${k}: no ${missing.join(', ')}`);
    }
  }
  const poses = (walls as { WARDEN_POSES?: readonly unknown[] }).WARDEN_POSES;
  if (poses && JSON.stringify(poses[0]) === JSON.stringify(poses[1])) problems.push('the two Wardens stand alike');
  if (options.canary) {
    const build = (walls as { wardenStatue?: (seed: number, k: number, skip?: string) => { parts: Parts } }).wardenStatue;
    if (!build) problems.push('canary: this tree has no wardenStatue to build');
    else {
      const missing = missingFrom(build(7301, 0, 'belt').parts);
      lines.push(`canary: a Warden built without its belt: ${missing.length ? `caught, no ${missing.join(', ')}` : 'missed'}`);
      if (!missing.includes('belt')) problems.push('canary: the belt left out went unseen');
    }
  }
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trialstatues: the free camera never came on (a dev build has it)');
  try {
    for (const [k, mesh] of statues.entries()) if (mesh && !options.canary) moments.push(...await pictured(lab, mesh, k));
  } finally {
    setFreeCam(false);
  }
  await lab.step(2);
  return { text: lines.join('\n'), problems, moments };
}
