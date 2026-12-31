// lab odogems: the cut gems in Odo's bowl on his counter (world/houses/merchant.ts) as the player sees them walking up
// to it, each drawn at its own size and nothing of it away from where it lies (from play, Kenneth's: "broken model of
// sorts, not sure what this purple blob is", the bowl's purple gem a lilac blob the bowl's size over it and purple
// streaks along the counter's gloss round it). Each gem is read by the frame drawn with it and without it, at one
// moment: the pixels it changes against the size its sphere has on the screen, and those changed away from it. Read
// as the shop opens, while Odo holds the gem he weighs, and once he's put it back.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { outsideOf } from '../../../src/data/houses';
import { enterRoom } from '../../../src/game/rooms';
import { groundHeight } from '../../../src/world/ground';
import { CAMERA } from '../../../src/data/balance';
import {
  faceCamera,
  holdAdaptation,
  lookBy,
  setView,
  setZoom,
  viewMode,
  type ViewMode,
} from '../../../src/core/renderer';
import type { Odo } from '../../../src/entities/models/merchant';
import { drawFrame, type Canvas } from './light';
import { drawnWhole } from './gpuTurns';
import { canvasOf, readOpaque, type Area } from './pixels';
import { toVillage } from './village';
import { forgetPortrait, hurryPortrait, portrait, stepPortraits } from '../../../src/ui/guide/portraits';

/** `--canary`: the bowl's purple gem left undrawn as his trade's picture once left it (`plantOldGem`). */
export interface OdoGemsOptions {
  canary: boolean;
}

/** a channel's change (of white) that counts a pixel as changed by a gem */
const CHANGED = 0.03;
/** the least and most of its disc on the screen a gem may change (a disc round its sphere: its cut's outline fills
 *  some 0.6 of it, a neighbour or the bowl's rim may hide some, its glint on the counter adds a little) */
const LEAST_OF_DISC = 0.12;
/** the least of its disc the gem in Odo's hand may change (his fingers round it hide most of it from the room) */
const LEAST_HELD = 0.05;
/** (the most: a stone drawn the tray's size is some 60; at 0.12 rough the topaz's and the sapphire's glints bloomed to
 *  3.2 of their discs, and sparkled, `lab sparkle`; at 0.3 the most is 1.1) */
const MOST_OF_DISC = 2.5;
/** how far from a gem's middle a changed pixel still counts as the gem's (its disc's radii, and px past them) */
const NEAR_RADII = 2.5;
const NEAR_PX = 6;
/** the most of its disc a gem may change away from it (its light on the counter: a glint, never streaks) */
const MOST_AWAY = 0.25;
/** where the hero stands to look at the bowl (the shop's frame: at the counter's front, to the bowl's side, facing the
 *  counter: the camera behind him sees it past his shoulder, as Kenneth's pictures show it) and
 *  how far the camera glides in before the frame is read */
const WALK_UP = { dx: -0.9, z: 0.15 };
const GLIDE_FRAMES = 90;
const HELD_FRAMES = 3;
/** how high over his tray's foot his gem is read once lifted (m) */
const LIFTED = 0.15;
/** frames given his picture to be made */
const PORTRAIT_WITHIN = 600;
/** where the hero stands by the door while Odo works (the shop's frame, as `lab odo` stands him) */
const BY_DOOR = { x: 0.6, z: 2.9 };
/** frames given Odo to take the gem up, and to put it back (60 a second) */
const TAKE_WITHIN = 60 * 40;
/** Where the bowl is looked at from: the way from it (the shop's frame), how far and the lens's field (degrees). As
 *  the player walks up to the counter from the room, and close up over it, as Kenneth's pictures show it. */
interface Eye {
  name: string;
  from: Vec3;
  distance: number;
  fov: number;
}
const EYES: Eye[] = [
  { name: 'walking up', from: new Vec3(0.35, 0.75, 1), distance: 1.9, fov: 50 },
  { name: 'close up', from: new Vec3(0.2, 1.4, 1), distance: 0.55, fov: 45 },
];
/** a gem's colour told by its glow's hue (its own colour is its facets'), and a stone of little colour white */
const COLOURS: [string, number][] = [['purple', 270], ['blue', 220], ['green', 140], ['yellow', 40], ['red', 350]];
const WHITE_UNDER = 0.25;
/** how many stones the bowl holds (world/houses/merchant.ts `BOWL`) */
const BOWL_STONES = 7;
/** where the hero stands for the game's own views of the bowl: at the counter's front by it (the shop's frame: from the
 *  bowl across, from the counter's front out), and how far down he looks through the eyes (rad) */
const AT_COUNTER = { dx: -0.9, dz: 0.3, down: 0.7 };
/** the presses of V at most to come round to a view (three views, twice round: a press while the camera still glides
 *  to the last view may be let go), and the frames after each */
const VIEW_PRESSES = 6;
const PRESS_FRAMES = 10;
/** the box round the bowl pictured close up (css px) */
const BOWL_CROP = { width: 560, height: 380 };
/** the stones pictured nearer still, as close as a player leans in over the counter: the eye, and the box round the
 *  tray's middle (css px), small enough that the sheet shows it at its own pixels */
const STONES_EYE: Eye = { name: 'the stones', from: new Vec3(0.2, 1.4, 1), distance: 0.7, fov: 45 };
const STONES_CROP = { width: 340, height: 230 };
/** the display table's top, where its tray, rings and amulet lie (the shop's frame: world/houses/merchant.ts's
 *  `displayTable` at (-1.6, 1.4), its top's face 0.8 m up): pictured for the wood's finish round them */
const DISPLAY_TOP = new Vec3(-1.6, 0.8, 1.4);
/** the frames the game's camera is given to come to a view */
const VIEW_FRAMES = 90;

/** What hiding one gem changed in the frame. */
interface GemRead {
  name: string;
  /** its sphere's radius on the screen (px), and the pixels changed near it and away from it */
  radius: number;
  near: number;
  away: number;
  /** its place on the screen (px from the bottom left), or null behind the camera */
  at: [number, number] | null;
}

/** The bowl's gems: the meshes under the shop whose middles lie in the bowl, small and glowing. */
export function bowlGems(odo: Odo): Mesh[] {
  const shop = odo.root.parent!;
  const bowl = shop.localToWorld(odo.life.shop.bowl.at.clone());
  const reach = odo.life.shop.bowl.r;
  const gems: Mesh[] = [];
  shop.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !isGemMaterial(mesh) || heldBy(mesh, odo)) return;
    if (mesh.getWorldPosition(new Vec3()).distanceTo(bowl) < reach) gems.push(mesh);
  });
  gems.sort((a, b) => hueOf(a) - hueOf(b));
  // (named by colour, a second of a colour by its number)
  const seen = new Map<string, number>();
  for (const gem of gems) {
    const colour = colourOf(gem);
    const count = (seen.get(colour) ?? 0) + 1;
    seen.set(colour, count);
    gem.userData.labName = count === 1 ? colour : `${colour} ${count}`;
  }
  return gems;
}

/** Whether `mesh` is Odo's own, on his body or in his hand. */
function heldBy(mesh: Mesh, odo: Odo): boolean {
  for (let up = mesh.parent; up; up = up.parent) if (up === odo.root) return true;
  return false;
}

/** Whether the gem in Odo's hand is lifted `LIFTED` over his tray of stones. */
function liftedClear(odo: Odo): boolean {
  const shop = odo.root.parent!;
  const tray = shop.localToWorld(odo.life.shop.bowl.at.clone());
  return heldGems(odo).some((gem) => gem.getWorldPosition(new Vec3()).y > tray.y + LIFTED);
}

/** The gem in Odo's hand as he weighs it: his own meshes in a gem's stone. */
function heldGems(odo: Odo): Mesh[] {
  const held: Mesh[] = [];
  odo.root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && isGemMaterial(mesh) && mesh.getWorldScale(new Vec3()).x > 0.5) held.push(mesh);
  });
  return held;
}

/** the roughest a gem's stone is (world/cutGems.ts's materials: 0.3, its glints wide enough not to sparkle), and
 *  nothing else glowing in the shop is as polished */
const GEM_ROUGHEST = 0.35;

/** Whether `mesh` is drawn in a gem's stone: a glow of its own colour along its facets' ramp, polished
 *  (`GemMaterials`). The ramp tells it from Odo's own clothes: his brooch's stone and his gold glow and are as
 *  polished, and counted as gems in his hand, 11 of them as he weighed one. */
function isGemMaterial(mesh: Mesh): boolean {
  const material = mesh.material as {
    emissive?: { r: number; g: number; b: number }; emissiveMap?: unknown; roughness?: number;
  };
  if (Array.isArray(mesh.material) || !material.emissive || !material.emissiveMap) return false;
  if ((material.roughness ?? 1) > GEM_ROUGHEST) return false;
  return material.emissive.r + material.emissive.g + material.emissive.b > 0.01;
}

/** `mesh`'s stone's colour as its glow has it (its material's emissive: the facets' colour is the vertices'). */
function glowOf(mesh: Mesh): { h: number; s: number } {
  const glow = (mesh.material as unknown as { emissive: { getHSL: (to: { h: number; s: number; l: number }) =>
    { h: number; s: number } } }).emissive;
  return glow.getHSL({ h: 0, s: 0, l: 0 });
}

/** The hue of `mesh`'s stone (degrees). */
function hueOf(mesh: Mesh): number {
  return glowOf(mesh).h * 360;
}

/** `mesh`'s stone's colour by name. */
function colourOf(mesh: Mesh): string {
  if (glowOf(mesh).s < WHITE_UNDER) return 'white';
  const hue = hueOf(mesh);
  const off = (one: [string, number]): number => Math.min(Math.abs(one[1] - hue), 360 - Math.abs(one[1] - hue));
  return COLOURS.reduce((best, one) => (off(one) < off(best) ? one : best))[0];
}

/** `mesh`'s name in the lines: its colour, and its number where the bowl has two of it. */
function colourName(mesh: Mesh): string {
  return (mesh.userData.labName as string | undefined) ?? colourOf(mesh);
}

/** Where `mesh`'s sphere is on the game camera's screen, `width` by `height` px: its middle (from the bottom left)
 *  and its radius, or null behind the camera. */
function onScreen(mesh: Mesh, width: number, height: number): { at: [number, number]; radius: number } | null {
  const camera = G.camera;
  mesh.geometry.computeBoundingSphere();
  const sphere = mesh.geometry.boundingSphere!;
  const middle = mesh.localToWorld(sphere.center.clone());
  const radius = sphere.radius * mesh.getWorldScale(new Vec3()).x;
  const fromCamera = middle.clone().applyMatrix4(camera.matrixWorldInverse);
  if (fromCamera.z >= 0) return null;
  const ndc = middle.clone().project(camera);
  const halfFov = (camera.fov * Math.PI) / 360;
  return {
    at: [((ndc.x + 1) / 2) * width, ((ndc.y + 1) / 2) * height],
    radius: (radius / (-fromCamera.z * Math.tan(halfFov))) * (height / 2),
  };
}

/** The frame drawn now, its pipelines made first (a draw left out while one compiles would read as a gem gone). */
async function frameNow(lab: Lab): Promise<Canvas> {
  await drawnWhole(() => drawFrame(lab));
  return drawFrame(lab);
}

/** The frame drawn twice at this moment: its pixels, and which of them flicker from one draw to the next (the
 *  grain, a flame), left out of what a gem changes. */
interface Steady {
  frame: Canvas;
  flickers: Uint8Array;
}

/** The frame drawn now, twice. */
async function steadyFrame(lab: Lab): Promise<Steady> {
  const frame = await frameNow(lab);
  const again = drawFrame(lab);
  const flickers = new Uint8Array(frame.width * frame.height);
  for (let pixel = 0; pixel < flickers.length; pixel++) flickers[pixel] = changedAt(frame, again, pixel) ? 1 : 0;
  return { frame, flickers };
}

/** Whether `pixel` differs between `one` and `other` by more than `CHANGED` in a channel. */
function changedAt(one: Canvas, other: Canvas, pixel: number): boolean {
  const at = pixel * 4;
  for (let channel = 0; channel < 3; channel++) {
    if (Math.abs(one.pixels[at + channel] - other.pixels[at + channel]) > CHANGED) return true;
  }
  return false;
}

/** What hiding `gem` changes in the frame `whole`, drawn at this moment with it. */
function readGem(lab: Lab, gem: Mesh, whole: Steady): GemRead {
  const shown = gem.visible;
  gem.visible = false;
  let without: Canvas;
  try {
    without = drawFrame(lab);
  } finally {
    gem.visible = shown;
  }
  const { width, height } = whole.frame;
  const place = onScreen(gem, width, height);
  const read: GemRead = { name: colourName(gem), radius: place?.radius ?? 0, near: 0, away: 0, at: place?.at ?? null };
  const reach = place ? place.radius * NEAR_RADII + NEAR_PX : 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      if (whole.flickers[pixel] || !changedAt(whole.frame, without, pixel)) continue;
      const near = place !== null && Math.hypot(x - place.at[0], y - place.at[1]) <= reach;
      if (near) read.near++;
      else read.away++;
    }
  }
  return read;
}

/** One gem's read judged: its line, and a problem where it's off. */
function judgeGem(read: GemRead, when: string, least: number, lines: string[], problems: string[]): void {
  const disc = Math.PI * read.radius * read.radius;
  const share = disc > 0 ? read.near / disc : 0;
  const away = disc > 0 ? read.away / disc : 0;
  lines.push(`${when}: the ${read.name} gem ${read.near} px near it (${share.toFixed(2)} of its disc of `
    + `${disc.toFixed(0)} px), ${read.away} px away from it (${away.toFixed(2)})`);
  if (!read.at) {
    problems.push(`${when}: the ${read.name} gem is behind the camera`);
    return;
  }
  if (share < least) {
    problems.push(`${when}: the ${read.name} gem isn't drawn at its size (${share.toFixed(2)} of its disc, at least `
      + `${least})`);
  } else if (share > MOST_OF_DISC) {
    problems.push(`${when}: the ${read.name} gem is drawn past its size (${share.toFixed(2)} of its disc, at most `
      + `${MOST_OF_DISC})`);
  }
  if (away > MOST_AWAY) {
    problems.push(`${when}: the ${read.name} gem changes ${read.away} px away from it (${away.toFixed(2)} of its disc, `
      + `at most ${MOST_AWAY}): drawn where it isn't, or its light streaked`);
  }
}

/** The game's camera aimed at `at` (the world) from `eye`, its matrices made; returns the undo. */
function aimAt(odo: Odo, at: Vec3, eye: Eye): () => void {
  const camera = G.camera;
  const kept = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov,
    near: camera.near };
  const shop = odo.root.parent!;
  const way = eye.from.clone().normalize().transformDirection(shop.matrixWorld);
  camera.position.copy(at).addScaledVector(way, eye.distance);
  camera.fov = eye.fov;
  camera.near = 0.05;
  camera.updateProjectionMatrix();
  camera.lookAt(at);
  camera.updateMatrixWorld();
  return () => {
    camera.position.copy(kept.position);
    camera.quaternion.copy(kept.quaternion);
    camera.fov = kept.fov;
    camera.near = kept.near;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}

/** Each of `gems` read from each eye as the frame is drawn now, and judged: a line each, problems for those off. */
async function readGems(lab: Lab, odo: Odo, gems: Mesh[], when: string, lines: string[], problems: string[],
  least = LEAST_OF_DISC, eyes = EYES, aim: Vec3 | null = null,
): Promise<void> {
  const shop = odo.root.parent!;
  const at = aim ?? shop.localToWorld(odo.life.shop.bowl.at.clone());
  holdAdaptation(true);
  try {
    for (const eye of eyes) {
      const undo = aimAt(odo, at, eye);
      try {
        const whole = await steadyFrame(lab);
        for (const gem of gems) judgeGem(readGem(lab, gem, whole), `${when}, ${eye.name}`, least, lines, problems);
      } finally {
        undo();
      }
    }
  } finally {
    holdAdaptation(false);
  }
}

/** The hero walked into the shop. */
async function walkIn(lab: Lab): Promise<void> {
  const out = outsideOf('merchant');
  G.player.place(new Vec3(out.x, groundHeight(out.x, out.z), out.z), out.facing + Math.PI);
  await lab.step(5);
  enterRoom('merchant');
  await lab.until(() => G.arena.room === 'merchant', 600, 'the shop never opened');
}

/** The hero stood by the shop's door, out of reach of the counter (Odo serves whoever stands at it, and works
 *  while nobody does). */
async function byTheDoor(lab: Lab, odo: Odo): Promise<void> {
  const shop = odo.root.parent!;
  shop.updateMatrixWorld(true);
  const at = shop.localToWorld(new Vec3(BY_DOOR.x, 0, BY_DOOR.z));
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), Math.PI);
  await lab.step(2);
}

/** The hero stood at the counter before the bowl, the game's view from above looking at it as he walks up. */
async function walkUp(lab: Lab, odo: Odo, frames = GLIDE_FRAMES): Promise<void> {
  const shop = odo.root.parent!;
  const bowl = odo.life.shop.bowl.at;
  const front = odo.life.shop.counter.front;
  shop.updateMatrixWorld(true);
  const at = shop.localToWorld(new Vec3(bowl.x + WALK_UP.dx, 0, front.z + WALK_UP.z));
  const ahead = shop.localToWorld(new Vec3(bowl.x + WALK_UP.dx, 0, bowl.z));
  const facing = Math.atan2(ahead.x - at.x, ahead.z - at.z);
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
  setView('top');
  faceCamera(facing);
  setZoom(0);
  await lab.step(frames);
}

/** The bowl as each eye sees it, as the frames it reads are drawn: from the aimed camera, the light held (`lab.screen`
 *  steps frames, and the game's camera went back to following the hero: every picture was the dark room). */
async function pictureBowl(lab: Lab, odo: Odo, label: string, notes: string[]): Promise<Pictured> {
  const shop = odo.root.parent!;
  const at = shop.localToWorld(odo.life.shop.bowl.at.clone());
  const tiles: Pictured['tiles'] = [];
  holdAdaptation(true);
  try {
    for (const eye of EYES) {
      const undo = aimAt(odo, at, eye);
      try {
        await frameNow(lab);
        const shown = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
        tiles.push({ view: eye.name, png: shown.toDataURL('image/png'), width: shown.width, height: shown.height });
        // (and close up, the bowl alone at the screen's own pixels: on the sheet a stone is a few pixels)
        if (eye === EYES[EYES.length - 1]) {
          const bowl = canvasOf(readOpaque(aroundOnScreen(middleOf(bowlGems(odo)), BOWL_CROP)));
          tiles.push({ view: 'the bowl', png: bowl.toDataURL('image/png'), width: bowl.width, height: bowl.height });
        }
      } finally {
        undo();
      }
    }
    // (and the stones nearer still, as a stone's facets are judged: on the bowl's tile a stone is some 40 px)
    const undo = aimAt(odo, at, STONES_EYE);
    try {
      await frameNow(lab);
      const stones = canvasOf(readOpaque(aroundOnScreen(at, STONES_CROP)));
      tiles.push({
        view: 'the stones',
        png: stones.toDataURL('image/png'),
        width: stones.width,
        height: stones.height,
      });
    } finally {
      undo();
    }
  } finally {
    holdAdaptation(false);
  }
  return { label, tiles, notes };
}

/** The gem in Odo's hand close up, from the eye its read is judged from. */
async function pictureHeld(lab: Lab, odo: Odo, gem: Mesh): Promise<Pictured> {
  const eye = EYES[EYES.length - 1];
  holdAdaptation(true);
  const undo = aimAt(odo, gem.getWorldPosition(new Vec3()), eye);
  try {
    await frameNow(lab);
    const shown = canvasOf(readOpaque(aroundOnScreen(gem.getWorldPosition(new Vec3()), BOWL_CROP)));
    const tile = { view: 'in his hand', png: shown.toDataURL('image/png'), width: shown.width, height: shown.height };
    return { label: 'odo-gem-held', tiles: [tile], notes: ['the gem Odo weighs, in his fingers'] };
  } finally {
    undo();
    holdAdaptation(false);
  }
}

/** The display table's top as each eye sees it: its oiled wood round the goods on it (from play, Kenneth's: long
 *  streaks of magenta and gold light along its planks round the crown's stand). */
async function pictureTable(lab: Lab, odo: Odo): Promise<Pictured> {
  const shop = odo.root.parent!;
  const at = shop.localToWorld(DISPLAY_TOP.clone());
  const tiles: Pictured['tiles'] = [];
  holdAdaptation(true);
  try {
    for (const eye of EYES) {
      const undo = aimAt(odo, at, eye);
      try {
        await frameNow(lab);
        const shown = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
        tiles.push({ view: eye.name, png: shown.toDataURL('image/png'), width: shown.width, height: shown.height });
      } finally {
        undo();
      }
    }
  } finally {
    holdAdaptation(false);
  }
  return { label: 'odo-display-table', tiles, notes: ["the display table's top and the goods on it"] };
}

/** The middle of `meshes` in the world. */
function middleOf(meshes: Mesh[]): Vec3 {
  const sum = new Vec3();
  for (const mesh of meshes) sum.add(mesh.getWorldPosition(new Vec3()));
  return sum.multiplyScalar(1 / Math.max(1, meshes.length));
}

/** A box of the screen (css px) `size` across round where `at` (the world) is on it, kept within the screen. */
function aroundOnScreen(at: Vec3, size: { width: number; height: number }): Area {
  const ndc = at.clone().project(G.camera);
  const x = ((ndc.x + 1) / 2) * innerWidth;
  const y = ((1 - ndc.y) / 2) * innerHeight;
  const left = Math.round(Math.min(Math.max(x - size.width / 2, 0), innerWidth - size.width));
  const top = Math.round(Math.min(Math.max(y - size.height / 2, 0), innerHeight - size.height));
  return { left, top, width: size.width, height: size.height };
}

/** The bowl where the frame just drawn shows it, at the screen's own pixels. */
function bowlAsShown(odo: Odo, view: string): Pictured['tiles'][number] {
  const bowl = canvasOf(readOpaque(aroundOnScreen(middleOf(bowlGems(odo)), BOWL_CROP)));
  return { view, png: bowl.toDataURL('image/png'), width: bowl.width, height: bowl.height };
}

/** The frame as the game's own camera draws it now, as a picture of `view`. */
async function shownNow(lab: Lab, view: string): Promise<Pictured['tiles'][number]> {
  await frameNow(lab);
  const shown = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
  return { view, png: shown.toDataURL('image/png'), width: shown.width, height: shown.height };
}

/** The game's view made `view` as the player makes it, pressing V (the game sets its camera's view from its own every
 *  frame: `setView` alone was back to the room's camera by the next, and both views pictured the same). */
async function pressViewTo(lab: Lab, view: ViewMode): Promise<void> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(PRESS_FRAMES);
  }
  if (viewMode() !== view) throw new Error(`odoGems: the view is ${viewMode()}, not ${view}`);
}

/** The bowl as the player sees it from the game's own views at the counter: over the shoulder and through the eyes,
 *  looking down at it. */
async function pictureFromViews(lab: Lab, odo: Odo, label: string): Promise<Pictured> {
  const shop = odo.root.parent!;
  const bowl = odo.life.shop.bowl.at;
  shop.updateMatrixWorld(true);
  const front = odo.life.shop.counter.front;
  const at = shop.localToWorld(new Vec3(bowl.x + AT_COUNTER.dx, 0, front.z + AT_COUNTER.dz));
  // (square on to the counter, the bowl beside him: facing it, his back hid it over the shoulder)
  const ahead = shop.localToWorld(new Vec3(bowl.x + AT_COUNTER.dx, 0, bowl.z));
  const facing = Math.atan2(ahead.x - at.x, ahead.z - at.z);
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
  const tiles: Pictured['tiles'] = [];
  holdAdaptation(true);
  try {
    await pressViewTo(lab, 'third');
    faceCamera(facing);
    await lab.step(VIEW_FRAMES);
    tiles.push(await shownNow(lab, 'over the shoulder'));
    tiles.push(bowlAsShown(odo, 'the bowl over the shoulder'));
    await pressViewTo(lab, 'first');
    faceCamera(facing);
    lookBy(0, AT_COUNTER.down / CAMERA.lookSpeed);
    await lab.step(VIEW_FRAMES);
    tiles.push(await shownNow(lab, 'through the eyes'));
    tiles.push(bowlAsShown(odo, 'the bowl through the eyes'));
  } finally {
    holdAdaptation(false);
    await pressViewTo(lab, 'top');
  }
  return { label, tiles, notes: ['the bowl from the game\'s own views, stood at the counter'] };
}

/** His trade's picture as the guide's card shows it. */
async function pictureOfOdo(): Promise<Pictured | null> {
  const made = await portrait('odo');
  if (!made) return null;
  const tile = { view: 'his picture', png: made.toDataURL('image/png'), width: made.width, height: made.height };
  return { label: 'odo-portrait', tiles: [tile], notes: ["Odo's picture on his trade's card"] };
}

/** Odo's picture made as his trade's card asks for it (`ui/guide/folkPortraits.ts`: his model built on his shop's
 *  plan, pictured and let go), made afresh; whether it came. */
async function odoPictured(lab: Lab): Promise<boolean> {
  forgetPortrait('odo');
  let made = false;
  void portrait('odo').then(() => { made = true; });
  hurryPortrait('odo');
  for (let frame = 0; frame < PORTRAIT_WITHIN && !made; frame++) {
    stepPortraits(false);
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  return made;
}

/** Frames stepped till `done` holds, at most `frames`; whether it came. */
async function stepTill(lab: Lab, done: () => boolean, frames: number): Promise<boolean> {
  for (let frame = 0; frame < frames && !done(); frame++) await lab.step(1);
  return done();
}

/**
 * The canary: the bowl's purple gem as main left it once his trade's picture was made. Odo's gem in hand was a clone
 * of it, sharing its geometry, and the portrait's Odo disposed his geometries as it was done: the engine dropped the
 * mesh under the bowl's gem, whose draw still named it. Here the gem is left undrawn as that left it (hidden), which
 * every read after must catch as the gem not drawn at its size. Its geometry disposed, as this did first, plants
 * nothing under the engine since: it hands the geometry over again and the gem is drawn. Returns the undo.
 */
function plantOldGem(gems: Mesh[]): () => void {
  const purple = gems.find((gem) => colourName(gem) === 'purple');
  if (!purple) return () => {};
  purple.visible = false;
  return () => {
    purple.visible = true;
  };
}

/** Odo's bowl of gems as the player sees it walking up to his counter: before, while and after he weighs a gem. */
export async function odoGems(lab: Lab, options: OdoGemsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await toVillage(lab);
  const odo = G.arena.rooms.merchant?.odo?.();
  if (!odo) return { text: 'no Odo', problems: ['the shop or Odo is not built'], moments };
  lab.drawing = true;
  await walkIn(lab);
  await walkUp(lab, odo);
  const gems = bowlGems(odo);
  lines.push(`the bowl's gems: ${gems.map(colourName).join(', ') || 'none'}`);
  if (gems.length !== BOWL_STONES) problems.push(`the bowl holds ${gems.length} gems, not ${BOWL_STONES}`);
  let undo = (): void => {};
  try {
    await readGems(lab, odo, gems, 'as the shop opens', lines, problems);
    moments.push(await pictureBowl(lab, odo, 'odo-gems-as-it-opens', ['the bowl of gems as the hero walks up']));
    moments.push(await pictureTable(lab, odo));
    if (!await odoPictured(lab)) problems.push("Odo's picture for his trade was never made");
    if (options.canary) undo = plantOldGem(gems);
    const ofOdo = await pictureOfOdo();
    if (ofOdo) moments.push(ofOdo);
    moments.push(await pictureFromViews(lab, odo, 'odo-gems-views'));
    await walkUp(lab, odo);
    await readGems(lab, odo, bowlGems(odo), "once his trade's picture is made", lines, problems);
    moments.push(await pictureBowl(lab, odo, 'odo-gems-pictured', ["the bowl once his trade's card has his picture"]));
    const life = odo.life;
    await byTheDoor(lab, odo);
    life.weighed = 1;
    life.force('weigh');
    if (!await stepTill(lab, () => life.doing.gem, TAKE_WITHIN)) {
      problems.push(`Odo never took a gem up to weigh it (he's at ${life.now})`);
      return { text: lines.join('\n'), problems, moments };
    }
    // (lifted clear of the tray first: taken up, his fingers lie over its top and his hand over the stones behind it.
    // Then a few frames alone: stood at the counter long, he'd put it down to serve)
    if (!await stepTill(lab, () => liftedClear(odo), TAKE_WITHIN)) {
      problems.push(`Odo never lifted his gem clear of the tray (he's at ${life.now})`);
      return { text: lines.join('\n'), problems, moments };
    }
    await walkUp(lab, odo, HELD_FRAMES);
    await readGems(lab, odo, bowlGems(odo), 'while Odo holds his gem', lines, problems);
    const held = heldGems(odo);
    if (held.length !== 1) problems.push(`Odo holds ${held.length} gems as he weighs, not one`);
    // (close up alone: from the room his fingers round it hide it whole. Aimed at his hand as its picture is: aimed
    // at the tray, the close up looked past the gem he'd lifted clear of it, and read none of it)
    const inHand = held[0]?.getWorldPosition(new Vec3()) ?? null;
    await readGems(lab, odo, held, "in Odo's hand", lines, problems, LEAST_HELD, [EYES[EYES.length - 1]], inHand);
    if (held.length === 1) moments.push(await pictureHeld(lab, odo, held[0]));
    moments.push(await pictureBowl(lab, odo, 'odo-gems-held', ['the bowl while Odo holds the gem he weighs']));
    await byTheDoor(lab, odo);
    if (!await stepTill(lab, () => !life.doing.gem, TAKE_WITHIN)) {
      problems.push('Odo never put his gem down');
      return { text: lines.join('\n'), problems, moments };
    }
    await lab.step(30);
    await walkUp(lab, odo);
    await readGems(lab, odo, bowlGems(odo), 'after he weighed it', lines, problems);
    moments.push(await pictureBowl(lab, odo, 'odo-gems-after', ['the bowl once Odo has weighed his gem']));
  } finally {
    undo();
  }
  return { text: lines.join('\n'), problems, moments };
}
