// `lab minimap`: the minimap pictured close up as the player sees it, at a round of stands (the village by day and by
// night, the hall of heroes stood in by day and by night, its inside drawn with no roof, the crypt and the Thornwood
// with foes round the hero at its reach, the Homestead's two rooms, its living room's stair half climbed and its loft,
// and Highwarden's four places, each zoomed out to all of it too), and the whole screen at some of them for its place
// in the HUD. From play: "lets uplift the minimap... it's really lacking right now" (#1236's session): what it draws
// and how it reads is judged on these pictures, held to another commit's by `--ab`. Each stand checks the minimap is
// drawn and inside the window; `--canary` puts its column away, which every stand must catch.
import type { Clip, Lab, Pictured } from './lab';
import { cameraYaw, turnBy } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { delivery } from '../../../src/engine/pkg/runtime/delivery';
import { Vec3 } from '../../../src/engine/api';
import type { Enemy } from '../../../src/entities/enemy';
import type { BiomeId } from '../../../src/data/biomes';
import { groundHeight } from '../../../src/world/ground';
import { MINIMAP_METRES } from '../../../src/ui/minimapHooks';
import { minimapDrawn } from '../../../src/ui/minimapColumn';
import { ACROSS, MINIMAP_VIEW, setMinimapAcross } from '../../../src/ui/minimapZoom';
import { putAway } from '../../../src/ui/kit/shownOnPage';
import { standAt } from './draws';
import { foeKind } from './death';
import { goInto, standAt as standInRoom } from './decorStand';
import { LOFT } from '../../../src/data/houses/home';
import type { RoomId } from '../../../src/data/houses';
import { HALL, TERRACE } from '../../../src/data/village';
import { castleStands, goToCastleStand, paintedWhole, type CastleStand } from './minimapCastleStands';

/** the hours the village is lit for: the late afternoon of the owner's pictures, and midnight */
const DAY = 16;
const NIGHT = 0;
/** the frames a stand is given to settle (the camera's glide, the minimap's plan drawn) before it's pictured */
const SETTLE_FRAMES = 90;
/** the frames given the foes to rise */
const RISE_FRAMES = 240;
/** how far round the minimap's box a close-up reaches (css px), and how many times its pixels it's pictured */
const MARGIN_PX = 12;
const MAGNIFY = 2;
/** the foes stood round the hero in a fight: how many, and the shares of the minimap's half-reach they stand at */
const FOES = 12;
const REACHES = [0.25, 0.5, 0.8, 1.1];

/** A stand: its name, how the hero is put there, and whether the whole screen is pictured too. */
interface Stand {
  name: string;
  go: (lab: Lab) => Promise<void>;
  whole?: boolean;
  turn?: boolean;
  /** a house's rooms, where the minimap can't zoom */
  rooms?: boolean;
  /** pictured again zoomed out to all of its place */
  far?: boolean;
}

/** The zoom's buttons as the page has them (`minimapZoom.ts`), where the commit has them: whether each is held off. */
function zoomHeld(): { out: boolean; in: boolean } | null {
  const out = document.getElementById('mm-zoom-out');
  const into = document.getElementById('mm-zoom-in');
  if (!(out instanceof HTMLButtonElement) || !(into instanceof HTMLButtonElement)) return null;
  return { out: out.disabled, in: into.disabled };
}

/** The zoom's buttons read at `stand`: both held off in a house's rooms, + free elsewhere (the lab's at the whole
 *  place). A problem in words, if any. */
function zoomProblem(stand: Stand): string | null {
  const held = zoomHeld();
  if (!held) return null;
  if (stand.rooms && !(held.out && held.in)) return `${stand.name}: the zoom's buttons not held off in its rooms`;
  if (!stand.rooms && held.in) return `${stand.name}: + held off where the minimap zooms`;
  return null;
}

/** `FOES` foes stood round the hero at the minimap's reaches, dazed (thinking nothing), each a turn apart. */
async function foesRound(lab: Lab): Promise<void> {
  const kind = foeKind();
  const half = MINIMAP_METRES / 2;
  const foes: Enemy[] = [];
  for (let index = 0; index < FOES; index++) {
    const angle = (index / FOES) * Math.PI * 2;
    const away = half * REACHES[index % REACHES.length];
    const x = G.player.pos.x + Math.sin(angle) * away;
    const z = G.player.pos.z + Math.cos(angle) * away;
    foes.push(lab.spawnFoe(kind, new Vec3(x, groundHeight(x, z), z)));
  }
  await lab.until(() => foes.every((foe) => foe.spawning <= 0), RISE_FRAMES, 'the foes never rose');
  for (const foe of foes) foe.dazed = 1e4;
}

/** The hero in `biome`'s battleground, seen over his shoulder, the foes round him. */
const inFight = (biome: BiomeId) => async (lab: Lab): Promise<void> => {
  await standAt(lab, { biome, view: 'third', village: false });
  await foesRound(lab);
};

/** The hero on the village's square at `hour`, seen over his shoulder. */
const inVillage = (hour: number) => async (lab: Lab): Promise<void> => {
  await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour });
};

/** where the hero stands in the hall of heroes: half way down it, between its door and its dais (m) */
const IN_HALL: [number, number] = [TERRACE.x, (HALL.inFront + HALL.daisZ) / 2];

/** The hero in the hall of heroes at `hour` (from the owner: "hall of heroes on minimap should paint inside, assuming
 *  no roof"), seen over his shoulder. */
const inHall = (hour: number) => async (lab: Lab): Promise<void> => {
  await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour, at: IN_HALL });
};

/** The hero in the village at `DAY`, then walked into room `room` of the Homestead (from the owner: "lets add
 *  minimap to homestead too"), seen over his shoulder. */
const inHomestead = (room: RoomId) => async (lab: Lab): Promise<void> => {
  await inVillage(DAY)(lab);
  await goInto(lab, room);
};

/** where the hero stands half way up the living room's stair, and on its loft (m, the room's frame) */
const ON_STAIR = { x: (LOFT.stair.x0 + LOFT.stair.x1) / 2, z: (LOFT.front + LOFT.stair.foot) / 2 };
const ON_LOFT = { x: 0.6, z: -2.4 };

/** The hero in the Homestead's living room, then stood at `at` on the floor `floor` high. */
const inLivingRoom = (at: { x: number; z: number }, floor: number) => async (lab: Lab): Promise<void> => {
  await inHomestead('home')(lab);
  await standInRoom(lab, at.x, at.z, Math.PI, 'third', floor);
};

/** The hero at `stand` in Highwarden, its map painted whole. */
const inCastle = (stand: CastleStand) => async (lab: Lab): Promise<void> => {
  await goToCastleStand(lab, stand);
  await paintedWhole(lab);
};

/** Every stand, in order. */
function stands(): Stand[] {
  return [
    { name: 'the village by day', go: inVillage(DAY), whole: true, turn: true },
    { name: 'the village at midnight', go: inVillage(NIGHT) },
    { name: 'the hall of heroes by day', go: inHall(DAY) },
    { name: 'the hall of heroes at midnight', go: inHall(NIGHT) },
    { name: 'the crypt, foes round him', go: inFight('crypt'), whole: true },
    { name: 'the Thornwood, foes round him', go: inFight('forest') },
    { name: 'the Homestead, its hall of records', go: inHomestead('records'), whole: true, rooms: true },
    { name: 'the Homestead, its living room', go: inHomestead('home'), rooms: true },
    { name: 'the Homestead, half way up its stair', go: inLivingRoom(ON_STAIR, 0), rooms: true },
    { name: 'the Homestead, on its loft', go: inLivingRoom(ON_LOFT, LOFT.top), whole: true, rooms: true },
    ...castleStands().map((stand) => ({
      name: stand.name, go: inCastle(stand), far: true, whole: stand.whole,
    })),
  ];
}

/** The minimap's box as drawn and a margin round it, pictured `MAGNIFY` times its pixels; none where it isn't. */
export function closeUp(): Clip | null {
  const drawn = minimapDrawn();
  if (!drawn) return null;
  const { box } = drawn;
  const x = Math.max(0, Math.floor(box.x - MARGIN_PX));
  const y = Math.max(0, Math.floor(box.y - MARGIN_PX));
  const width = Math.min(innerWidth - x, Math.ceil(box.w + MARGIN_PX * 2));
  const height = Math.min(innerHeight - y, Math.ceil(box.h + MARGIN_PX * 2));
  return { x, y, width, height, magnify: MAGNIFY };
}

/** Whether the minimap's box lies inside the window, in words if not. */
function outsideWindow(clip: Clip): string | null {
  const inside = clip.x >= 0 && clip.y >= 0 && clip.x + clip.width <= innerWidth && clip.y + clip.height <= innerHeight;
  return inside ? null : `the minimap at ${clip.x},${clip.y} ${clip.width}x${clip.height} past the window`;
}

/** What the stands read: a line each, the problems, the pictures. */
export interface MinimapRead {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** The stand's place zoomed out to all of it, then back at the zoom it had. */
async function farPicture(lab: Lab, stand: Stand, clip: Clip): Promise<Pictured> {
  setMinimapAcross(Infinity);
  await lab.step(SETTLE_FRAMES);
  const picture = await lab.screen(`${stand.name}, zoomed out`, [], clip);
  setMinimapAcross(ACROSS);
  await lab.step(SETTLE_FRAMES);
  return picture;
}

/** One stand walked to, let settle and pictured (with `canary`, its column put away first). */
async function readStand(lab: Lab, stand: Stand, canary: boolean, read: MinimapRead): Promise<void> {
  await stand.go(lab);
  lab.drawing = true;
  const wrap = document.querySelector('#minimap-wrap');
  if (canary && wrap) putAway(wrap, true);
  try {
    await lab.step(SETTLE_FRAMES);
    const clip = closeUp();
    if (!clip) {
      if (!canary) read.problems.push(`${stand.name}: no minimap drawn`);
      read.lines.push(`${stand.name}: no minimap drawn`);
      // (what an A/B's other side shows there)
      if (stand.whole) read.moments.push(await lab.screen(`${stand.name}, the screen`));
      return;
    }
    if (canary) read.problems.push(`${stand.name}: the canary (the minimap's column put away) went unseen`);
    const outside = outsideWindow(clip);
    if (outside) read.problems.push(`${stand.name}: ${outside}`);
    const zoom = zoomProblem(stand);
    if (zoom) read.problems.push(zoom);
    read.lines.push(`${stand.name}: the minimap ${clip.width - MARGIN_PX * 2} css px across at ${clip.x},${clip.y}`);
    read.moments.push(await lab.screen(`${stand.name}, the minimap`, [], clip));
    if (stand.whole) read.moments.push(await lab.screen(`${stand.name}, the screen`));
    if (stand.turn && !canary) await checkTurn(lab, stand.name, clip, read);
    if (stand.far) read.moments.push(await farPicture(lab, stand, clip));
  } finally {
    if (wrap) putAway(wrap, false);
  }
}

/** The stands whose name holds `only` (every one when empty), each pictured. `canary`: the minimap's column put
 *  away at each, which each must find undrawn. */
export async function minimapPictures(lab: Lab, only: string, canary: boolean): Promise<MinimapRead> {
  const requested = new URLSearchParams(location.search).get('renderWorker') === '1';
  if (requested && (!delivery.active || RUST.backend !== 'webgpu')) {
    throw new Error(delivery.failed || 'WebGPU worker did not start');
  }
  const read: MinimapRead = { lines: [], problems: [], moments: [] };
  for (const stand of stands().filter((each) => each.name.includes(only))) {
    try {
      await readStand(lab, stand, canary, read);
    } catch (error) {
      throw new Error(`minimap: ${stand.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return read;
}

/** The camera moves each frame while the hero and hour stay put. A new map on each new heading would
 *  cost a canvas repaint and an atlas upload even when the player just looks around. */
async function checkTurn(lab: Lab, name: string, clip: Clip, read: MinimapRead): Promise<void> {
  const view = MINIMAP_VIEW;
  const before = view.paints;
  const start = cameraYaw();
  let turned = 0;
  try {
    for (let i = 1; i <= 32; i++) {
      turnBy(Math.PI / 16);
      turned += Math.PI / 16;
      await lab.step(1);
      if (i === 4 || i === 19) {
        if (Math.cos(cameraYaw() - start - turned) < 0.999) read.problems.push(`${name}: camera did not turn`);
        read.moments.push(await lab.screen(`${name}, turn ${i} of 32`, [], clip));
      }
    }
    if (typeof RUST.bridge?.handle.ui_turn_picture === 'function') {
      const delta = view.paints - before;
      read.lines.push(`${name}: ${delta} map repaints in a full turn`);
      if (delta) read.problems.push(`${name}: turning alone repainted the map ${delta} times`);
    }
  } finally {
    turnBy(-turned);
  }
}
