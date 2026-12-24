// The inside of Highwarden's keep put together as a place (data/houses/castleKeep.ts), a chunk of its own that
// world/houses/castleKeep.ts fetches as it's first asked for: its shell (keep.ts), what stands in it (keepRooms.ts), and
// its folk and the hound (company.ts, hound.ts). Lit by its fires and candles, and by the hour through its lancets.
import { Color, Maths, Node, type Vec3 } from '../../engine/api/index.ts';
import { DAIS, HALL, INSIDE, KEEP_FOLK, KEEP_HANDS } from '../../data/castleKeep';
import { hourNow } from '../../game/clock';
import type { Obstacle } from '../../types';
import type { Updater } from '../propKit';
import type { BiomeLook } from '../props';
import { hullOf } from '../hull';
import { ROOM_LOOK, keepApart, type Room } from '../rooms';
import { dayness } from '../villageSky';
import { Wall } from '../wall';
import { Company } from './company';
import { buildHound } from './hound';
import { buildShell } from './keep';
import { furnish } from './keepRooms';
import { castleMats } from './mats';
import { SIDES, type Side } from './ward';

/** the lancets' glass by night and by day, and the sky's light that comes in with it */
const GLASS = { night: new Color(0x0a1226), day: new Color(0xb8d4ff), dim: 0.5, bright: 1.5 };
const SKY = { night: 0.75, day: 1.7 };
/** how far past a wall's inner face the eye stands before it's cut away (m) */
const OUTSIDE = 0.05;
/** the dais's steps as the floor's heights: the grid's cell (m) */
const CELL = 0.2;

/** The floor's heights: the dais's two steps, level elsewhere. */
function reliefOf(): Room['relief'] {
  const half = INSIDE.x + 1;
  const n = Math.round((half * 2) / CELL) + 1;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = Math.abs(i * CELL - half), z = j * CELL - half;
      heights[j * n + i] = DAIS.edges.filter((edge, k) => z < edge && x < DAIS.half - k * 0.5).length * DAIS.step;
    }
  }
  return { half, cell: CELL, n, heights, dais: false };
}

/** The keep's inside built into `group`. */
export function* buildKeep(group: Node): Generator<void, Room, undefined> {
  const mats = castleMats();
  const obstacles: Obstacle[] = [];
  const updaters: Updater[] = [];
  const shell = buildShell(group, mats);
  yield;
  yield* furnish({ group, mats, obstacles, updaters }, shell);
  yield;
  const beasts = new Node();
  beasts.name = 'keep beasts';
  group.add(beasts);
  const hound = buildHound(beasts, obstacles);
  keepApart(beasts);
  const wall = new Wall('village', Math.hypot(INSIDE.x + 1, INSIDE.z + 1));
  // (the outer walls bound the floor; an inner one is stood round by its own outline, by its hull. What bounds the floor
  // is read by rays from the middle of the hall, so an inner wall among it shut off all the floor it hides from there:
  // half of each side room)
  for (const { geometry, at, name, inner } of shell.solids) {
    const hull = inner ? hullOf(geometry) : null;
    wall.addGeometry(hull?.geometry ?? geometry, at, false, 'wall', hull?.planes, name);
  }
  wall.seal();
  yield;
  const company = new Company({ group, mats, obstacles });

  const shown: Record<Side, boolean> = { north: true, south: true, west: true, east: true };
  let roofed = true;
  const showSide = (side: Side, on: boolean): void => {
    shown[side] = on;
    shell.sides[side].visible = on;
  };
  const showRoof = (on: boolean): void => {
    roofed = on;
    shell.ceiling.visible = on;
    for (const node of Object.values(shell.inner)) node.visible = on;
  };
  const lookNow = (): BiomeLook => {
    const day = dayness(hourNow());
    shell.glass.emissive.lerpColors(GLASS.night, GLASS.day, day);
    shell.glass.emissiveIntensity = Maths.lerp(GLASS.dim, GLASS.bright, day);
    return {
      ...ROOM_LOOK, fog: { color: ROOM_LOOK.background, near: 34, far: 70 },
      hemi: { ...ROOM_LOOK.hemi, intensity: Maths.lerp(SKY.night, SKY.day, day) },
    };
  };
  return {
    id: 'castleKeep', group, wall, obstacles, seats: [],
    get look() { return lookNow(); },
    byHour: 'windows',
    relief: reliefOf(),
    update(dt, t) {
      for (const update of updaters) update(dt, t);
      hound.update(dt, t, company.update(dt, t));
    },
    cutAway(eye: Vec3, close?: boolean) {
      const outside: Record<Side, boolean> = {
        north: -eye.z > INSIDE.z + OUTSIDE, south: eye.z > INSIDE.z + OUTSIDE,
        west: -eye.x > INSIDE.x + OUTSIDE, east: eye.x > INSIDE.x + OUTSIDE,
      };
      for (const side of SIDES) if (shown[side] === outside[side]) showSide(side, !outside[side]);
      const roof = !!close && eye.y < HALL.high;
      if (roof !== roofed) showRoof(roof);
    },
    cutNow: () => [...SIDES.filter((side) => !shown[side]), ...(roofed ? [] : ['ceiling'])],
    ghostNow: () => [],
    showSide() {},
    showAll() {
      for (const side of SIDES) showSide(side, true);
      showRoof(true);
    },
    seatFolk: () => company.seating(KEEP_HANDS, KEEP_FOLK),
  };
}
