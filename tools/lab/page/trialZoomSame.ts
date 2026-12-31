// `lab trialzoom --same`: from above, the wheel brings the camera nearer and changes nothing else. At each of the
// tunnel's stands, turned four ways, the room is read at the top view's farthest zoom and at its closest: what it has
// cut away (`Room.cutNow`) and which of its parts are drawn must be the same (from play: "this is top down, and this
// is top down, but zoomed, why are they different?": zoomed in, the eye stood under the rock's cut height, the arch
// whole and the chamber undarkened). The tunnel's caps are left out of it: they're shown only to a camera over them.
// And every blended stand-in for a solid thing drawn there (a ghost, a fade's copy) must be drawn the nearest of its
// layers alone (`inLayers`, the engine's `ONE_LAYER`: blended whole, the arch's ghost from above along the tunnel was
// a stack of glass panes, "also wth is this?"). Where the rock is cut by the houses' rule (`ROCK_COVER`), there's
// no ghost of it from above: each of its parts drawn must be drawn by the
// engine as the rule draws a cover (`RULES_GHOST`),
// whose ghost is the nearest layer alone by the rule's own way. Its canaries: the room cut from the camera's own eye
// (`ROOM_CUT`), the engine's layers off (`TUNE.oneLayer`, where a ghost was read) and the houses' rule off
// (`TUNE.houseRule`, where a cover was), each of which must be caught.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { G } from '../../../src/state';
import { faceCamera, setView, setZoom, settleCamera, zoomHeldTo } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import * as rooms from '../../../src/game/rooms';
import { RUST } from '../../../src/engine/index';
import { SEE_FLAGS } from '../../../src/engine/seeKinds';
import { TUNE } from '../../../src/engine/globals';
import type { Material, Mesh, Node } from '../../../src/engine/api/index.ts';
import { builtRoom } from './roomFrame';
import { stand } from './houses';
import { toVillage } from './village';
import { stands, type Stand } from './trialTunnelRules';

/** the room cut from the camera's own eye, where the commit can say (an A/B's main can't: it always is) */
const ROOM_CUT = (rooms as { ROOM_CUT?: { fromCamera: boolean } }).ROOM_CUT ?? { fromCamera: true };
/** whether a material is marked as lying in layers (`inLayers` in src/core/inLayers.ts, read here as main has none) */
const liesInLayers = (material: Material): boolean => material.userData.inLayers === true;

/** frames the camera is given to come to a zoom and the room's cut to settle on it */
const SETTLE = 90;
/** the turns of the camera about him at each stand (radians, on the way he faces) */
const TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;
/** the parts of the room shown to a camera over them alone, so drawn at one zoom and not at another */
const OVER_ONLY = new Set(['tunnel caps']);

/** What the room shows from one eye: what it has cut away, and the names of its parts drawn. */
interface Shown { cut: string[]; drawn: string[] }

/** What one camera read: where, the parts that differed between the zooms, and the ghosts drawn in every layer. */
interface Read {
  where: string;
  differs: string[];
  unlayered: string[];
  layered: number;
  /** the rock's parts drawn as covers, and those of a cover's kind drawn otherwise */
  covers: number;
  uncovered: string[];
}

/** the engine's flags of a part the houses' rule opens: drawn with what's opaque (`cover`), or as the rule's smooth
 *  ghost, the nearest of its layers alone (`oneLayer`, `rust.houseSmooth`) */
const RULES_GHOST = SEE_FLAGS.cover | SEE_FLAGS.oneLayer;

/** Every part of the room of a cover's kind drawn now, by its mesh's name, and whether the engine draws it as one. */
function coversDrawn(room: Node): { name: string; cover: boolean }[] {
  const found: { name: string; cover: boolean }[] = [];
  const bridge = RUST.bridge;
  const walk = (node: Node): void => {
    if (!node.visible) return;
    const mesh = node as Mesh;
    const material = mesh.material as (Material & { seeThrough?: { cover?: boolean } }) | undefined;
    if (mesh.isMesh && material && !Array.isArray(material) && material.seeThrough?.cover) {
      const flags = bridge ? bridge.seenFlags(material) : 0;
      found.push({ name: mesh.name || mesh.parent?.name || '?', cover: (flags & RULES_GHOST) !== 0 });
    }
    for (const child of node.children) walk(child);
  };
  walk(room);
  return found;
}

/** The names of the room's parts drawn now (its top level's, the camera's lids left out). */
function drawnParts(room: Node): string[] {
  return room.children.filter((part) => part.visible && !OVER_ONLY.has(part.name)).map((part) => part.name).sort();
}

/** What the trials' room shows from the camera as it stands now. */
function shownNow(): Shown {
  const room = builtRoom('trials');
  return { cut: [...room.cutNow()].sort(), drawn: drawnParts(room.group) };
}

/** What two reads of the room differ in, each a line: a part cut or drawn in one and not the other. */
function differences(far: Shown, near: Shown): string[] {
  const apart = (kind: string, a: string[], b: string[]): string[] => [
    ...a.filter((name) => !b.includes(name)).map((name) => `${kind} only far: ${name}`),
    ...b.filter((name) => !a.includes(name)).map((name) => `${kind} only near: ${name}`),
  ];
  return [...apart('cut', far.cut, near.cut), ...apart('drawn', far.drawn, near.drawn)];
}

/** Whether `material` is a blended stand-in for a solid thing: a ghost, or a fade's copy of a part not blended. A
 *  cover of the rule is read as a cover (`coversDrawn`), not here: a slice's fading twin under the rule is blended
 *  whole, as drawn in layers the engine speckled it (`twinCover` in src/world/trials/islandLive.ts). */
function standsIn(mesh: Mesh, material: Material): boolean {
  if (!material.transparent || material.opacity <= 0) return false;
  if ((material as Material & { seeThrough?: { cover?: boolean } }).seeThrough?.cover) return false;
  return /ghost/.test(mesh.name) || material.userData.fadeBase === 1;
}

/** Every stand-in drawn in the room now, by its mesh's name, and whether the engine draws it a layer at a time. */
function standInsDrawn(room: Node): { name: string; layered: boolean }[] {
  const found: { name: string; layered: boolean }[] = [];
  const bridge = RUST.bridge;
  const walk = (node: Node): void => {
    if (!node.visible) return;
    const mesh = node as Mesh;
    const material = mesh.material as Material | undefined;
    if (mesh.isMesh && material && !Array.isArray(material) && standsIn(mesh, material)) {
      const flags = bridge ? bridge.seenFlags(material) : 0;
      found.push({ name: mesh.name, layered: (flags & SEE_FLAGS.oneLayer) !== 0 && liesInLayers(material) });
    }
    for (const child of node.children) walk(child);
  };
  walk(room);
  return found;
}

/** The camera from above at `zoom`, turned `turn` about him, settled. */
async function viewAt(lab: Lab, zoom: number, yaw: number): Promise<void> {
  setZoom(zoom);
  faceCamera(yaw);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
}

/** One stand read at every turn: the room at its farthest zoom against its closest. */
async function standRead(lab: Lab, at: Stand, out: Read[]): Promise<void> {
  await stand(lab, at.at, at.facing);
  const held = zoomHeldTo();
  const farthest = held?.most ?? CAMERA.maxZoom;
  const closest = held?.least ?? CAMERA.minZoom;
  for (const turn of TURNS) {
    const yaw = at.facing + turn;
    await viewAt(lab, farthest, yaw);
    const far = shownNow();
    const ghosts = standInsDrawn(builtRoom('trials').group);
    const covers = coversDrawn(builtRoom('trials').group);
    await viewAt(lab, closest, yaw);
    const near = shownNow();
    const unlayered = ghosts.filter((ghost) => !ghost.layered).map((ghost) => ghost.name);
    const where = `${at.name}, turned ${Math.round((turn * 180) / Math.PI)}`;
    const uncovered = [...new Set(covers.filter((part) => !part.cover).map((part) => part.name))];
    const layered = ghosts.length - unlayered.length;
    out.push({ where, differs: differences(far, near), unlayered, layered, covers: covers.length, uncovered });
  }
}

/** Every stand along the tunnel read, from above. */
async function allRead(lab: Lab): Promise<Read[]> {
  const reads: Read[] = [];
  for (const at of stands()) await standRead(lab, at, reads);
  return reads;
}

/** A read's problems: what changed with the zoom, the stand-ins drawn in every layer. */
function problemsOf(read: Read): string[] {
  const problems = read.differs.map((line) => `${read.where}: the zoom changed what's shown (${line})`);
  if (read.unlayered.length) {
    problems.push(`${read.where}: ${read.unlayered.length} ghosts drawn in every layer (${read.unlayered.join(', ')})`);
  }
  if (read.uncovered.length) {
    problems.push(`${read.where}: rock of a cover's kind drawn as no cover (${read.uncovered.join(', ')})`);
  }
  return problems;
}

/** The reads summed in lines. */
function linesOf(reads: Read[]): string[] {
  const differing = reads.filter((read) => read.differs.length).length;
  const ghosts = reads.reduce((sum, read) => sum + read.layered + read.unlayered.length, 0);
  const unlayered = reads.reduce((sum, read) => sum + read.unlayered.length, 0);
  return [
    `from above at the farthest zoom and the closest: ${reads.length} views read, ${differing} differ`,
    `ghosts and fade copies drawn: ${ghosts} over the views, ${unlayered} in every layer`,
    `the rock's parts drawn as covers: ${reads.reduce((sum, read) => sum + read.covers, 0)} over the views`,
  ];
}

/** The reads again under a canary's plant: caught where they find a problem. */
async function caughtUnder(lab: Lab, plant: () => () => void): Promise<boolean> {
  const putBack = plant();
  try {
    return (await allRead(lab)).some((read) => problemsOf(read).length > 0);
  } finally {
    putBack();
  }
}

/** The room cut from the camera's own eye, as it was. */
function cutFromCamera(): () => void {
  ROOM_CUT.fromCamera = true;
  return () => { ROOM_CUT.fromCamera = false; };
}

/** Every layer of what blends drawn, as it was. */
function layersOff(): () => void {
  const was = TUNE.oneLayer;
  TUNE.oneLayer = 0;
  return () => { TUNE.oneLayer = was; };
}

/** The houses' rule off, as a harness's frame of nothing it opens. */
function ruleOff(): () => void {
  const was = TUNE.houseRule;
  TUNE.houseRule = 0;
  return () => { TUNE.houseRule = was; };
}

/** `lab trialzoom --same`: the tunnel from above at both ends of the zoom, and its ghosts' layers. */
export async function zoomSame(lab: Lab, canary: boolean): Promise<Report> {
  await toVillage(lab);
  await intoChamber(lab);
  setView('top');
  const reads = await allRead(lab);
  const lines = linesOf(reads);
  const problems = reads.flatMap(problemsOf);
  const ghostsRead = reads.some((read) => read.layered > 0);
  const coversRead = reads.some((read) => read.covers > 0);
  if (!ghostsRead && !coversRead) problems.push('no ghost nor cover drawn from above: nothing was read');
  const moments: Pictured[] = [];
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const plants: [string, () => () => void][] = [['the cut from the camera\'s eye', cutFromCamera]];
  if (ghostsRead) plants.push(['layers off', layersOff]);
  if (coversRead) plants.push(['the houses\' rule off', ruleOff]);
  for (const [name, plant] of plants) {
    const caught = await caughtUnder(lab, plant);
    lines.push(`canary: ${name} ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push(`canary missed: ${name} read as the same`);
  }
  return { text: lines.join('\n'), problems, moments };
}
