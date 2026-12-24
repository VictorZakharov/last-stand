// `lab villagelife`: the village's animals watched as they go about, its garden walked, and all of it pictured. Said:
// how far each animal walked and how far its planted ground slid from under it into anything standing.
import { type Mesh, Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { farCopies } from '../../../src/world/farCopies';
import { animalsNow } from '../../../src/game/villageAnimals';
import { holdHour } from '../../../src/game/clock';
import { resolveWorld } from '../../../src/world/collision';
import { GARDEN, GATE } from '../../../src/data/garden';
import { toLobby } from './hallMoves';
import { closeHeroSelect, heroSelectOpen } from '../../../src/ui/heroSelect';
import { tileOf } from './hallGlow';
import { villageFilmed } from './villageFilm';
import { propSheet } from './villageSheet';
import { beastsSeen } from './villageBeasts';
import { scuffleSeen } from './villageScuffle';
import { shadowsSteady } from './villageShadows';
import { gardenViews, gardenWalked } from './villageGarden';
import { countedFrame, viewBy } from './villageHallCull';

export interface VillageLifeOptions {
  /** the hero who's there (`--class`, his gear) */
  fixture: Fixture;
  /** only these parts: cat, dog, goat, hen, rooster, scuffle, animals, shadows, garden, props, weights, and `ground` when asked for; all of them when empty */
  only: string[];
  hour: number;
  /** each check given something it must catch: an animal's shadow drawn where it isn't, a foot that slides */
  canary: boolean;
  /** with `sheet`, only the things with one of these in their names */
  things: string[];
  /** the animals and the garden filmed, and nothing measured */
  film: boolean;
}

/** the animals, each a part of its own to ask for */
const KINDS = ['cat', 'dog', 'goat', 'hen', 'rooster'] as const;
/** the frames the animals are given to be built behind the lobby */
const BUILT_WITHIN = 6000;
/** how long the animals are watched (frames), how far they must walk between them (m), and how far into a thing one
 *  may come (m) */
const WATCHED = 1500, WALKED = 6, INTO = 0.12;

/** What `eye` sees of `at`, as a picture. */
function seen(lab: Lab, label: string, eye: Vec3, at: Vec3): { moment: Pictured; line: string } {
  const draw = () => {
    G.camera.position.copy(eye);
    G.camera.lookAt(at);
    G.camera.updateMatrixWorld(true);
    return countedFrame(lab);
  };
  draw();
  const shown = draw();
  return { moment: { label, tiles: [tileOf(label, shown.canvas)], notes: [] }, line: `${label}: ${shown.draws} draws, ${shown.triangles} triangles` };
}

/** Where the prop `name` planned at (x, z) stands: the nearest of that name. */
function standsAt(name: string, x: number, z: number): { x: number; z: number } {
  let best = { x, z };
  let near = Infinity;
  G.scene.traverse((node) => {
    const far = node.name === name ? Math.hypot(node.position.x - x, node.position.z - z) : Infinity;
    if (far < near) {
      near = far;
      best = { x: node.position.x, z: node.position.z };
    }
  });
  return best;
}

async function animals(lab: Lab, problems: string[], lines: string[], moments: Pictured[]): Promise<void> {
  const list = animalsNow(), far = list.map(() => 0), was = list.map((a) => [a.x, a.z]), deep = list.map(() => 0);
  G.player.place(new Vec3(17, 0, 24), 0.6);
  for (let f = 0; f < WATCHED; f++) {
    await lab.step(1);
    list.forEach((a, k) => {
      far[k] += Math.hypot(a.x - was[k][0], a.z - was[k][1]);
      was[k] = [a.x, a.z];
      if (f % 10) return;
      const at = { x: a.x, z: a.z };
      resolveWorld(at, a.habits.body * 0.8);
      deep[k] = Math.max(deep[k], Math.hypot(at.x - a.x, at.z - a.z));
    });
  }
  list.forEach((a, k) => {
    lines.push(`${a.animal.kind} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}: walked ${far[k].toFixed(1)} m, ${deep[k].toFixed(2)} m into anything`);
    if (deep[k] > INTO) problems.push(`villagelife: a ${a.animal.kind} walks ${deep[k].toFixed(2)} m into something`);
  });
  if (far.reduce((sum, d) => sum + d, 0) < WALKED) problems.push('villagelife: the animals hardly walk');
  const done = new Set<string>();
  for (const a of list) {
    const label = `${a.animal.kind} ${a.animal.coat}`;
    if (done.has(label)) continue;
    done.add(label);
    G.player.place(new Vec3(a.x + 6, 0, a.z + 3), 0);
    await lab.step(12);
    const size = a.animal.kind === 'goat' ? 2.3 : a.animal.kind === 'dog' ? 2 : 1, side = a.facing + 1.05;
    const { moment, line } = seen(lab, label, new Vec3(a.x + Math.sin(side) * size, 0.42 * size, a.z + Math.cos(side) * size), new Vec3(a.x, 0.18 * size, a.z));
    moments.push(moment);
    lines.push(line);
  }
}

/** What each animal and prop weighs, by its name: its triangles, and the meshes they're in. */
function weights(): string[] {
  const found = new Map<string, { count: number; meshes: number; triangles: number }>();
  const own = /^animal |^(hen|kennel|hay|trough|veg|wood|wash|bee|arch|barrow|crates|flower)/;
  G.scene.traverse((node) => {
    if (!own.test(node.name)) return;
    const read = found.get(node.name) ?? { count: 0, meshes: 0, triangles: 0 };
    read.count++;
    node.traverse((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const { index, attributes } = mesh.geometry;
      read.meshes++;
      read.triangles += (index ?? attributes.position).count / 3;
    });
    found.set(node.name, read);
  });
  return [...found].sort((a, b) => b[1].triangles - a[1].triangles)
    .map(([name, { count, meshes, triangles }]) => `weighs: ${count} ${name}: ${Math.round(triangles)} triangles in ${meshes} meshes`);
}

/** The open ground of the village a thing `wide` by `deep` (m) stands on, turned any way, clear of what stands, its ways
 *  and its houses: the middle and turn of each found, none nearer another than its own depth (a place's planning). */
async function openGround(sizes: readonly (readonly [number, number])[]): Promise<string[]> {
  const { builtAt, insidePalisade } = await import('../../../src/world/villagePlan');
  // (each half metre of the ground asked about once, and kept)
  const kept = new Map<number, boolean>();
  const free = (px: number, pz: number): boolean => {
    const x = Math.round(px * 2) / 2, z = Math.round(pz * 2) / 2, key = (x + 100) * 1000 + z + 100;
    let clear = kept.get(key);
    if (clear === undefined) {
      const pushed = { x, z };
      resolveWorld(pushed, 0.4);
      clear = pushed.x === x && pushed.z === z && insidePalisade(x, z, 0.8) && !builtAt(x, z, 0.5)
        && G.arena.village.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.3);
      kept.set(key, clear);
    }
    return clear;
  };
  const fits = (x: number, z: number, turn: number, wide: number, deep: number): boolean => {
    const c = Math.cos(turn), n = Math.sin(turn);
    for (let a = -wide / 2; a <= wide / 2; a += 0.5) {
      for (let b = -deep / 2; b <= deep / 2; b += 0.5) {
        if (!free(x + a * c + b * n, z - a * n + b * c)) return false;
      }
    }
    return true;
  };
  const lines: string[] = [];
  for (const [wide, deep] of sizes) {
    const found: { x: number; z: number }[] = [];
    for (let x = -36; x <= 36; x++) {
      for (let z = -36; z <= 42; z++) {
        if (found.some((one) => Math.hypot(one.x - x, one.z - z) < deep / 2)) continue;
        for (let turn = 0; turn < Math.PI; turn += Math.PI / 12) {
          if (!fits(x, z, turn, wide, deep)) continue;
          found.push({ x, z });
          lines.push(`open ground, ${wide} by ${deep} m: ${x}, ${z}, turned ${turn.toFixed(2)}`);
          break;
        }
      }
    }
  }
  // (and the whole of it as a map, a letter a metre: `.` open)
  for (let z = -40; z <= 44; z++) {
    const row = Array.from({ length: 81 }, (_, k) => (free(k - 40, z) ? '.' : '#')).join('');
    lines.push(`ground ${String(z).padStart(3)} ${row}`);
  }
  return lines;
}

/** the frames the hero selection screen is given to close */
const HALL_CLOSES = 600;

export async function villageLives(lab: Lab, options: VillageLifeOptions): Promise<Report> {
  await lab.setup(options.fixture);
  if (G.mode !== 'menu') await toLobby(lab);
  // (a first visit opens on the hero selection screen, over the village: V turned no view under it)
  if (heroSelectOpen()) {
    closeHeroSelect();
    await lab.until(() => !heroSelectOpen(), HALL_CLOSES, 'villagelife: the hero selection screen to close');
  }
  // (a film measures nothing: its poses pictured too, the run's answer passed the most a browser can hand back)
  const wants = (part: string): boolean => !options.film && (!options.only.length || options.only.includes(part));
  const problems: string[] = [], lines: string[] = [], moments: Pictured[] = [];
  document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
  holdHour(options.hour);
  await viewBy(lab, 'third');
  try {
    if (options.film || KINDS.some(wants) || ['animals', 'scuffle', 'shadows', 'weights'].some(wants)) {
      for (let f = 0; f < BUILT_WITHIN && !animalsNow().length; f += 20) {
        await lab.step(20);
        // (built behind the lobby on the browser's own time)
        await new Promise((done) => setTimeout(done, 60));
      }
      if (!animalsNow().length) problems.push('villagelife: the animals were never built');
    }
    if (options.film) moments.push(...await villageFilmed(lab, options.only.length ? options.only : options.things));
    if (options.only.includes('ground')) {
      lines.push(...await openGround([[11, 8], [10, 7], [9, 6]]));
    }
    holdHour(options.hour);
    if (options.only.includes('sheet')) moments.push(...await propSheet(lab, options.things, problems));
    if (wants('weights')) lines.push(...weights(), ...farCopies().map((one) => `from afar: ${one.name}: ${one.whole} triangles whole, ${one.far} from afar`));
    for (const kind of KINDS) {
      if (wants(kind)) moments.push(...await beastsSeen(lab, kind, problems, lines, options.canary));
    }
    if (wants('shadows')) await shadowsSteady(lab, options.canary, problems, lines);
    if (wants('scuffle')) moments.push(...await scuffleSeen(lab, problems, lines, options.canary));
    if (wants('animals')) await animals(lab, problems, lines, moments);
    if (wants('garden')) {
      problems.push(...gardenWalked());
      G.player.place(new Vec3(GARDEN.x + GATE.x, 0, GARDEN.z - GARDEN.halfZ - 1.6), 0);
      await lab.step(25);
      for (const { label, eye, at } of gardenViews()) {
        const { moment, line } = seen(lab, label, eye, at);
        moments.push(moment);
        lines.push(line);
      }
    }
    if (wants('props')) {
      const { ODDMENTS } = await import('../../../src/world/places/oddments');
      for (const [k, { name, x, z, turn }] of ODDMENTS.entries()) {
        G.player.place(new Vec3(x + Math.sin(turn) * 7, 0, z + Math.cos(turn) * 7), turn + Math.PI);
        await lab.step(25);
        if (!G.scene.getObjectByName(name)) problems.push(`villagelife: no room was found for the ${name}`);
        // (where it was stood: a tree in its way moves it aside)
        const { x: sx, z: sz } = standsAt(name, x, z);
        const shown = seen(lab, `${name} ${k}`, new Vec3(sx + Math.sin(turn + 0.55) * 4.6, 2.3, sz + Math.cos(turn + 0.55) * 4.6), new Vec3(sx, 0.7, sz));
        moments.push(shown.moment);
        lines.push(shown.line);
      }
    }
  } finally {
    holdHour(null);
  }
  if (options.canary) {
    const caught = options.only.includes('shadows')
      ? KINDS.every((kind) => problems.some((line) => line.includes(`the ${kind}'s shadow comes and goes`)))
      : options.only.includes('scuffle')
      ? problems.some((line) => line.includes('into something'))
      : !problems.some((line) => line.includes('went unseen'));
    return { text: [...lines, `canary: ${caught ? 'caught' : 'missed'}`].join('\n'), problems: caught ? [] : ['villagelife: the canary was missed'], moments };
  }
  return { text: lines.join('\n'), problems, moments };
}
