// `lab yardlook`: the training yard from cameras that never move, by day and by night, so a change to it is seen side
// by side with what stood there before (`--ab`), and what its dressing (world/places/yard.ts) adds to each frame: the
// frame drawn with it and without it at one moment, by the engine's own counts. The hero stands where the picture
// wants him, the camera is the lab's. `canary` takes the dressing out before the count, which must then find nothing.
import { Color, Mesh, Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { YARD, yardToWorld, type Spot } from '../../../src/data/village';
import { holdHour } from '../../../src/game/clock';
import { frameRect, holdAdaptation, pointScale } from '../../../src/core/renderer';
import { YARD_DRESSING } from '../../../src/data/yardDressing';
import { resolveWorld } from '../../../src/world/collision';
import { wallHit } from '../../../src/world/wall';
import { LAMPLIGHT } from '../../../src/game/village';
import { lightLamp } from '../../../src/core/lamps';
import { costInTurns, sure, type TurnsCost } from './gpuTurns';
import { toLobby } from './hallMoves';
import { tileOf } from './hallGlow';
import { canvasOf, readOpaque } from './pixels';
import { countedFrame, viewBy } from './villageHallCull';
import { drawFrame, drawNow } from './light';
import { RUST } from '../../../src/engine';
import { grownAsPlayed, heroHeadsOn } from './heroHeads';
import { faceTakes, settleFace, leaveFace } from '../../../src/core/faceView';
import { grownOn } from '../../../src/entities/models/person/heroHead';
import { headBox } from './heroLooks';

/** Fixed viewpoints and lighting for inspecting the training yard. */
export interface YardLookOptions {
  /** only these cameras; all of them when empty */
  views: string[];
  /** the hours pictured; eleven in the morning and midnight when empty */
  hours: number[];
  /** take the dressing out before it's counted */
  canary: boolean;
  /** time the dressing and its two lamps on the GPU from each camera */
  cost: boolean;
  /** film the cameras' views in place of picturing them */
  film: boolean;
}

/** a film's length (s) at 30 frames a second, two of the lab's a picture */
const FILM_SECONDS = 6;

/** A camera on the yard, all in the yard's own frame (x across, z from the gate's side to the back) and m up. */
interface YardCamera {
  name: string;
  eye: [number, number, number];
  at: [number, number, number];
  /** where the hero stands, and what he faces */
  hero: [number, number];
  /** a close picture of one station, taken by day alone */
  close?: boolean;
}

const CAMERAS: readonly YardCamera[] = [
  // (the corner Kenneth pictured it from, "lets update the training grounds")
  { name: 'corner', eye: [12.2, 5.4, -10.2], at: [-0.6, 0.2, 0.6], hero: [7.6, -5.4] },
  { name: 'gate', eye: [YARD.gateAt - 1.0, 2.9, -12.8], at: [0.2, 0.9, 1], hero: [YARD.gateAt + 0.4, -8.8] },
  { name: 'inside', eye: [YARD.gateAt, 1.75, -6.6], at: [1.6, 1.0, 4], hero: [-3.4, -4.4] },
  { name: 'above', eye: [0, 22, -9], at: [0, 0, -0.2], hero: [0, -2.4] },
  // (his face beside his hands, clothes and what stands round him: lit alike at any hour)
  { name: 'hero', eye: [0.45, 1.6, 1.75], at: [0, 1.35, 0.05], hero: [0, 0] },
  { name: 'archers', eye: [4.4, 1.9, -1.6], at: [9.2, 0.8, 0.2], hero: [2.4, -2.6], close: true },
  { name: 'target', eye: [7.3, 1.35, -2.5], at: [8.95, 1.1, -2.9], hero: [2.4, 1.6], close: true },
  { name: 'sandbag', eye: [-6.6, 1.55, 4.0], at: [-7.6, 1.2, 5.4], hero: [-2, -2.4], close: true },
  { name: 'post', eye: [-5.7, 1.6, 5.2], at: [-6.35, 1.15, 6.6], hero: [-2, -2.4], close: true },
  { name: 'warriors', eye: [-5.6, 2.0, 2.0], at: [-8.6, 0.9, 6.2], hero: [-2, -2.4], close: true },
  { name: 'mending', eye: [2.6, 1.9, -3.4], at: [1.6, 0.6, -7.2], hero: [-2, -2.4], close: true },
  { name: 'barrel', eye: [2.5, 1.9, -5.7], at: [3.1, 0.55, -6.95], hero: [-2, -2.4], close: true },
  { name: 'weapons', eye: [-8.2, 1.7, -4.7], at: [-9.2, 0.6, -6.0], hero: [-2, -2.4], close: true },
  { name: 'flag', eye: [6.9, 2.4, -3.4], at: [9.6, 2.5, -4.6], hero: [2.4, 1.6], close: true },
  { name: 'tally', eye: [-6.6, 1.8, -3.2], at: [-8.4, 1.0, -7], hero: [-2, -2.4], close: true },
];
const HOURS = [11, 0];
/** frames the light and the grass are given to settle at a stand */
const SETTLE = 40;
/** what the dressing's group is named (world/places/yard.ts) */
const DRESSING = 'yard dressing';

const world = ([x, y, z]: [number, number, number]): Vec3 => {
  const [wx, wz] = yardToWorld(x, z);
  return new Vec3(wx, y, wz);
};

/** The hero stood in the picture, turned to what the camera looks at. */
function standHero(camera: YardCamera): void {
  const [x, z] = yardToWorld(...camera.hero);
  const at = world(camera.at);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, 0, z), Math.atan2(at.x - x, at.z - z));
}

/** The frame from `camera` as it stands now, with its counts. */
function frameFrom(lab: Lab, camera: YardCamera): ReturnType<typeof countedFrame> {
  G.camera.position.copy(world(camera.eye));
  G.camera.lookAt(world(camera.at));
  G.camera.updateMatrixWorld(true);
  // (drawn once first: the grass and the culls are laid out for the camera as it was)
  countedFrame(lab);
  return countedFrame(lab);
}

/** a hero's body, and how near a piece's middle one walking at it may come (m) */
const BODY = 0.4;
const STOPPED = 0.45;
/** the open ground, in the yard's frame (its half width, from its gate's side to its back) */
const OPEN = { halfX: 7.2, from: -5.6, to: 5.3, step: 0.6 };

/** where he walks at each piece from */
const MIDDLE: Spot = [0, -1.5];

/** What the dressing's pieces do to a body and an arrow: each stops a hero walking at it from the middle; the targets
 *  and the bales hold an arrow; and the open middle moves nobody. Its lines, and what's wrong. */
function piecesMet(): { line: string; problems: string[] } {
  const { butts, quintain, pell, bales, table, water, wasters, tally } = YARD_DRESSING, problems: string[] = [];
  const all = [...butts, quintain, pell, ...bales, table, tally].map(({ at }) => at).concat([water, wasters]);
  for (const at of all) {
    const [x, z] = yardToWorld(...at), [fx, fz] = yardToWorld(...MIDDLE), far = Math.hypot(x - fx, z - fz);
    const body = { x: fx, z: fz };
    for (let gone = 0; gone < far + 1; gone += 0.1) {
      const left = Math.hypot(x - body.x, z - body.z);
      if (left < STOPPED) break;
      body.x += (x - body.x) / left * 0.1;
      body.z += (z - body.z) / left * 0.1;
      resolveWorld(body, BODY);
    }
    const left = Math.hypot(x - body.x, z - body.z);
    if (left < STOPPED) problems.push(`yardlook: a hero walks into the piece at ${at.join(', ')}`);
  }
  const shots = [...butts.map(({ at }) => ({ at, high: 1.1 })), { at: bales[2].at, high: 0.3 }];
  for (const { at, high } of shots) {
    const [x, z] = yardToWorld(...at),
      [fx, fz] = yardToWorld(at[0] - Math.sign(at[0]) * 4, at[1]),
      hit = wallHit();
    if (!G.arena.wall.cast(new Vec3(fx, high, fz), new Vec3(x, high, z), hit))
      problems.push(`yardlook: an arrow passes the piece at ${at.join(', ')}`);
    else if (hit.stone) problems.push(`yardlook: an arrow glances off the piece at ${at.join(', ')}`);
  }
  let open = 0;
  for (let x = -OPEN.halfX; x <= OPEN.halfX; x += OPEN.step) {
    for (let z = OPEN.from; z <= OPEN.to; z += OPEN.step) {
      const [wx, wz] = yardToWorld(x, z), body = { x: wx, z: wz };
      resolveWorld(body, BODY);
      open++;
      if (Math.hypot(body.x - wx, body.z - wz) > 0.001)
        problems.push(`yardlook: something in the open ground at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  return {
    line: `${all.length} pieces walked at, ${shots.length} shot at, ${open} places in the open ground stood on: ` +
      `${problems.length} wrong`,
    problems,
  };
}

/** The view from `camera` as the game runs on, a picture every other frame: the flags in the wind. */
async function filmed(lab: Lab, camera: YardCamera): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  for (let frame = 0; frame < FILM_SECONDS * 30; frame++) {
    await lab.step(2);
    frameFrom(lab, camera);
    const png = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight })).toDataURL(
      'image/jpeg',
      0.92
    );
    pictures.push({
      label: `${camera.name}-${frame}`,
      tiles: [{ view: camera.name, png, width: innerWidth, height: innerHeight }],
      notes: [],
    });
  }
  return pictures;
}

/** A cost in words: what it takes, how sure, and the frame with it. */
const costSaid = (cost: TurnsCost | null): string =>
  cost
    ? `${cost.takes.toFixed(2)} ms (±${cost.error.toFixed(2)}${sure(cost) ? '' : ', not told from nothing'}) of ` +
      `${cost.on.toFixed(2)}`
    : 'not timed (the browser gives no GPU times)';

/** What the dressing, and by night the yard's two lamps, take of the GPU's
 * frame as it stands, each on and off in turns. */
async function gpuCost(dressing: Node): Promise<string> {
  const village = G.arena.village, color = new Color(LAMPLIGHT.color), count = YARD_DRESSING.lamps.length;
  const pieces = await costInTurns((on) => { dressing.visible = on; });
  if (village.night === 0) return `the GPU: the dressing ${costSaid(pieces)}`;
  const lamps = await costInTurns((on) => {
    // (the last placed of the street lamps: `buildYardLamps`)
    for (let k = 1; k <= count; k++)
      lightLamp(village.lanterns.length - k, color, on ? LAMPLIGHT.intensity * village.night : 0);
  });
  return `the GPU: the dressing ${costSaid(pieces)}; its lamps ${costSaid(lamps)}`;
}

/** Each camera's picture at each hour, and the dressing's share of its draws and triangles. */
export async function lookAtYard(lab: Lab, options: YardLookOptions): Promise<Report> {
  if (options.views[0] === 'faces') return faces(lab, options);
  const unknown = options.views.filter((name) => !CAMERAS.some((camera) => camera.name === name));
  if (unknown.length) throw new Error(`lab: yardlook: no camera ${unknown.join(', ')}`);
  const cameras = CAMERAS.filter((camera) => !options.views.length || options.views.includes(camera.name));
  if (G.mode !== 'menu') await toLobby(lab);
  await viewBy(lab, 'third');
  const dressing = G.scene.getObjectByName(DRESSING) as Node | undefined;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let mostAdded = 0;
  if (G.scene.getObjectByName(DRESSING)) {
    const met = piecesMet();
    lines.push(met.line);
    problems.push(...met.problems);
  }
  try {
    for (const [turn, hour] of (options.hours.length ? options.hours : HOURS).entries()) {
      holdHour(hour);
      for (const camera of cameras) {
        if (camera.close && turn > 0) continue;
        standHero(camera);
        await lab.step(SETTLE);
        holdAdaptation(true);
        if (options.film) {
          moments.push(...await filmed(lab, camera));
          continue;
        }
        const label = `${camera.name} at ${hour}:00`;
        const shown = frameFrom(lab, camera);
        moments.push({ label, tiles: [tileOf(camera.name, shown.canvas)], notes: [] });
        if (dressing) {
          if (options.canary) dressing.visible = false;
          const whole = frameFrom(lab, camera);
          dressing.visible = false;
          const bare = frameFrom(lab, camera);
          dressing.visible = true;
          const draws = whole.draws - bare.draws;
          const triangles = whole.triangles - bare.triangles;
          mostAdded = Math.max(mostAdded, triangles);
          if (options.cost) lines.push(`${label}: ${await gpuCost(dressing)}`);
          lines.push(
            `${label}: ${shown.draws} draws, ${shown.triangles} triangles; the dressing ${draws} and ${triangles}`
          );
        } else lines.push(`${label}: ${shown.draws} draws, ${shown.triangles} triangles; no dressing`);
        holdAdaptation(false);
      }
    }
  } finally {
    holdAdaptation(false);
    holdHour(null);
  }
  if (dressing && options.canary) lines.push(`canary: the dressing taken out ${mostAdded === 0 ? 'caught' : 'missed'}`);
  if (dressing && !options.film && (mostAdded === 0) !== options.canary) {
    problems.push(
      options.canary ? 'yardlook: the canary was missed' : 'yardlook: the dressing draws nothing in any picture'
    );
  }
  return { text: lines.join('\n'), problems, moments };
}

/** The same cheek and brow under the yard's light, still and during a turn ending at the same bearing. */
async function faces(lab: Lab, options: YardLookOptions): Promise<Report> {
  if (G.mode !== 'menu') await toLobby(lab);
  await viewBy(lab, 'third');
  const player = G.player, own = player.heroLook, taa = RUST.tune.temporalAA;
  if (player.cls.id !== 'ranger') throw new Error('yardlook --views faces needs --class ranger');
  const problems: string[] = [];
  const moments: Pictured[] = [], lines: string[] = [];
  const { width, height } = frameRect(), size = Math.min(width, height, 480);
  const box = {
    left: Math.floor((width - size) / 2), bottom: Math.floor((height - size) / 2), width: size, height: size,
  };
  try {
    holdHour(options.hours[0] ?? 11);
    standHero(CAMERAS.find(({ name }) => name === 'hero')!);
    faceTakes(-7, true);
    settleFace();
    for (const preset of ['woodsman', 'tracker', 'elder']) {
      player.wearLook({ preset, hair: preset === 'woodsman' ? 'auburn' : null });
      await player.headReady();
      await lab.step(SETTLE);
      const head = grownOn(player.model)!;
      const restore = await grownAsPlayed(lab);
      try {
        for (const pixels of [800, 2000]) {
          head.seenFrom(pointScale() / pixels);
          await heroHeadsOn();
        }
      } finally {
        restore();
      }
      const centre = headBox(player).getCenter(new Vec3());
      const tiles = [];
      let turn: Float32Array | undefined;
      for (const [label, distance, step, on] of [
        ['front', 1.55, 0, 1], ['side', 1.3, 0, 1], ['quarter', 1.2, 0, 1],
        ['turn', 1.2, 0.035, 1], ['no TAA', 1.2, 0.035, 0],
      ] as const) {
        RUST.tune.temporalAA = on;
        head.seenFrom(pointScale() / (label === 'front' ? 800 : 2000));
        RUST.bridge!.handle.set_temporal_aa(!!on, true);
        for (let frame = 9; frame >= 0; frame--) {
          const angle = (label === 'front' ? 0 : label === 'side' ? -1.5 : -0.52) + frame * step;
          G.camera.position.set(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(distance).add(centre);
          G.camera.lookAt(centre);
          G.camera.updateMatrixWorld(true);
          if (frame) drawNow(lab);
          else {
            const shot = drawFrame(lab, box);
            tiles.push(tileOf(label, shot));
            if (label === 'turn') turn = shot.pixels;
            if (label === 'no TAA' && turn) {
              // Compare the middle of the face, excluding the moving grass behind the head.
              const inset = Math.floor(size / 3);
              let delta = 0;
              for (let y = inset; y < size - inset; y++) {
                for (let x = inset; x < size - inset; x++) {
                  const i = 4 * (y * size + x);
                  for (let c = i; c < i + 3; c++) delta += Math.abs(turn[c] - shot.pixels[c]);
                }
              }
              const mean = delta * 255 / (3 * (size - 2 * inset) ** 2);
              lines.push(`${preset}: turning face vs TAA off, mean RGB change ${mean.toFixed(2)}/255`);
            }
          }
        }
        const resolved = RUST.bridge!.handle.temporal_resolved();
        lines.push(`${head.who} ${label}: TAA ${resolved}`);
        if (resolved !== !!on) problems.push(`${preset} ${label}: unexpected temporal resolve`);
        if (label === 'front') {
          let meshes = 0, invalid = 0;
          player.model.root.traverseVisible(node => {
            if (!(node instanceof Mesh) || !node.name.endsWith('grown hair')) return;
            meshes++;
            const colors = node.geometry.attributes.color;
            const red = options.canary && meshes === 1 ? NaN : colors.getX(0);
            if (!Number.isFinite(red)) invalid++;
          });
          lines.push(`${preset}: ${invalid} of ${meshes} hair meshes lost colour`);
          if (!meshes || !!invalid !== options.canary) problems.push(`${preset}: check the hair colours`);
        }
      }
      moments.push({ label: preset, tiles, notes: [] });
    }
  } finally {
    RUST.tune.temporalAA = taa;
    player.wearLook(own);
    leaveFace(true);
    holdHour(null);
  }
  return { moments, text: lines.join('\n'), problems };
}
