// `lab trialstatues`: the two Wardens carved into the stone chamber's far wall (`walls.ts`), as detailed as round 19
// asked (Kenneth: much more detailed: a hood, a face, sleeves, clasped hands, a belt with a clasp, cloak folds, a
// carved plinth with runes and weathering, the two in poses of their own). Each statue's triangles are said, its
// parts as the builder records them (`WARDEN_PARTS`, dev builds) each held present, and the two held to differ in
// pose; each is pictured whole and close from before it by the free camera.
// Its canary builds a statue again through the game's
// own builder with its belt left out (`wardenStatue`'s `skip`), which the parts' check must catch.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Vec3 } from './sceneApi.ts';
import { stand } from './houses';
import { G } from '../../../src/state';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import * as walls from '../../../src/world/trials/walls';
import type { Mesh } from '../../../src/engine/api/index.ts';

/** What `lab trialstatues` is asked. */
export interface TrialStatuesOptions { canary: boolean }

/** where he stands as the statues are pictured (x, z: on the island, out of the tunnel) */
const ON_ISLAND = [0, 6] as const;
/** the parts every Warden must have (round 19's list) */
const NEEDED = [
  'plinth',
  'plinth runes',
  'robe',
  'cloak',
  'belt',
  'clasp',
  'sleeves',
  'hands',
  'hood',
  'face',
  'sword',
];
/** the shots of each statue, from before it over the drop (the free camera): how far out from it (a share of its
 *  height), and how high on it the eye stands and looks (shares of its height, from its foot) */
const SHOTS = [
  { name: 'whole', out: 1.14, eye: 0.55, at: 0.52, angle: 0 },
  { name: 'face', out: 0.29, eye: 0.87, at: 0.89, angle: 0 },
  { name: 'close', out: 0.51, eye: 0.82, at: 0.79, angle: 0 },
  { name: 'below', out: 0.54, eye: 0.53, at: 0.77, angle: 0.48 },
] as const;

/** The triangles of a geometry or mesh. */
function trianglesOf(mesh: Mesh): number {
  const geometry = mesh.geometry;
  return (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
}

/** CPU geometry kept by the scene, counting each index and attribute buffer. */
function bufferBytes(mesh: Mesh): number {
  const { index, attributes } = mesh.geometry;
  let bytes = index?.array.byteLength ?? 0;
  for (const attribute of Object.values(attributes)) bytes += attribute.array.byteLength;
  return bytes;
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
    const angle = k === 0 ? shot.angle : -shot.angle;
    const direction = out.clone().applyAxisAngle(new Vec3(0, 1, 0), angle);
    const eye = middle.clone().addScaledVector(direction, tall * shot.out);
    eye.y = foot + tall * shot.eye;
    const aim = new Vec3(middle.x, foot + tall * shot.at, middle.z);
    const dx = aim.x - eye.x, dy = aim.y - eye.y, dz = aim.z - eye.z;
    placeFreeCam(eye, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
    await lab.step(6);
    const width = Math.min(innerWidth, Math.round(innerHeight * (shot.name === 'whole' ? 0.65 : 1.1)));
    const frame = { x: (innerWidth - width) / 2, y: 0, width, height: innerHeight };
    shots.push(await lab.screen(`trialstatues-warden-${k}-${shot.name}`, [`warden ${k}, ${shot.name}`], frame));
  }
  return shots;
}

/** `lab trialstatues`: the Wardens' detail, their parts and their poses. */
export async function trialStatues(lab: Lab, options: TrialStatuesOptions): Promise<Report> {
  await intoChamber(lab);
  // (stood out on the island: left in the tunnel, the room darkened all but the tunnel as the pictures went on, and the
  // last was black)
  await stand(lab, ON_ISLAND, Math.PI);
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
    const eyes = group.getObjectByName(`warden ${k} eyes`) as Mesh | undefined;
    if (!eyes) problems.push(`warden ${k}: missing eyes`);
    const meshes = eyes ? [mesh, eyes] : [mesh];
    const total = meshes.reduce((count, part) => count + trianglesOf(part), 0);
    const bytes = meshes.reduce((count, part) => count + bufferBytes(part), 0);
    lines.push(`warden ${k}: ${trianglesOf(mesh)} body triangles, ${total} with eyes, ${bytes} geometry bytes`);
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
    const build = (walls as { wardenStatue?: (seed: number, k: number, skip?: string) => { parts: Parts } })
      .wardenStatue;
    if (!build) problems.push('canary: this tree has no wardenStatue to build');
    else {
      const missing = missingFrom(build(7301, 0, 'belt').parts);
      lines.push(
        `canary: a Warden built without its belt: ${missing.length ? `caught, no ${missing.join(', ')}` : 'missed'}`
      );
      if (!missing.includes('belt')) problems.push('canary: the belt left out went unseen');
    }
  }
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trialstatues: the free camera never came on (a dev build has it)');
  try {
    for (const [k, mesh] of statues.entries())
      if (mesh && !options.canary) moments.push(...(await pictured(lab, mesh, k)));
    // (the last picture is read as a frame after it is drawn: let go at once, it was the view behind him, black)
    await lab.step(2);
  } finally {
    setFreeCam(false);
  }
  await lab.step(2);
  return { text: lines.join('\n'), problems, moments };
}
