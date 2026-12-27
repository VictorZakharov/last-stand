// `lab villagelife --only ladder`: a watchtower's ladder climbed by each hero in each view, watched frame by frame.
// Said: whether he's drawn whole (Victor's review of #1693: "only his robe's skirt and his hands"), how far his hands
// are from their rungs and how far a held foot slides, whether his body keeps facing the ladder and the view
// through his
// eyes its limits as the mouse is turned right round, whether his archer is there before he can be talked to, and what
// E takes on the platform wherever he aims. Each has its canary.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { aboard, fromTower, ladderId, POST, TOWER, type Tower } from '../../../src/data/watchtowers';
import { CLIMB, holdsAt } from '../../../src/entities/ladderClimb';
import { fistAxisLocal } from '../../../src/entities/models/hands';
import { measureBody, ROM, type RangeName } from '../../../src/entities/models/anatomy';
import { climbing, climbNow, ladderPlant, watchmanNow } from '../../../src/game/watchtowers';
import { goUse, objectNear, villageObject } from '../../../src/game/village';
import { cameraYaw, faceCamera, lookBy, type ViewMode } from '../../../src/core/renderer';
import { project } from '../../../src/ui/floaters';
import type { Node } from './sceneApi.ts';
import { G } from '../../../src/state';

import { tileOf } from './hallGlow';
import { countedFrame, viewBy } from './villageHallCull';

/** the most a hand may be off its rung, and a held foot slide from where it came down (m) */
const GRIP_OFF = 0.05, FOOT_SLIDES = 0.03;
/** how far his body may face off the ladder, and the view through his eyes turn from it (rad: its limit is 1.05) */
const BODY_OFF = 0.03, VIEW_OFF = 1.07;
/** the frames looked at for whether he's drawn, along a climb, and pictured */
const LOOKED_AT = [70, 150, 230, 300];
const CLIMB_WITHIN = 560;
/** the least of a box round his head or chest that must change as he's hidden (its share of pixels) */
const DRAWN = 0.2;
/** how near the crosshair the archer may be drawn and still be what it's on (css px) */
const ON_HIM = 170;

/** Evidence and failures from following a hero up a watchtower. */
export interface ClimbWatched { problems: string[]; lines: string[]; moments: Pictured[] }

const wrapped = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** The share of the pixels in a box round `at` (the world) which `who` is drawn over:
 * the frame with him and without. */
function drawnAt(lab: Lab, who: Node, points: Vec3[]): number[] {
  const { canvas: shown } = countedFrame(lab);
  who.visible = false;
  const { canvas: gone } = countedFrame(lab);
  who.visible = true;
  countedFrame(lab);
  return points.map((point) => {
    const { x, y } = project(point.x, point.y, point.z);
    const cx = Math.round((x / innerWidth) * shown.width);
    const cy = shown.height - Math.round((y / innerHeight) * shown.height);
    let changed = 0;
    let all = 0;
    for (let dy = -6; dy <= 6; dy++) {
      for (let dx = -6; dx <= 6; dx++) {
        if (cx + dx < 0 || cy + dy < 0 || cx + dx >= shown.width || cy + dy >= shown.height) continue;
        const i = ((cy + dy) * shown.width + cx + dx) * 4;
        all++;
        const by = [0, 1, 2].map((c) => Math.abs(shown.pixels[i + c] - gone.pixels[i + c]));
        if (Math.max(...by) > 0.01) changed++;
      }
    }
    return all ? changed / all : 0;
  });
}

/** The camera put close under him, looking up at him, the ground out of the frame (as Victor's picture has it). */
function lookUpAt(tower: Tower, at: Vec3): void {
  const [x, z] = fromTower(tower, [0.7, TOWER.half + 2.7]);
  G.camera.position.set(x, at.y - 0.7, z);
  G.camera.lookAt(at);
  G.camera.updateMatrixWorld(true);
}

/** One way along the ladder in one view, watched: `label` names it. */
async function watched(lab: Lab, tower: Tower, down: boolean, view: ViewMode, label: string, canary: boolean,
  out: ClimbWatched): Promise<void> {
  const model = G.player.model, joints = model.joints!, hands = model.hands!;
  const stood = new Map<string, Vec3>();
  const way = tower.turn + Math.PI, point = new Vec3();
  const gripped: { off: number; says: string }[] = [];
  const extremes = new Map<string, { excess: number; at: number; angle: number }>();
  let grip = 0, slide = 0, body = 0, seen = 0, least = 1, frames = 0;
  goUse(villageObject(ladderId(tower.id, down))!);
  await lab.until(climbing, CLIMB_WITHIN, `${label}: the climb begun`);
  for (; frames < CLIMB_WITHIN && climbing(); frames++) {
    // (the mouse turned right round, all the way along)
    if (view !== 'top') lookBy(frames % 240 < 120 ? 26 : -26, 0);
    await lab.step(1);
    const now = climbNow();
    if (!now) break;
    joints.root.updateMatrixWorld(true);
    const angles = measureBody(joints, { L: hands.L.vis, R: hands.R.vis });
    for (const [key, angle] of Object.entries(angles)) {
      if (!/^(ankle|wrist|hip|forearm)/.test(key)) continue;
      const [min, max] = ROM[key.replace(/[LR]\./, '.') as RangeName];
      const excess = Math.max(min - angle, angle - max);
      if (excess > (extremes.get(key)?.excess ?? 0.25)) extremes.set(key, { excess, at: now.t, angle });
    }
    for (const { name, at, held, radius } of holdsAt(now)) {
      if (!held) {
        stood.delete(name);
        continue;
      }
      if (name === 'handL' || name === 'handR') {
        const hand = name === 'handL' ? hands.L : hands.R;
        hand.vis.localToWorld(fistAxisLocal(hand, radius, point));
        const off = point.distanceTo(at) + (canary ? 0.2 : 0);
        const by = point.clone().sub(at).toArray().map((m) => (m * 100).toFixed(0)).join(' ');
        gripped.push({ off, says: `${name} ${(off * 100).toFixed(1)} cm at ${now.t.toFixed(2)} s (${by})` });
        grip = Math.max(grip, off);
        continue;
      }
      joints[name].getWorldPosition(point);
      const was = stood.get(name);
      if (was) slide = Math.max(slide, was.distanceTo(point));
      else stood.set(name, point.clone());
    }
    const facing = Math.abs(wrapped(G.player.facing - way));
    if (now.t > CLIMB.on && frames > 60) body = Math.max(body, facing);
    if (view === 'first' && frames > 60) seen = Math.max(seen, Math.abs(wrapped(cameraYaw() + Math.PI - way)));
    if (!LOOKED_AT.includes(frames)) continue;
    if (view === 'first') {
      out.moments.push({ label: `${label} ${frames}`, tiles: [tileOf(label, countedFrame(lab).canvas)], notes: [] });
      continue;
    }
    const chest = joints.chest.getWorldPosition(new Vec3()), head = joints.head.getWorldPosition(new Vec3());
    if (view === 'third') lookUpAt(tower, chest);
    const shares = drawnAt(lab, G.player.obj, [chest, head]);
    // (from above he may be under the roof or the platform, which fade by what covers him: read, not judged)
    if (view === 'third') least = Math.min(least, ...shares);
    out.moments.push({ label: `${label} ${frames}`, tiles: [tileOf(label, countedFrame(lab).canvas)], notes: [] });
  }
  const worst = gripped.filter(({ off }) => off > GRIP_OFF);
  for (const [key, { angle, at }] of extremes) {
    out.problems.push(`${label}: ${key} ${angle.toFixed(1)} deg at ${at.toFixed(3)}s`);
  }
  if (!gripped.length) out.problems.push(`${label}: no closed grip measured`);
  if (worst.length) {
    const some = worst.filter((_, k) => k % Math.ceil(worst.length / 8) === 0).map(({ says }) => says).join(', ');
    out.lines.push(`${label}: off its rung in ${worst.length} of ${gripped.length} readings: ${some}`);
  }
  const say = (what: string): void => { out.problems.push(`villagelife: ${label}: ${what}`); };
  if (climbing()) say('the climb never ends');
  if (view === 'third' && least < DRAWN)
    say(`his chest or his head isn't drawn (${(least * 100).toFixed(0)}% of where it is)`);
  if (grip > GRIP_OFF) say(`a hand is ${(grip * 100).toFixed(1)} cm off its rung`);
  if (slide > FOOT_SLIDES) say(`a foot slides ${(slide * 100).toFixed(1)} cm on its rung`);
  if (body > BODY_OFF) say(`his body turns ${(body * 57.3).toFixed(0)} degrees off the ladder`);
  if (seen > VIEW_OFF) say(`the view through his eyes turns ${(seen * 57.3).toFixed(0)} degrees off the ladder`);
  out.lines.push(`${label}: ${(frames / 60).toFixed(1)} s, `
    + `a hand ${(grip * 100).toFixed(1)} cm off its rung at most, a held `
    + `foot slides ${(slide * 100).toFixed(1)} cm, his body ${(body * 57.3).toFixed(1)} degrees off the ladder`
    + (view === 'first' ? `, the view ${(seen * 57.3).toFixed(0)}` : '')
    + (view === 'third' ? `, drawn over ${(least * 100).toFixed(0)}% of his chest and head at least` : ''));
}

/** What E takes on `tower`'s platform as he aims round it: the archer only while aimed at, else the ladder down. */
async function aimedRound(lab: Lab, tower: Tower, view: ViewMode, label: string, out: ClimbWatched): Promise<void> {
  const say = (what: string): void => { out.problems.push(`villagelife: ${label}: ${what}`); };
  const down = ladderId(tower.id, true);
  const [ax, az] = fromTower(tower, POST), archer = new Vec3(ax, TOWER.top + 1.2, az);
  const taken: string[] = [];
  const reads = async (where: string, wanted: string): Promise<void> => {
    await lab.step(3);
    const id = objectNear()?.id ?? 'nothing';
    taken.push(`${where} ${id === down ? 'ladder' : id === tower.id ? 'archer' : id}`);
    if (id !== wanted) say(`aimed ${where}, E takes ${id}, not ${wanted}`);
  };
  if (view === 'top') {
    // (the lab puts the mouse over `lab.aim` before every frame, wherever a measure had set it)
    const kept = lab.aim.clone();
    const over = async (beside: number): Promise<void> => {
      const right = new Vec3(1, 0, 0).applyQuaternion(G.camera.quaternion);
      lab.aim.copy(archer).addScaledVector(right, beside);
      await lab.step(12);
    };
    await lab.step(60);
    await over(0);
    await reads('at the archer', tower.id);
    for (const beside of [-3, -1.2, 1.2, 3]) {
      await over(beside);
      await reads(`${beside} m beside him`, down);
    }
    lab.aim.copy(kept);
  } else {
    const p = G.player.pos, to = Math.atan2(ax - p.x, az - p.z);
    faceCamera(to);
    await lab.step(3);
    // (over the shoulder the crosshair isn't on the line from him: brought onto the archer by the eye)
    for (let k = 0; k < 6; k++) {
      faceCamera(Math.atan2(ax - G.camera.position.x, az - G.camera.position.z));
      await lab.step(2);
    }
    await reads('at the archer', tower.id);
    for (const off of [0.8, 1.6, 2.4, 3.14, -2.4, -1.6, -0.8]) {
      faceCamera(to + off);
      await lab.step(3);
      // (over his shoulder the crosshair may lie on the archer still, however he's turned)
      if (Math.abs(project(archer.x, archer.y, archer.z).x - innerWidth / 2) < ON_HIM) continue;
      await reads(`${Math.round(off * 57.3)} degrees off him`, down);
    }
  }
  out.lines.push(`${label}: E takes: ${taken.join(', ')}`);
}

/** The ladder of `tower` climbed up and down in each of `views` by the hero as he is. */
export async function ladderWatched(lab: Lab, tower: Tower, views: readonly ViewMode[],
  canary: boolean): Promise<ClimbWatched> {
  const out: ClimbWatched = { problems: [], lines: [], moments: [] };
  ladderPlant.viewTurnsBody = canary;
  try {
    for (const view of views) {
      const label = `${G.player.cls.id} ${tower.id} ${view}`;
      const [x, z] = fromTower(tower, [0.7, TOWER.half + 2.4]);
      G.player.place(new Vec3(x, 0, z), tower.turn);
      await viewBy(lab, view);
      // (looking away from the ladder as he takes it)
      faceCamera(tower.turn + 0.4);
      await lab.step(4);
      await watched(lab, tower, false, view, `${label} up`, canary, out);
      await lab.step(20);
      if (aboard.tower !== tower.id) {
        out.problems.push(`villagelife: ${label}: he isn't up the tower after his climb`);
        continue;
      }
      const live = watchmanNow();
      if (!live) out.problems.push(`villagelife: ${label}: no archer stands there`);
      else if (view === 'third') {
        const chest = live.model.joints!.chest.getWorldPosition(new Vec3());
        const [ex, ez] = fromTower(tower, [0.9, 0.9]);
        G.camera.position.set(ex, TOWER.top + 1.6, ez);
        G.camera.lookAt(chest);
        G.camera.updateMatrixWorld(true);
        G.player.obj.visible = false;
        const [share] = drawnAt(lab, live.obj, [chest]);
        if (share < DRAWN) out.problems.push(`villagelife: ${label}: the archer isn't drawn`);
        out.lines.push(`${label}: the archer drawn over ${(share * 100).toFixed(0)}% of his chest`);
        out.moments.push({ label: `${label} archer`, tiles: [tileOf(label, countedFrame(lab).canvas)], notes: [] });
        G.player.obj.visible = true;
      }
      await aimedRound(lab, tower, view, label, out);
      faceCamera(tower.turn);
      await lab.step(4);
      await watched(lab, tower, true, view, `${label} down`, canary, out);
      await lab.step(10);
      if (aboard.tower) out.problems.push(`villagelife: ${label}: he's still up the tower after climbing down`);
    }
  } finally {
    ladderPlant.viewTurnsBody = false;
  }
  return out;
}
