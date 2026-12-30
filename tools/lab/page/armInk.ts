// `lab ui`'s `armInk` state: the runes inked on a bare forearm (the mage's, `src/entities/models/mage.ts`) shown whole
// through his eyes. From the owner, of his arms holding the large map: "what happened to forearms ? this is mage": the
// ink was a sheet over the skin that the skin came through, all but a few black scraps of it (his skin and the ink were
// each thinned as a hero is seen from afar, by his feet's distance from his eyes). Holding the map, and with it brought
// closer:
// - the ink's pixels: what hiding it changes in the frame drawn in plain colours;
// - all there could be of them: the same with the skin under it hidden too, which nothing of the arm then covers;
// - how much of those show;
// - how many of their own triangles the skin and the ink are drawn from (all of them);
// - and how far each of the ink's points lies off the skin's own (said: a hair, or none).
// The canary draws him from fewer triangles, as he was.
import { G } from '../../../src/state';
import {
  Vec3, type Attribute, type Geometry, type Material, type Mesh, type SkinnedMesh,
} from '../../../src/engine/api/index.ts';
import { mapFitsHands, setVillageMap } from '../../../src/ui/villageMap';
import { HERO_LADDER } from '../../../src/entities/models/heroLadder';
import { registeredWhole } from '../../../src/entities/models/wholeGeometry';
import { forgetMapZoom, mapView, MAP_ZOOM } from '../../../src/ui/villageMapGestures';
import { zoomedAbout } from '../../../src/ui/villageMapZoom';
import type { Lab, Pictured } from './lab';
import type { Canvas } from './light';
import { keepImage } from './mapFinds';
import type { Found } from './uiKit';
import { plainFrame, plainWithout, settledFrame } from './uiSkinDark';
import { viewBy } from './villageHallCull';

/** the canary's problem, and what it plants */
export const ARM_INK_CANARY = { name: 'of his ink shows', what: 'his arms drawn from fewer triangles' };

/** frames for the map to unfold in his hands, or fold away; and for a frame to come to rest */
const OPEN_FRAMES = 110, SETTLE_FRAMES = 6;
/** the least of the ink that shows (a share of what could: a line's own soft edge reads either way) */
const SHOWN_LEAST = 0.97;
/** how far apart two plain colours are another thing (of 1 a channel), and the least ink that says anything (a share of
 *  the frame's pixels) */
const ANOTHER = 0.04, READ_LEAST = 0.0005;
/** the canary's rung of fewer triangles (up to 4 mm off his skin), and the frames it's given to be made and shown in */
const PLANTED = { rung: 1, frames: 60 };
/** the map brought closer for the last read (times), about the places his arms are beside (shares of the sheet) */
const CLOSER = { zoom: 1.5, about: [{ x: 0, y: 1 }, { x: 1, y: 1 }] };

const lines: string[] = [];
const problems: string[] = [];
const pictures: Pictured[] = [];

/** The hero's meshes shown whose material `is` asked for. */
function meshesOf(is: (material: Material) => boolean): Mesh[] {
  const found: Mesh[] = [];
  G.player.model.root.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && mesh.visible && is(mesh.material as Material)) found.push(mesh);
  });
  return found;
}
const inkMeshes = (): Mesh[] => meshesOf((material) => !!material.userData?.ink);
const skinMeshes = (): Mesh[] => meshesOf((material) => !!material.userData?.armSkin);

/** Which pixels of two frames differ. */
function changed(one: Canvas, other: Canvas): Uint8Array {
  return Uint8Array.from({ length: one.width * one.height }, (_, pixel) => {
    const at = [0, 1, 2].map((channel) => pixel * 4 + channel);
    return at.some((place) => Math.abs(one.pixels[place] - other.pixels[place]) > ANOTHER) ? 1 : 0;
  });
}

/** How far the ink's points lie off the skin's own as posed (mm): the least, the middle one and the most. */
function standsOff(ink: Mesh[], skin: Mesh[]): string {
  const apart: number[] = [], on = new Vec3(), under = new Vec3();
  ink.forEach((mesh, nth) => {
    const count = (mesh.geometry.attributes.position as Attribute).count;
    const beneath = skin[nth];
    if (!beneath || (beneath.geometry.attributes.position as Attribute).count !== count) return;
    for (let at = 0; at < count; at++) {
      (mesh as SkinnedMesh).getVertexPosition(at, on);
      (beneath as SkinnedMesh).getVertexPosition(at, under);
      apart.push(on.distanceTo(under) * 1000);
    }
  });
  if (!apart.length) return 'no point of the skin\'s to each of its own';
  apart.sort((a, b) => a - b);
  const [least, middle, most] = [0, apart.length >> 1, apart.length - 1].map((at) => apart[at].toFixed(3));
  return `${least}, ${middle} and ${most} mm off the skin`;
}

/** How many triangles `meshes` are drawn from, of their own. */
function trianglesOf(meshes: Mesh[]): { drawn: number; own: number } {
  const cornersOf = (geometry: Geometry): Attribute => geometry.index ?? (geometry.attributes.position as Attribute);
  const count = (geometry: Geometry): number => cornersOf(geometry).count / 3;
  const sum = (geometries: Geometry[]): number => geometries.reduce((all, geometry) => all + count(geometry), 0);
  const own = meshes.map((mesh) => registeredWhole(mesh) ?? mesh.geometry);
  return { drawn: sum(meshes.map((mesh) => mesh.geometry)), own: sum(own) };
}

/** How much of the ink shows as he stands, called `name`. */
function readInk(lab: Lab, name: string, keep: boolean): void {
  G.player.model.root.updateMatrixWorld(true);
  const ink = inkMeshes(), skin = skinMeshes();
  const shown = changed(plainFrame(lab), plainWithout(lab, ink));
  const whole = changed(plainWithout(lab, skin), plainWithout(lab, [...skin, ...ink]));
  let could = 0, does = 0;
  whole.forEach((set, pixel) => {
    could += set;
    does += set & shown[pixel];
  });
  const share = does / Math.max(1, could);
  const read = could >= READ_LEAST * whole.length, { drawn, own } = trianglesOf([...ink, ...skin]);
  lines.push(`  ${name}: ${(share * 100).toFixed(1)}% of his ink shows, of ${could} pixels; `
    + `drawn from ${drawn} of their ${own} triangles; ${standsOff(ink, skin)}`);
  if (!read) problems.push(`armInk: ${name}: only ${could} inked pixels in view`);
  else if (share < SHOWN_LEAST) problems.push(`armInk: ${name}: ${(share * 100).toFixed(0)}% of his ink shows`);
  if (!keep) return;
  const { pixels, width, height } = settledFrame(lab);
  // (the frame is read from its foot up)
  const shades = new Uint8ClampedArray(pixels.length), across = width * 4;
  for (let row = 0; row < height; row++) {
    const line = pixels.subarray((height - 1 - row) * across, (height - row) * across);
    shades.set(line.map((light) => light * 255), row * across);
  }
  keepImage({ lines, problems, pictures }, name, new ImageData(shades, width, height));
}

/** Read with the map held and with it closer. */
async function readAll(lab: Lab, keep: boolean): Promise<void> {
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  if (mapFitsHands()) {
    readInk(lab, 'holding the map', keep);
    const start = mapView();
    for (const about of CLOSER.about) {
      MAP_ZOOM.held = zoomedAbout(start, CLOSER.zoom, about);
      await lab.step(SETTLE_FRAMES);
      readInk(lab, `the map ${CLOSER.zoom} times closer, his ${about.x ? 'right' : 'left'} arm`, keep);
    }
    MAP_ZOOM.held = null;
  } else lines.push('  the sheet too narrow on this screen for his two hands');
  setVillageMap(false);
  await lab.step(OPEN_FRAMES);
  forgetMapZoom();
}

/** His ink read, seen through his eyes. */
export async function openArmInk(lab: Lab): Promise<void> {
  lines.length = problems.length = pictures.length = 0;
  if (!inkMeshes().length) {
    lines.push('  no ink on this hero');
    return;
  }
  await lab.reduceMotion(false);
  await viewBy(lab, 'first');
  await lab.step(SETTLE_FRAMES);
  await readAll(lab, true);
}

/** What was found; with the canary, read again with the ink under the skin. */
export async function armInkFound(canary: boolean, lab: Lab): Promise<Found> {
  if (canary && inkMeshes().length) {
    const was = HERO_LADDER.force;
    HERO_LADDER.force = PLANTED.rung;
    await lab.step(PLANTED.frames);
    await readAll(lab, false);
    HERO_LADDER.force = was;
  }
  return { lines, problems };
}

/** The pictures of his arms, the map in his hands. */
export const armInkPictures = async (): Promise<Pictured[]> => pictures;

/** The map put away, seen from above again, motion reduced again. */
export async function closeArmInk(lab: Lab): Promise<void> {
  setVillageMap(false);
  await viewBy(lab, 'top');
  await lab.reduceMotion(true);
}
