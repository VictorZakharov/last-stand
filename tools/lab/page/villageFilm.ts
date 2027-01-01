// `lab villagelife --film`: the village's life at play speed (30 frames a second), except for
// the middle of a long walk, where the camera rises and time speeds up to sixfold.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { DRAW_STEP } from '../../../src/data/farmWater';
import { RARITIES } from '../../../src/data/items';
import { GARDEN, GATE, SHED } from '../../../src/data/garden';
import { goInto, placeAt } from './roomsEntered';
import { HOUSEHOLDS, STREETS } from '../../../src/data/households';
import { householdStudy } from '../../../src/world/neighbourDay';
import { showOverlays } from '../../../src/core/renderer';
import { houseDoor, outsideOf } from '../../../src/data/houses';
import { roomHere } from '../../../src/game/rooms';
import { HABITS, type AnimalKind } from '../../../src/data/villageAnimals';
import { aboard, fromTower, ladderId, POST, TOWER, TOWERS } from '../../../src/data/watchtowers';
import { climbing, watchmanNow } from '../../../src/game/watchtowers';
import { animalsNow, scuffleNow } from '../../../src/game/villageAnimals';
import type { Pose } from '../../../src/world/animals';
import { Eased, glance, Manner, SETS_OFF, TROTS_OFF, TURNS } from '../../../src/world/beasts/manner';
import { calling } from '../../../src/world/beasts/scuffle';
import { YARD } from '../../../src/data/village';
import { goUse, villageObject } from '../../../src/game/village';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { conversations, SUPPER_SECONDS, TO_BENCH } from '../../../src/data/farmConversation';
import { farmActor, farmGuestBody, farmStudy, whereabouts } from '../../../src/game/farmRounds';
import { TABLES } from '../../../src/data/tavern';
import { FARM, WORKERS, type Worker } from '../../../src/data/farmLife';
import { HERO_RADIUS } from '../../../src/data/balance';
import { walkPath } from '../../../src/world/walkPath';
import { groundHeight } from '../../../src/world/ground';
import { countedFrame } from './villageHallCull';
import { updateFloaters } from '../../../src/ui/floaters';

/** a kept frame's width and height (px), and how it's packed */
const SIZE = { width: 1280, height: 720, quality: 0.9 };
/** how long each scene is (frames of the game's sixty a second) */
const LONG = { climb: 420, animal: 270, garden: 330, scuffle: 700 };
/** how far off each kind is filmed from (m) */
const OFF: Record<AnimalKind, number> = {
  cat: 1.25, cow: 4.6, dog: 2.6, goat: 2.5, hen: 1.5, rabbit: 1.2, rooster: 1.9, sheep: 2.7,
};

const KINDS = ['cat', 'cow', 'dog', 'goat', 'hen', 'rabbit', 'rooster', 'sheep'] as const;

/** Where the camera is and what it looks at, `t` (0 to 1) through a scene. */
type Camera = (t: number) => { eye: Vec3; at: Vec3 };

/** The screen now as `camera` sees it, small. */
export function frameOf(lab: Lab, { eye, at }: ReturnType<Camera>, { width, height } = SIZE): string {
  G.camera.position.copy(eye);
  G.camera.lookAt(at);
  G.camera.updateMatrixWorld(true);
  if (G.arena.room === 'tavern') updateFloaters(0);
  const { canvas } = countedFrame(lab);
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

/** Check the space between each brim and the head from underneath, all the way round. */
async function rangerHats(lab: Lab): Promise<Pictured[]> {
  const player = G.player, gear = player.gear, head = player.model.joints?.head;
  if (player.cls.id !== 'ranger' || !head) throw new Error('Select a ranger for the hat inspection');
  const full = { ...SIZE }, clips: Pictured[] = [];
  Object.assign(SIZE, { width: 768, height: 432 });
  player.place(new Vec3(0, 0, 7), 0);
  try {
    for (const rank of [0, 2, 4, 6]) {
      player.gear = { ...gear, helm: true, rarity: { ...gear.rarity, head: RARITIES[rank].id } };
      player.model.setGear?.(player.gear);
      player.heroAsOne.invalidate(false);
      await lab.step(30);
      const cap = player.model.root.getObjectByName('cap');
      if (!cap?.visible) throw new Error('Missing ranger headwear');
      clips.push(await scene(lab, 'rangerHats', 144, t => {
        const at = head.getWorldPosition(new Vec3());
        at.y += 0.098;
        const a = t * 2 * Math.PI;
        return { at, eye: at.clone().add(new Vec3(Math.sin(a) * 0.85, -0.3 + Math.sin(a) * 0.16,
          Math.cos(a) * 0.85)) };
      }));
    }
  } finally {
    player.gear = gear;
    player.model.setGear?.(gear);
    player.heroAsOne.invalidate();
    Object.assign(SIZE, full);
  }
  return clips;
}

/** Follow the real ladder in both directions. Shoot along the rungs to see hands leave and return. */
async function ladderFilms(lab: Lab, guard: boolean): Promise<Pictured[]> {
  const tower = TOWERS.find(one => one.id === 'northWatch')!;
  function place(x: number, y: number, z: number): Vec3 {
    const [a, b] = fromTower(tower, [x, z]);
    return new Vec3(a, y, b);
  }
  const full = { ...SIZE }, films: Pictured[] = [];
  Object.assign(SIZE, { width: 768, height: 432, quality: 0.91 });
  showOverlays(false);
  try {
    G.player.place(place(0, 0, TOWER.half + 1.27), tower.turn + Math.PI);
    await lab.step(25);
    for (const down of [false, true]) {
      goUse(villageObject(ladderId(tower.id, down))!);
      await lab.until(climbing, 180, 'reached the ladder');
      if (guard) {
        await lab.until(() => aboard.tower === tower.id, 440, 'on the platform');
        await lab.step(45);
        const head = watchmanNow()?.model.joints?.head;
        if (!head) throw new Error('Missing archer');
        films.push(await scene(lab, 'watchLining', 240, t => {
          const a = 0.04 + t * 2.65, r = 0.84;
          const at = head.getWorldPosition(new Vec3());
          at.y += 0.095;
          return { eye: place(POST[0] + r * Math.cos(a), at.y - 0.33 + t * 0.54,
            POST[1] + r * Math.sin(a)), at };
        }));
        break;
      }
      films.push(await scene(lab, down ? 'ladderDown' : 'ladderUp', down ? 402 : 372, t => {
        const y = G.player.obj.position.y, z = 2.58 - y * 0.15;
        const follow = Math.min(1, Math.max(0, (y - 4) / 0.9));
        const over = follow * follow * (3 - 2 * follow);
        const detail = Math.sin(Math.PI * t) ** 4;
        const range = 2.8 - detail * 1.38;
        return {
          eye: place((down ? -1 : 1) * range * 0.74, y + 1.27, z + range * 0.77),
          at: place(0, y + 0.99 + 0.31 * detail, z - 0.14 - over * 0.86),
        };
      }));
      if (climbing() || !!aboard.tower === down) throw new Error('Ladder crossing incomplete');
    }
    return films;
  } finally {
    showOverlays(true);
    Object.assign(SIZE, full);
  }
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
  cow: {
    coat: 0, speed: 0.84, size: 4.6,
    does: [[4.4, { walk: 1 }], [2, {}], [5, { feed: 1 }], [2, { look: 0.6, hark: 1 }],
      [5, { lie: 1 }], [4, { lie: 1, chew: 1 }], [5, {}]],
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
    does: [[2.4, { walk: 1 }], [2.4, { feed: 1 }], [1.4, { sit: 1 }], [4, { sit: 1, wash: 1 }], [2.6, { walk: 1 },
      0.8]],
  },
  sheep: {
    coat: 0, speed: 0.72, size: 2.5,
    does: [[3.6, { walk: 1 }], [1.4, {}], [4, { feed: 1 }], [1.8, { look: 0.7, hark: 1 }],
      [3, { lie: 1 }], [3, { lie: 1, chew: 1 }], [3, {}]],
  },
  rooster: {
    coat: 0, speed: 0.42, size: 1.35,
    does: [[3.2, { walk: 1 }], [1.4, { walk: 1 }, -1], [1, {}], [3.1, { crow: 1 }], [2.4, { feed: 1 }], [1.6,
      { walk: 1 }]],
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
    const side = faced + (kind === 'rabbit' ? 1.14 - 0.97 * t : 1.25 - 0.5 * t);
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

/** Choose a view that keeps a farm worker and the job in frame. */
export function farmCamera(id: Worker): ReturnType<Camera> {
  const root = farmActor(id)!;
  const { x, z } = root.position, shore = x > -38;
  const angle = root.rotation.y + (shore ? -0.59 : id === 'stockman' ? 0.92 : x > -47 && z > -23 ? -0.54 : -1.06);
  return { eye: new Vec3(x + 3.2 * Math.sin(angle), shore ? 1.42 : 1.85, z + 3.2 * Math.cos(angle)), at: new Vec3(x,
    shore ? 0.4 : 0.92, z) };
}

// The clock sends them from the fields to the inn, then home to the Gardener’s Cottage.
// The optional cottage departure is a blocking study, using the same doorsteps and walk
// grid. Only the lab stages that leg. Keep both workers' own pace and animate every step.
async function eveningWalk(lab: Lab, leg: string): Promise<Pictured> {
  const cottage = leg === 'cottage', home = leg === 'home';
  if (!cottage && !home && leg !== 'fields') throw new Error('Use cottage, fields or home');
  const { bed, supper } = FARM.stockman;
  holdHour(11);
  await lab.step(12);
  const routes = new Map<Worker, number[][]>();
  if (cottage) for (const id of WORKERS) {
    const [ax, az] = whereabouts(id, FARM[id].rise, 0, false).at;
    const [bx, bz] = whereabouts(id, bed + 0.001 / 3600, 0, false).at;
    routes.set(id, [[ax, az], ...walkPath(ax, az, bx, bz, HERO_RADIUS)]);
  }
  const start = home ? bed - 5.5 / 3600 : supper;
  function outside(id: Worker, t: number) {
    if (!cottage) {
      const visit = whereabouts(id, start + (t + 0.001) / 3600, t, false);
      return visit.place === 'outside' ? visit : null;
    }
    let left = (t - (id === 'stockman' ? 5.5 : 0)) * FARM[id].pace;
    if (left < 0) return null;
    const route = routes.get(id)!;
    for (let i = 1; i < route.length; i++) {
      const [x, z] = route[i - 1], dx = route[i][0] - x, dz = route[i][1] - z;
      const metres = Math.hypot(dx, dz);
      if (left < metres) return { at: [x + dx * left / metres, z + dz * left / metres], face: Math.atan2(dx, dz) };
      left -= metres;
    }
    return null;
  }
  // Find each arrival without assuming the walk grid sends them along the same lane.
  const ends = WORKERS.map(id => {
    let t = 6;
    while (t < 110 && outside(id, t)) t += 1 / 30;
    if (t < 12 || t >= 110) throw new Error(leg + ': no arrival for ' + id);
    return t;
  });
  const length = Math.max(...ends) - 0.05;
  const tracked = (t: number) => {
    const at = new Vec3();
    for (const [i, id] of WORKERS.entries()) {
      const spot = outside(id, Math.max(home || cottage ? (id === 'stockman' ? 5.51 : 0.01) : 0.01, Math.min(t,
        ends[i] - 0.05)))!;
      const [x, z] = spot.at;
      at.add(new Vec3(x, groundHeight(x, z), z));
    }
    return at.multiplyScalar(0.5);
  };
  const tiles: Pictured['tiles'] = [];
  const visible = new Set<Worker>();
  const earlier = G.player.obj.visible;
  const placed = new Vec3(1000, 0, 1000);
  const full = { ...SIZE };
  Object.assign(SIZE, { width: 960, height: 540, quality: 0.82 });
  try {
    if (cottage) {
      // Keep both regular rounds offstage. Their walking rigs will be placed on the direct path.
      holdHour(20);
      farmStudy.seconds = 0;
    }
    let tick = 0, next = 0;
    while (tick / 60 < length) {
      const t = tick / 60, at = tracked(t);
      if (placed.distanceTo(at) > 2) {
        placed.copy(at);
        G.player.place(new Vec3(at.x, 0, at.z + 2), 0);
      }
      if (!cottage) holdHour(start + (t + 0.001) / 3600);
      await lab.step(1);
      G.player.obj.visible = false;
      for (const id of WORKERS) {
        const body = farmGuestBody(id)!, root = body.root, stop = outside(id, t);
        if (cottage && stop) {
          const [x, z] = stop.at;
          root.visible = true;
          root.position.set(x, groundHeight(x, z), z);
          const turn = stop.face - root.rotation.y;
          root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (visible.has(id) ? 0.16 : 1);
          body.pose(1 / 60, t, FARM[id].pace, 'walk', 0, !visible.has(id));
        }
        if (stop && root.visible) visible.add(id);
      }
      if (tick++ < next) continue;
      const near = Math.min(t - (cottage || home ? 3 : 0), length - t);
      const k = Math.max(0, Math.min(1, (near - 3.8) / 6));
      const high = k * k * (3 - 2 * k);
      next += 2 * (1 + Math.round(high * 5));
      // Look along the clotheslines at the cottage. At the farm the two start a pen apart.
      const progress = t / length;
      const angle = Math.PI * (home ? 1 - progress : progress);
      const offset = new Vec3(0.45 - 3 * Math.sin(angle), 3.15 + 8 * high, 5.6 * Math.cos(angle));
      if (angle < Math.PI / 2) {
        const side = leg === 'fields' ? new Vec3(-7, 6.9, 0) : new Vec3(-5.4, 4.5, 2.5);
        offset.lerp(side, 1 - high);
      }
      const eye = at.clone().add(offset);
      at.y += 0.86;
      const png = frameOf(lab, { eye, at });
      tiles.push({ view: 'screen', png, width: SIZE.width, height: SIZE.height });
    }
    if (visible.size !== 2) throw new Error(leg + ': one guest missed the walk');
    return { label: leg + '-0', tiles, notes: [] };
  } finally {
    G.player.obj.visible = earlier;
    farmStudy.seconds = null;
    Object.assign(SIZE, full);
  }
}

/** Five addresses, two sides of each threshold. Use the actors on the
 *  game's clock and wait for cold builds before recording either shift. */
export async function homeFilms(lab: Lab, only: string[]) {
  const full = { ...SIZE }, visible = G.player.obj.visible, shots: Pictured[] = [];
  const ease = (t: number) => t * t * (3 - 2 * t);
  Object.assign(SIZE, { width: 960, height: 540, quality: 0.86 });
  try {
    for (const id of [...STREETS, 'gardener'] as const) {
      if (only.length && !only.includes(id)) continue;
      const door = houseDoor(id), yaw = door.facing, farm = id === 'gardener';
      const offset = farm ? 0 : [0, 11, 81, 92][STREETS.indexOf(id)];
      await goInto(lab, undefined);
      placeAt([door.x + 2 * Math.sin(yaw), door.z + 2 * Math.cos(yaw)], yaw + Math.PI);
      holdHour(11);
      householdStudy.hour = 11;
      householdStudy.at = 153 - offset;
      await lab.step(16);
      G.player.obj.visible = false;
      showOverlays(false);
      shots.push(await scene(lab, id, 102, t => {
        const a = yaw + 0.23 - 0.32 * ease(t), r = 7.9 - 1.4 * ease(t);
        return { eye: new Vec3(door.x + r * Math.sin(a), 3.58, door.z + r * Math.cos(a)),
          at: new Vec3(door.x, 1.69, door.z) };
      }));
      await goInto(lab, id);
      placeAt([0, 0.4], Math.PI);
      for (const night of [false, true]) {
        const hour = night ? 2 : farm ? 5 - 5 / 3600 : 11;
        holdHour(hour);
        householdStudy.hour = hour;
        householdStudy.at = 152 - offset;
        await lab.step(12);
        const ready = () => HOUSEHOLDS[id].every(who => {
          const group = G.arena.shownGroup();
          const actor = group.getObjectByName(farm ? who : 'resident ' + who);
          return actor?.visible && (farm || !night || actor.userData.chore === 'sleep');
        });
        const clock = window.__labClock, start = clock.realNow();
        while (!ready()) {
          if (clock.realNow() - start > 20000) throw new Error(id + ' missing household on camera');
          await clock.realFrame();
          await lab.step(3);
        }
        G.player.obj.visible = false;
        const sign = night && id !== 'orchard' ? -1 : 1;
        shots.push(await scene(lab, id, night ? 102 : 144, t => ({
          eye: new Vec3(-0.94 + 1.88 * ease(t), night ? 3.04 : 2.15, sign * (night ? 2.32 : 3.22)),
          at: new Vec3(0, night ? 0.62 : 1.1, sign * (night ? -2.35 : -0.81)),
        }), t => {
          if (!night && farm) holdHour(5 + (-5 + t * 2.4) / 3600);
          else if (!night) householdStudy.at = 152 + t * 2.4 - offset;
        }));
      }
    }
    if (!shots.length) throw new Error('Choose a cottage from the household roster');
    return shots;
  } finally {
    G.player.obj.visible = visible;
    showOverlays(true);
    householdStudy.hour = householdStudy.at = undefined;
    Object.assign(SIZE, full);
  }
}

/** Follow the farm path through the working door. Each interior shot keeps the camera inside the walls. */
export async function cottageFilms(lab: Lab, approachOnly: boolean): Promise<Pictured[]> {
  const full = { ...SIZE }, visible = G.player.obj.visible;
  Object.assign(SIZE, { width: 960, height: 540, quality: 0.91 });
  const door = houseDoor('gardener'), stand = outsideOf('gardener');
  const shots: Pictured[] = [];
  const ease = (t: number) => t * t * (3 - 2 * t);
  try {
    // Start on the mill bank, then look back across the plank bridge toward the farmhouse.
    G.player.place(new Vec3(-42.8, 0, -13.6), 0);
    await lab.step(20);
    shots.push(await scene(lab, 'farmApproach', 180, t => ({
      eye: new Vec3(-33.15 - 3.1 * ease(t), 12.8 - 2.1 * ease(t), -20.45 + 2 * ease(t)),
      at: new Vec3(-45.55, 1.65, -7.25),
    })));
    const approach: Pictured = { label: 'farmApproach-1', tiles: [], notes: [] };
    G.player.place(new Vec3(stand.x - 1.35, 0, stand.z + 3.55), door.facing + Math.PI);
    await lab.step(20);
    let entered = -1;
    for (let tick = 0; tick < 480; tick += 2) {
      if (tick === 190) G.player.walkTo = new Vec3(stand.x, 0, stand.z);
      await lab.step(2, () => tick >= 270 && !roomHere() ? { keys: ['e'] } : {});
      let eye: Vec3, at: Vec3;
      if (roomHere()) {
        if (roomHere() !== 'gardener') throw new Error('farmApproach: wrong cottage');
        if (entered < 0) entered = tick;
        if (tick - entered === 28) G.player.walkTo = new Vec3(0, 0, -0.65);
        const t = ease(Math.min(1, (tick - entered) / 150));
        eye = new Vec3(-0.57 - 0.42 * t, 1.83 + 0.34 * t, 3.31 - 0.85 * t);
        at = new Vec3(0, 1.04, -1.62);
      } else {
        const t = ease(Math.min(1, tick / 310));
        eye = new Vec3(-43.5, 17, -9).lerp(new Vec3(door.x + 1.1, 2.2, door.z + 5.8), t);
        at = new Vec3(-28, 0.5, -17).lerp(new Vec3(door.x, 1.25, door.z), t);
      }
      const png = frameOf(lab, { eye, at });
      approach.tiles.push({ view: 'screen', png, width: SIZE.width, height: SIZE.height });
    }
    if (entered < 0 || G.player.pos.z > 0) throw new Error('farmApproach: did not walk inside');
    shots.push(approach);
    if (approachOnly) return shots;
    G.player.obj.visible = false;
    // The bench is on the west wall. Look back at both beds from beside the hearth.
    for (const [frames, camera] of [
      [180, (t) => ({ eye: new Vec3(-1.42, 1.84, 1.35 - 2.36 * t), at: new Vec3(-3.8, 0.97, 0) })],
      [180, (t) => ({ eye: new Vec3(-1.04 + 2.08 * t, 1.87, -1.85), at: new Vec3(0, 1.06, 2.55) })],
      [180, (t) => ({ eye: new Vec3(1.1 - 2.1 * t, 1.62, 1.95 - t), at: new Vec3(0, 1.13, -3.2) })],
    ] as [number, Camera][]) {
      shots.push(await scene(lab, 'gardenInterior', frames, t => camera(ease(t))));
    }
    return shots;
  } finally {
    G.player.obj.visible = visible;
    Object.assign(SIZE, full);
  }
}

/** Every scene, one after another, or only those named in `only`. */
export async function villageFilmed(lab: Lab, only: string[]): Promise<Pictured[]> {
  if (only.length) {
    const scenes: Pictured[] = [];
    if (only.includes('eveningWalk')) scenes.push(await eveningWalk(lab, only.find(id => id !== 'eveningWalk')
      ?? 'home'));
    if (only.includes('benches')) {
      const full = { ...SIZE };
      Object.assign(SIZE, { width: 960, height: 540, quality: 0.87 });
      const { x, z } = TABLES.longTable;
      // Run the actual clock in both directions of travel, including the second guest.
      // Face the open ends on arrival so the legs stay in shot as they lower onto the benches.
      for (const [name, start, seconds] of [['sitting', 23.25, 12], ['standing', SUPPER_SECONDS - 31, 13]] as const) {
        const sit = name === 'sitting';
        farmStudy.seconds = start;
        await lab.step(24);
        const shown = new Set<string>();
        scenes.push(await scene(lab, name, seconds * 60, t => {
          for (const id of ['marketGardener', 'stockman'] as const) {
            const body = farmGuestBody(id)!;
            if (!body.root.visible) throw new Error(name + ': missing ' + id);
            const y = body.joints.hips.getWorldPosition(new Vec3()).y;
            if ((sit ? t < 0.05 : t > 0.95) && y > 0.8) shown.add(id + ' standing');
            if ((sit ? t > 0.95 : t < 0.05) && y < 0.65) shown.add(id + ' sitting');
          }
          const ease = t * t * (3 - 2 * t);
          const eye = sit ? new Vec3(x + 0.43 - 0.69 * ease, 1.74 - 0.22 * ease, -1.72 + 0.26 * ease)
            : new Vec3(x - 0.24 + 0.67 * ease, 1.68 + 0.21 * ease, 3.86);
          return { eye, at: new Vec3(x, sit ? 0.98 - 0.1 * ease : 0.96 + 0.11 * ease, z - 0.38) };
        }, t => { farmStudy.seconds = start + seconds * t; }));
        if (shown.size !== 4) throw new Error(name + ': saw only ' + [...shown].join(', '));
      }
      Object.assign(SIZE, full);
    }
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
    if (only.includes('waterStep')) {
      const full = { ...SIZE }, { x, z } = DRAW_STEP;
      Object.assign(SIZE, { width: 960, height: 540, quality: 0.87 });
      holdHour(11);
      G.player.place(new Vec3(-44, 0, -25), 0);
      let start = 0;
      while (start < 150 && whereabouts('marketGardener', 11, start, false).chore !== 'fill') start += 0.01;
      if (start >= 150) throw new Error('missing water step');
      farmStudy.seconds = start - 2;
      await lab.step(40);
      scenes.push(await scene(lab, 'waterStep', 456, t => {
        const root = farmActor('marketGardener')!;
        if (!root.visible || root.position.y < -0.13) throw new Error('lost footing at ' + t);
        const close = Math.sin(Math.PI * t) ** 2;
        return { eye: new Vec3(x + 1.44 - close * 1.05, 1.48 - close * 0.82, z - 3.85 + close * 1.36),
          at: new Vec3(x - 0.55 + close * 0.76, 0.67 - close * 0.31, z) };
      }, t => { farmStudy.seconds = start - 2 + 7.6 * t; }));
      farmStudy.seconds = null;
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
        scenes.push(await scene(lab, id, seconds * 60, () => farmCamera(id),
          t => { farmStudy.seconds = seconds * t; }));
        for (const chore of ['fill', 'pour'] as const) {
          let time = 0;
          while (time < 150 && whereabouts(id, 11, time, false).chore !== chore) time += 0.01;
          farmStudy.seconds = time;
          await lab.step(28);
          // Include the set-down and release, not just the part with water flowing.
          const seconds = chore === 'pour' ? 4.85 : 3.6;
          scenes.push(await scene(lab, id + '-' + chore, seconds * 60, () => farmCamera(id),
            t => { farmStudy.seconds = time + seconds * t; }));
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
    if (only.includes('rangerHats')) scenes.push(...await rangerHats(lab));
    if (only.includes('ladder') || only.includes('watchLining')) {
      scenes.push(...await ladderFilms(lab, only.includes('watchLining')));
    }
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
