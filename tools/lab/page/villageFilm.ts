// `lab villagelife --film`: the village's life at the speed it's played at, for a PR's description: a tower climbed to
// its archer, each kind of animal about its day, the garden walked into. Every second frame is kept (30 a second).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { GARDEN, GATE, SHED } from '../../../src/data/garden';
import { HABITS, type AnimalKind } from '../../../src/data/villageAnimals';
import { fromTower, ladderId, TOWER, TOWERS } from '../../../src/data/watchtowers';
import { animalsNow, scuffleNow } from '../../../src/game/villageAnimals';
import type { Pose } from '../../../src/world/animals';
import { Eased, glance, Manner, SETS_OFF, TROTS_OFF, TURNS } from '../../../src/world/beasts/manner';
import { calling } from '../../../src/world/beasts/scuffle';
import { YARD } from '../../../src/data/village';
import { goUse, villageObject } from '../../../src/game/village';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { conversations, TO_BENCH } from '../../../src/data/farmConversation';
import { farmActor, farmStudy, whereabouts } from '../../../src/game/farmRounds';
import type { Worker } from '../../../src/data/farmLife';
import { countedFrame } from './villageHallCull';
import { updateFloaters } from '../../../src/ui/floaters';

/** a kept frame's width and height (px), and how it's packed */
const SIZE = { width: 1280, height: 720, quality: 0.9 };
/** how long each scene is (frames of the game's sixty a second) */
const LONG = { climb: 420, animal: 270, garden: 330, scuffle: 700 };
/** how far off each kind is filmed from (m) */
const OFF: Record<AnimalKind, number> = { cat: 1.25, dog: 2.6, goat: 2.5, hen: 1.5, rabbit: 1.2, rooster: 1.9 };

const KINDS = ['cat', 'dog', 'goat', 'hen', 'rooster'] as const;

/** Where the camera is and what it looks at, `t` (0 to 1) through a scene. */
type Camera = (t: number) => { eye: Vec3; at: Vec3 };

/** The screen now as `camera` sees it, small. */
function frameOf(lab: Lab, { eye, at }: ReturnType<Camera>): string {
  G.camera.position.copy(eye);
  G.camera.lookAt(at);
  G.camera.updateMatrixWorld(true);
  if (G.arena.room === 'tavern') updateFloaters(0);
  const { canvas } = countedFrame(lab);
  const { width, height } = SIZE;
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const image = new ImageData(width, height);
  // (the frame's rows come bottom first)
  const step = canvas.width / width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((canvas.height - 1 - Math.floor(y * step)) * canvas.width + Math.floor(x * step)) * 4;
      const to = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) image.data[to + c] = Math.min(1, canvas.pixels[from + c]) * 255;
      image.data[to + 3] = 255;
    }
  }
  small.getContext('2d')!.putImageData(image, 0, 0);
  return small.toDataURL('image/jpeg', SIZE.quality);
}

/** `frames` of the game filmed by `camera`, `each` called before every one. */
async function scene(
  lab: Lab, name: string, frames: number, camera: Camera, each?: (t: number) => void,
): Promise<Pictured> {
  const tiles: Pictured['tiles'] = [];
  for (let frame = 0; frame < frames; frame += 2) {
    each?.(frame / frames);
    await lab.step(2);
    const png = frameOf(lab, camera(frame / frames));
    tiles.push({ view: 'screen', png, width: SIZE.width, height: SIZE.height });
  }
  return { label: `${name}-0`, tiles, notes: [] };
}

/** The south tower climbed, the camera rising with him, to its archer turning to greet him. */
async function climb(lab: Lab): Promise<Pictured> {
  const tower = TOWERS.find((one) => one.id === 'southWatch')!;
  const place = (x: number, y: number, z: number): Vec3 => {
    const [wx, wz] = fromTower(tower, [x, z]);
    return new Vec3(wx, y, wz);
  };
  G.player.place(place(0.6, 0, TOWER.half + 2.2), tower.turn + Math.PI);
  await lab.step(20);
  goUse(villageObject(ladderId(tower.id))!);
  return scene(lab, 'climb', LONG.climb, (t) => {
    const rise = Math.min(1, t * 1.6);
    const over = Math.min(1, Math.max(0, (t - 0.55) / 0.2));
    const ease = over * over * (3 - 2 * over);
    const low = place(3.4, 1.7 + rise * 3.6, 6.4);
    const seesLow = place(0, 1.2 + rise * 3.2, 0.6);
    return {
      eye: low.lerp(place(2.0, TOWER.top + 1.55, 0.25), ease),
      at: seesLow.lerp(place(-0.5, TOWER.top + 1.15, 0.12), ease),
    };
  });
}

/** One of `kind` going about, the camera beside it; the dog comes up to the hero. */
async function animal(lab: Lab, kind: AnimalKind): Promise<Pictured> {
  const one = animalsNow().find((a) => a.animal.kind === kind)!;
  const far = kind === 'dog' ? 4.6 : 8;
  const before = new Vec3(one.x + Math.sin(one.facing) * far, 0, one.z + Math.cos(one.facing) * far);
  G.player.place(before, one.facing + Math.PI);
  const side = one.facing + 1.15;
  const middle = new Vec3(one.x, 0, one.z);
  return scene(lab, kind, LONG.animal, () => {
    middle.lerp(new Vec3(one.x, 0, one.z), 0.12);
    const off = OFF[kind];
    return {
      eye: new Vec3(middle.x + Math.sin(side) * off, 0.3 + off * 0.24, middle.z + Math.cos(side) * off),
      at: middle.clone().setY(off * 0.12),
    };
  });
}

/** One thing after another: how long (s), how it holds itself by the end of its ease, how fast it turns (rad/s), and
 *  how fast it goes where it's not at its walk (m/s). */
type Does = [seconds: number, pose: Partial<Pose>, turns?: number, trots?: number][];
/** What each kind does in its own film, its coat, how fast it walks (m/s) and how big it's seen beside a cat. */
const SHOWN: Record<AnimalKind, { coat: number; speed: number; size: number; does: Does }> = {
  cat: {
    coat: 1, speed: 0.46, size: 1,
    does: [
      [2.4, { walk: 1 }], [2.2, { walk: 1 }, 0.75], [1.8, { sit: 1 }], [2.4, { sit: 1, wash: 1 }], [0.6, { sit: 1 }],
      [1.9, { stretch: 1 }], [1.7, { lie: 1 }],
    ],
  },
  dog: {
    coat: 0, speed: 1.0, size: 1.95,
    does: [
      [2.4, { walk: 1 }], [3.4, { walk: 1 }, 0.8, HABITS.dog.trot], [0.8, { walk: 1 }, 0.4],
      [2, { sit: 1, wag: 13 }], [0.7, {}], [1.6, { feed: 1 }],
      [1.8, { stretch: 1 }], [2, { lie: 1 }],
    ],
  },
  goat: {
    coat: 1, speed: 0.7, size: 2.4,
    does: [[3.6, { walk: 1 }], [1.6, {}], [3.4, { feed: 1 }], [1.8, {}], [3.4, { lie: 1 }]],
  },
  hen: {
    coat: 0, speed: 0.36, size: 1.02,
    does: [[3.2, { walk: 1 }], [1.4, { walk: 1 }, -1], [1, {}], [3.4, { feed: 1 }], [2, { walk: 1 }], [0.8, {}]],
  },
  rabbit: {
    coat: 0, speed: 0.8, size: 0.8,
    does: [[2.4, { walk: 1 }], [2.4, { feed: 1 }], [1.4, { sit: 1 }], [2.2, { sit: 1, wash: 1 }], [1.6, { walk: 1 }, 0.8]],
  },
  rooster: {
    coat: 0, speed: 0.42, size: 1.35,
    does: [[3.2, { walk: 1 }], [1.4, { walk: 1 }, -1], [1, {}], [3.1, { crow: 1 }], [2.4, { feed: 1 }], [1.6, { walk: 1 }]],
  },
};
/** The roosters come together among the hens and have it out, the camera going slowly round them. */
async function scuffle(lab: Lab): Promise<Pictured> {
  const fight = scuffleNow()!;
  const { x, z } = fight.pair[0].animal;
  G.player.place(new Vec3(x - 7.5, 0, z + 3), 0);
  fight.soon();
  for (let k = 0; k < 120 && fight.stage !== 'square'; k++) await lab.step(20);
  const middle = new Vec3(fight.at.x, 0.36, fight.at.z);
  const [a, b] = fight.pair;
  const from = Math.atan2(a.x - b.x, a.z - b.z) + 1.9;
  return scene(lab, 'scuffle', LONG.scuffle, (t) => {
    const round = from + t * 0.8;
    return { eye: new Vec3(middle.x + Math.sin(round) * 2.5, 1.05, middle.z + Math.cos(round) * 2.5), at: middle };
  });
}

/** One of `kind` put through all it does on the yard's bare earth, the camera going round it. */
async function shownDoing(lab: Lab, kind: AnimalKind): Promise<Pictured> {
  const { coat, speed, size, does } = SHOWN[kind];
  const { beast } = animalsNow().find(({ animal }) => animal.kind === kind && animal.coat === coat)!;
  const at = new Vec3(YARD.x - 0.6, 0, YARD.z);
  let facing = 0.95;
  const faced = facing;
  G.player.place(new Vec3(at.x + 6, 0, at.z + 5), 0);
  await lab.step(10);
  G.player.obj.visible = false;
  const now: Pose = {
    lie: 0, round: 0, walk: 0, feed: 0, sit: 0, look: 0, wag: 0.8, t: 0, wash: 0, stretch: 0, dig: 0,
  };
  const manner = new Manner(kind);
  const pressing = new Eased();
  const turning = new Eased();
  let crowed = 0;
  const total = does.reduce((sum, [seconds]) => sum + seconds, 0);
  const ground = at.clone();
  for (const { beast: other } of animalsNow()) other.root.visible = other === beast;
  // (the game's own frames put it back about its day: the sun's shadow, drawn every other frame, was drawn of it there,
  // and a film showed its shadow on one frame and none on the next. So its every pose is the film's while it's filmed)
  const posed = beast.pose.bind(beast);
  /** It stood where the film has it, held as the film has it. */
  const stand = (): void => {
    beast.root.position.copy(ground);
    beast.root.rotation.y = facing;
    beast.root.visible = true;
    beast.seenFrom(1);
    posed(now);
  };
  beast.pose = stand;
  /** The animal as it is `t` of the way through its film. */
  const pose = (t: number): void => {
    let left = t * total;
    const [, wanted, turns = 0, trots] = does.find(([seconds]) => (left -= seconds) < 0) ?? does[does.length - 1];
    const step = 1 / 30;
    now.t = t * total;
    // (as the game takes it from one thing to the next: game/villageAnimals.ts)
    const goes = !!wanted.walk && manner.up(now);
    const off = trots ? TROTS_OFF : SETS_OFF;
    const going = {
      speed: pressing.to(goes ? trots ?? speed : 0, goes ? off : 0.3, step),
      turn: turning.to(goes ? turns : 0, TURNS, step),
    };
    now.going = going;
    facing += going.turn * step;
    ground.x += Math.sin(facing) * going.speed * step;
    ground.z += Math.cos(facing) * going.speed * step;
    const about = (['wash', 'lie', 'stretch', 'sit', 'feed'] as const).find((one) => wanted[one]) ?? 'look';
    const pecks = kind === 'hen' || kind === 'rooster' ? Math.max(0, Math.sin(now.t * 5.2)) ** 0.6 : undefined;
    manner.ease(now, {
      does: wanted.walk ? null : about, look: wanted.walk ? 0 : glance(now.t, 1.4), pecks,
      wag: wanted.wag ?? (kind === 'dog' ? 3 : 0.8),
    }, !beast.steps.resting, step);
    if (kind === 'rooster') Object.assign(now, wanted.crow ? calling(crowed += step) : { flap: 0, crow: 0 });
    stand();
  };
  const shown = await scene(lab, `${kind}-shown`, Math.round(total * 60), (t) => {
    // (posed here, after the game's own frame, which put it back about its day)
    pose(t);
    const side = faced + 1.25 - 0.5 * t;
    const middle = beast.root.position;
    const off = 1.15 * size;
    return {
      eye: new Vec3(middle.x + Math.sin(side) * off, 0.42 * size ** 0.8, middle.z + Math.cos(side) * off),
      at: new Vec3(middle.x, 0.17 * size, middle.z),
    };
  });
  beast.pose = posed;
  for (const { beast: other } of animalsNow()) other.root.visible = true;
  G.player.obj.visible = true;
  return shown;
}

/** In by the garden's gate and on into the shed. */
async function garden(lab: Lab): Promise<Pictured> {
  const way = [[GATE.x - 0.3, -6.4], [GATE.x, -2.6], [GATE.x - 0.3, -0.5], [SHED.x - 0.7, 0]]
    .map(([x, z]) => new Vec3(GARDEN.x + x, 1.7, GARDEN.z + z));
  const looks = [[-0.2, 0], [1.2, 0.2], [2.6, 0], [SHED.x + 1.7, 0]]
    .map(([x, z]) => new Vec3(GARDEN.x + x, 1, GARDEN.z + z));
  const along = (points: Vec3[], t: number): Vec3 => {
    const leg = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
    return points[leg].clone().lerp(points[leg + 1], t * (points.length - 1) - leg);
  };
  G.player.place(new Vec3(GARDEN.x - 2, 0, GARDEN.z - 5.5), 0);
  await lab.step(20);
  return scene(lab, 'garden', LONG.garden, (t) => ({ eye: along(way, t), at: along(looks, t) }));
}

export function farmCamera(id: Worker): ReturnType<Camera> {
  const root = farmActor(id)!;
  const { x, z } = root.position, shore = x > -38;
  const angle = root.rotation.y + (shore ? -0.59 : id === 'stockman' ? 0.92 : x > -47 && z > -23 ? -0.54 : -1.06);
  return { eye: new Vec3(x + 3.2 * Math.sin(angle), shore ? 1.42 : 1.85, z + 3.2 * Math.cos(angle)), at: new Vec3(x, shore ? 0.4 : 0.92, z) };
}

/** Every scene, one after another, or only those named in `only`. */
export async function villageFilmed(lab: Lab, only: string[]): Promise<Pictured[]> {
  if (only.length) {
    const scenes: Pictured[] = [];
    if (only.includes('supper')) {
      const full = { ...SIZE };
      Object.assign(SIZE, { width: 960, height: 540, quality: 0.83 });
      for (const [name, start, seconds, eye, at] of [
        ['pegs', 7.8, 3, [1.7, 1.68, 1.31], [1.37, 1.24, 3.43]],
        ['bench', 30.5, 4, [-3.68, 1.66, 3.79], [-3.68, 1, 1.4]],
        ['supper', TO_BENCH + conversations[0].turns[2].start - 0.2, 14, [-3.68, 1.57, 3.6], [-3.68, 1, 1.4]],
      ] as const) {
        farmStudy.seconds = start;
        await lab.step(26);
        scenes.push(await scene(lab, name, seconds * 60, () => ({ eye: new Vec3(...eye), at: new Vec3(...at) }),
          t => { farmStudy.seconds = start + seconds * t; }));
      }
      Object.assign(SIZE, full);
    }
    if (only.includes('farm')) {
      // Seven beats in one page reply. Keep them at the farm check's screen size.
      const full = { ...SIZE };
      Object.assign(SIZE, { width: 960, height: 540, quality: 0.81 });
      G.player.place(new Vec3(-44, 0, -25), 0);
      farmStudy.seconds = 0;
      await lab.step(12);
      for (const id of ['marketGardener', 'stockman'] as const) {
        const seconds = id === 'stockman' ? 3.1 : 4.6;
        farmStudy.seconds = 0;
        await lab.step(20);
        scenes.push(await scene(lab, id, seconds * 60, () => farmCamera(id), t => { farmStudy.seconds = seconds * t; }));
        for (const chore of ['fill', 'pour'] as const) {
          let time = 0;
          while (time < 150 && whereabouts(id, 11, time, false).chore !== chore) time += 0.01;
          farmStudy.seconds = time;
          await lab.step(28);
          scenes.push(await scene(lab, id + '-' + chore, 210, () => farmCamera(id), t => { farmStudy.seconds = time + 3.5 * t; }));
        }
      }
      farmStudy.seconds = null;
      holdHour(11.5 + 15 / 3600);
      await lab.step(6);
      scenes.push(await scene(lab, 'produce', 180, () => farmCamera('marketGardener'),
        t => holdHour(11.5 + (15 + t * 3) / 3600)));
      Object.assign(SIZE, full);
    }
    if (only.includes('climb')) scenes.push(await climb(lab));
    for (const kind of KINDS) {
      if (only.includes(kind)) scenes.push(await shownDoing(lab, kind));
    }
    if (only.includes('scuffle')) scenes.push(await scuffle(lab));
    return scenes;
  }
  const scenes = [await climb(lab)];
  for (const kind of KINDS) scenes.push(await shownDoing(lab, kind));
  G.player.place(new Vec3(17, 0, 20), 0);
  await lab.step(30);
  for (const kind of KINDS) scenes.push(await animal(lab, kind));
  scenes.push(await scuffle(lab));
  scenes.push(await garden(lab));
  return scenes;
}
