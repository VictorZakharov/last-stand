// `lab trialtunnel`: the camera kept inside the Trials' tunnel while he's in it (`keepEyeInTunnel` in
// `src/world/trials/tunnel.ts`, the room's `keepEye`, run last by `updateCamera`; from Kenneth: "the view in the
// tunnel, I can still see under it... just dont let the cam go out of the tunnel... cant zoom out of it, only for
// tunnel"). He's stood at stands all along it, from where he arrives to its mouth, and at each the camera is tried
// every way round, in every view: from above zoomed as far out as the wheel takes it, over the shoulder with the boom
// at its longest and the view pitched to its lowest and its highest, through the eyes. Where the eye stands is read
// against the tunnel's rock as a body meets it (`TUNNEL_BOUNDS`: boxes a little inside the rock as drawn), its floor
// and its roof's top, never against the keep's own arch: an eye in the rock, under the floor, over the roof or out of
// the mouth into the chamber is a problem. Past the mouth, in the chamber, the camera is as it was: the boom left at
// its longest there must reach out past where the tunnel's keep would stop it. The worst views are pictured. Its
// canary takes the room's keep away (`keepEye`), which must leave eyes outside: pictured so, the before.
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { faceCamera, lookBy, settleCamera, zoomBy, type ViewMode } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { acceptTrials, trialsOf } from '../../../src/game/trialsQuest';
import { insideOf } from '../../../src/data/houses';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';
import { TUNNEL, TUNNEL_BOUNDS } from '../../../src/world/trials/shape';
import type { Room } from '../../../src/world/rooms';

/** `lab trialtunnel`'s options: `--canary` takes the room's keep away. */
export interface TrialTunnelOptions { canary: boolean }

/** A stand along the tunnel: its name, where he stands (x, z) and the way along it he faces. */
interface Stand { name: string; at: readonly [number, number]; facing: number }

/** A way the camera is tried: its view, the pitch asked of it (`lookBy`'s y, past either end), and its name. */
interface Try { view: ViewMode; pitch: number; name: string }

/** Where an eye stood and what was wrong with it. */
interface Eye { stand: string; tried: string; yaw: number; at: Vec3; wrong: string }

/** the frames a stand, a view and a turn settle for (the boom springs out over about a second) */
const SETTLE = 20, TURN_FRAMES = 40;
/** the ways round the camera is turned at each stand */
const YAWS = 16;
/** the wheel's notches out, far past the zoom's and the boom's longest */
const ZOOM_OUT = 30;
/** the look's pitch asked, far past either end of a view's range */
const PITCH = 4000;
/** the roof's top over the floor at its highest (m: tunnel.ts' `top`, the arch's 3.5 m and its mouth's flare) */
const ROOF_TOP = TUNNEL.rise + TUNNEL.high + 1.6;
/** how far under the floor an eye may stand and still be over it (m: the floor's height read at a step's nose) */
const UNDER_SLACK = 0.05;
/** where the tunnel's mouth opens into the chamber (z): an eye short of it is out in the chamber */
const MOUTH_OUT = TUNNEL.mouth - 0.6;
/** past the passage's end in the mist over the stair up (x): the body is kept off the stair at `TUNNEL.end`, but the
 *  passage runs on up it (tunnel.ts' `CRACK_TO`, some 12.3 m west) */
const PASSAGE_END = -12.5;
/** a stand in the chamber, before the mouth, facing into it: the boom there must reach past the tunnel's keep */
const CHAMBER_STAND: Stand = { name: 'in the chamber before the mouth', at: [0, TUNNEL.mouth - 3], facing: 0 };
/** how long the boom must be there at the least (m): the keep held it to the passage's 1.3 m half width */
const CHAMBER_BOOM = 3;

/** The stands, from where he arrives at the old stair, along the west leg, round the bend, down the steps, to the
 *  mouth: each faced both ways along the tunnel by the turns. */
function stands(): Stand[] {
  const enter = insideOf('trials');
  return [
    { name: 'where he arrives', at: [enter.x, enter.z], facing: enter.facing },
    { name: 'the west leg', at: [-3.4, TUNNEL.stairs[1] + 2], facing: Math.PI / 2 },
    { name: 'round the bend', at: [-1.2, 21.4], facing: Math.PI * 0.75 },
    { name: 'the steps\' head', at: [0, TUNNEL.stairs[1] + 0.3], facing: Math.PI },
    { name: 'half down the steps', at: [0.4, (TUNNEL.stairs[0] + TUNNEL.stairs[1]) / 2], facing: Math.PI },
    { name: 'at the mouth', at: [0, TUNNEL.mouth + 0.5], facing: Math.PI },
  ];
}

/** The ways tried: from above, zoomed out; over the shoulder pitched to its lowest and its highest; through the eyes. */
const TRIES: readonly Try[] = [
  { view: 'top', pitch: 0, name: 'from above, zoomed out' },
  { view: 'third', pitch: -PITCH, name: 'over the shoulder, boom out, pitched lowest' },
  { view: 'third', pitch: PITCH, name: 'over the shoulder, boom out, pitched highest' },
  { view: 'first', pitch: -PITCH, name: 'through the eyes, pitched lowest' },
];

/** Whether (x, z) is in a box turned `turn` about its middle (x0, z0, x1, z1). */
function inBox(x: number, z: number, [x0, z0, x1, z1]: readonly number[], turn = 0): boolean {
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, c = Math.cos(turn), s = Math.sin(turn);
  const dx = x - mx, dz = z - mz;
  const u = dx * c - dz * s, v = dx * s + dz * c;
  return Math.abs(u) < (x1 - x0) / 2 && Math.abs(v) < (z1 - z0) / 2;
}

/** What's wrong with an eye at `p` for one kept in the tunnel, or null: in its rock, under its floor, over its roof,
 *  out of its mouth. */
function eyeWrong(p: Vec3): string | null {
  if (p.z < MOUTH_OUT) return 'out of the mouth, in the chamber';
  if (p.x < PASSAGE_END) return "past the passage's end";
  // (the last box is the rubble a body stops at, at the stair up's foot, not rock: the passage goes on up the stair)
  const rock = TUNNEL_BOUNDS.boxes.slice(0, -1).some((box) => inBox(p.x, p.z, box));
  const c = TUNNEL_BOUNDS.corner, inner = TUNNEL_BOUNDS.inner;
  const corner = inBox(p.x, p.z, [c.x - c.half, c.z - c.half, c.x + c.half, c.z + c.half], Math.PI / 4);
  const post = Math.hypot(p.x - inner.x, p.z - inner.z) < inner.r;
  if (rock || corner || post) return 'in the rock beside the passage';
  if (p.y < groundHeight(p.x, p.z) - UNDER_SLACK) return 'under the floor';
  if (p.y > ROOF_TOP) return 'over the roof';
  return null;
}

/** Down the crack into the chamber, the quest taken up for it. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false });
  acceptTrials();
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialtunnel: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** The camera at a stand tried one way, turned to `yaw` about him: where its eye settled. */
async function triedAt(lab: Lab, at: Stand, tried: Try, yaw: number): Promise<Vec3> {
  faceCamera(yaw);
  settleCamera(G.player.pos);
  zoomBy(ZOOM_OUT);
  lookBy(0, tried.pitch);
  await lab.step(TURN_FRAMES);
  return G.camera.position.clone();
}

/** Every stand tried every way: the eyes found wrong, and how many were read. */
async function eyesAlong(lab: Lab): Promise<{ wrong: Eye[]; read: number }> {
  const wrong: Eye[] = [];
  let read = 0;
  for (const tried of TRIES) {
    await viewAs(lab, tried.view);
    for (const at of stands()) {
      await stand(lab, at.at, at.facing);
      for (let k = 0; k < YAWS; k++) {
        const yaw = at.facing + (k / YAWS) * Math.PI * 2;
        const eye = await triedAt(lab, at, tried, yaw);
        read++;
        const why = eyeWrong(eye);
        if (why) wrong.push({ stand: at.name, tried: tried.name, yaw, at: eye, wrong: why });
      }
    }
  }
  return { wrong, read };
}

/** The boom over his shoulder in the chamber before the mouth, at its longest, looking back at the tunnel's front:
 *  how far the eye stands from his shoulder (m). */
async function chamberBoom(lab: Lab): Promise<number> {
  await viewAs(lab, 'third');
  await stand(lab, CHAMBER_STAND.at, CHAMBER_STAND.facing);
  const eye = await triedAt(lab, CHAMBER_STAND, { view: 'third', pitch: 0, name: '' }, Math.PI);
  const p = G.player.pos;
  return Math.hypot(eye.x - p.x, eye.z - p.z);
}

/** The views Kenneth's picture showed, pictured: over the shoulder pitched lowest, turned square across the passage
 *  at the steps and the bend; and from above zoomed out, across the steps and along them behind him. */
async function pictured(lab: Lab, label: string): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  const bend = stands()[2], steps = stands()[4];
  for (const [view, pitch, at, turn, name] of [
    ['third', -PITCH, steps, Math.PI / 2, 'over the shoulder, pitched lowest, across the steps'],
    ['third', -PITCH, bend, Math.PI / 2, 'over the shoulder, pitched lowest, at the bend'],
    ['top', 0, steps, Math.PI / 2, 'from above, zoomed out, across the steps'],
    ['top', 0, steps, Math.PI, 'from above, zoomed out, along the steps behind him'],
  ] as const) {
    await viewAs(lab, view);
    await stand(lab, at.at, at.facing);
    await triedAt(lab, at, { view, pitch, name }, at.facing + turn);
    const where = `${at === bend ? 'bend' : 'steps'}${turn === Math.PI ? '-along' : ''}`;
    shots.push(await lab.screen(`trialtunnel-${label}-${view}-${where}`, [`${name} (${label})`]));
  }
  return shots;
}

/** An eye's line: where it stood, which way, and what's wrong with it. */
function eyeLine(eye: Eye): string {
  const at = `(${eye.at.x.toFixed(2)}, ${eye.at.y.toFixed(2)}, ${eye.at.z.toFixed(2)})`;
  return `${eye.stand}, ${eye.tried}, turned ${Math.round((eye.yaw * 180) / Math.PI) % 360} degrees: ${at} ${eye.wrong}`;
}

/** The camera tried every way along the tunnel, kept inside it; the chamber's own past the mouth. */
export async function trialTunnel(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  await toVillage(lab);
  const room: Room | undefined = G.arena.rooms?.trials;
  if (!room) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const keep = room.keepEye;
  if (options.canary) room.keepEye = undefined;
  try {
    await intoChamber(lab);
    const { wrong, read } = await eyesAlong(lab);
    lines.push(`${read} eyes read along the tunnel (${stands().length} stands, ${YAWS} turns, ${TRIES.length} ways)`);
    lines.push(`${wrong.length} outside it`);
    for (const eye of wrong.slice(0, 12)) lines.push(`  ${eyeLine(eye)}`);
    if (options.canary) {
      if (!wrong.length) problems.push('canary: with the keep taken away, no eye stood outside the tunnel');
      else lines.push('canary caught: with the keep taken away, eyes stood outside the tunnel');
    } else if (wrong.length) problems.push(`${wrong.length} of ${read} eyes stood outside the tunnel`);
    const boom = await chamberBoom(lab);
    lines.push(`in the chamber before the mouth the boom reaches ${boom.toFixed(2)} m (the chamber's own)`);
    if (boom < CHAMBER_BOOM) problems.push(`in the chamber the boom reached ${boom.toFixed(2)} m, under ${CHAMBER_BOOM}`);
    moments.push(...(await pictured(lab, options.canary ? 'before' : 'after')));
  } finally {
    room.keepEye = keep;
    await toVillage(lab);
  }
  return { text: lines.join('\n'), problems, moments };
}
