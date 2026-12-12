// tools/lab `emotes`: each village emote (data/emotes.ts, #993) played by the hero the lab was set up as, a frame at a
// time, and read as a person's body is judged: every joint of the arms, trunk and neck within a body's ranges
// (`measureBody` against `ROM`, models/anatomy.ts), the arms out of the head and trunk (`overlaps`), no joint turning
// faster from one frame to the next than a person's does (a pose that snaps is a dislocation on screen), and the
// state itself reached (the wave's hand up beside his head, the cheer's both over it, the clap's palms meeting).
// From the owner on the first poses (#1374): "almost all emotes are broken, first two look like a dislocated shoulder".
// The canary plants a fault each reading must catch: an elbow bent far past its end, an arm driven through his chest,
// and a shoulder turned 70 degrees in one frame.
import { bodyShape, breaches, measureBody, overlaps } from '../../../src/entities/models/anatomy';
import { EMOTES, type EmoteId } from '../../../src/data/emotes';
import { playEmote, stopEmote } from '../../../src/game/emotes';
import { G } from '../../../src/state';
import { Quat, Vec3, type Node } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report, ViewName } from './lab';

/** What `lab emotes` takes. */
export interface EmotesOptions {
  fixture?: Fixture;
  /** the emotes tried, by id (every one but the sit by default) */
  emotes?: string[];
  /** a sheet of each emote's moments from the front and the game's camera */
  pictures?: boolean;
  canary?: boolean;
}

/** how long each emote is followed (s) and the frames it takes to read: the arms are in it after `EMOTE.ease` */
const FOLLOW = 2.4;
const FPS = 60;
/** the angles read beyond a range by more than this (degrees) are a breach: the solver's own tolerance */
const RANGE_SLACK = 5;
/** an arm into his body by more than this (m) is a fault: a hand's thickness of the palms' meeting is not */
const OVERLAP_MOST = 0.02;
/** the most a joint of his arm, back or neck turns in one frame (degrees at 60 frames a second): a person's fastest
 *  swing is some 700 degrees a second; past this it's a snap */
const TURN_MOST = 14;
/** the joints judged for ranges and turns */
const JUDGED = /shoulder|elbow|wrist|forearm|spine|neck/;
const ARM_JOINTS = ['shoulderL', 'elbowL', 'shoulderR', 'elbowR', 'spine', 'chest', 'neck', 'head'] as const;
const PICTURE_VIEWS: ViewName[] = ['front', 'third'];
const PICTURE_AT = [0.6, 1.4];

const _a = new Vec3(), _b = new Vec3(), _c = new Vec3();

/** The angle (degrees) between two joint turns. */
function between(a: Quat, b: Quat): number {
  return (2 * Math.acos(Math.min(1, Math.abs(a.dot(b)))) * 180) / Math.PI;
}

/** A fault planted in the frame being read, undone by the function it returns. */
function plant(lab: Lab, kind: 'elbow' | 'chest' | 'snap'): () => void {
  const j = lab.joints;
  const joint: Node = kind === 'elbow' ? j.elbowR : j.shoulderR;
  const was = joint.quaternion.clone();
  if (kind === 'elbow') joint.rotateX(-2.6);
  else if (kind === 'snap') joint.rotateZ(1.2);
  else {
    // (the arm swung forward and across: its forearm driven in through his chest)
    joint.rotateX(1.5);
  }
  j.root.updateMatrixWorld(true);
  return () => {
    joint.quaternion.copy(was);
    j.root.updateMatrixWorld(true);
  };
}

/** What each emote must have reached by `at` s, as the state it names (his hand and head in the world). */
function reached(lab: Lab, id: EmoteId): string | null {
  const j = lab.joints;
  j.root.updateMatrixWorld(true);
  j.handR.getWorldPosition(_a);
  j.handL.getWorldPosition(_b);
  j.head.getWorldPosition(_c);
  const head = _c.y;
  if (id === 'wave') return _a.y > head - 0.25 ? null : `his right hand is ${(head - _a.y).toFixed(2)} m below his head`;
  if (id === 'cheer') return _a.y > head && _b.y > head ? null : 'a fist is not over his head';
  if (id === 'clap') return _a.distanceTo(_b) < 0.45 ? null : `his hands are ${_a.distanceTo(_b).toFixed(2)} m apart`;
  return null;
}

/** Plays each emote for `FOLLOW` s a frame at a time, reading every frame; pictures some. */
export default async function emotes(lab: Lab, options: EmotesOptions): Promise<Report> {
  await lab.setup(options.fixture ?? {});
  const wanted = EMOTES.filter((e) => e.id !== 'sit' && (!options.emotes || options.emotes.includes(e.id)));
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const mode = G.mode;
  G.mode = 'menu' as typeof G.mode;
  try {
    for (const e of wanted) {
      stopEmote();
      await lab.step(40);
      if (!playEmote(e.id)) { problems.push(`${e.id}: never began`); continue; }
      const worst = { range: 0, name: '', overlap: 0, limb: '', turn: 0, joint: '' };
      const was = new Map<string, Quat>();
      let reachedWhy: string | null = 'never read';
      const frames = Math.round(FOLLOW * FPS);
      for (let frame = 0; frame < frames; frame++) {
        await lab.step(1);
        const j = lab.joints;
        j.root.updateMatrixWorld(true);
        for (const name of ARM_JOINTS) {
          const turn = was.has(name) ? between(was.get(name)!, j[name].quaternion) : 0;
          if (turn > worst.turn) Object.assign(worst, { turn, joint: name });
          was.set(name, new Quat().copy(j[name].quaternion));
        }
        const hands = lab.model.hands ? { L: lab.model.hands.L.vis, R: lab.model.hands.R.vis } : undefined;
        for (const b of breaches(measureBody(j, hands), RANGE_SLACK)) {
          if (JUDGED.test(b.name) && b.by > worst.range) Object.assign(worst, { range: b.by, name: b.name });
        }
        for (const o of overlaps(bodyShape(j, hands), 0)) {
          if (o.depth > worst.overlap) Object.assign(worst, { overlap: o.depth, limb: `${o.limb}/${o.solid}` });
        }
        const at = (frame + 1) / FPS;
        if (at > 1.2 && at < 1.3) reachedWhy = reached(lab, e.id);
        if (options.pictures && PICTURE_AT.some((t) => Math.abs(at - t) < 0.5 / FPS)) {
          moments.push(lab.picture(`${e.id} ${at.toFixed(1)}s`, PICTURE_VIEWS, [], { focus: 'chest', distance: 3.4 }));
        }
      }
      lines.push(`${e.id}: range ${worst.range.toFixed(1)} deg past${worst.name ? ` (${worst.name})` : ''}, `
        + `overlap ${(worst.overlap * 100).toFixed(1)} cm${worst.limb ? ` (${worst.limb})` : ''}, `
        + `fastest turn ${worst.turn.toFixed(1)} deg/frame (${worst.joint || 'none'})`);
      if (worst.range > 0) problems.push(`${e.id}: ${worst.name} ${worst.range.toFixed(0)} degrees past its range`);
      if (worst.overlap > OVERLAP_MOST) problems.push(`${e.id}: ${worst.limb} ${(worst.overlap * 100).toFixed(1)} cm in`);
      if (worst.turn > TURN_MOST) problems.push(`${e.id}: ${worst.joint} turned ${worst.turn.toFixed(0)} degrees in a frame`);
      if (reachedWhy && reachedWhy !== 'never read') problems.push(`${e.id}: ${reachedWhy}`);
      if (e.lasts === undefined) stopEmote();
    }
    if (options.canary) problems.push(...await canary(lab));
  } finally {
    stopEmote();
    G.mode = mode;
  }
  return { text: [`${lab.player.cls.id}`, ...lines].join('\n'), problems, moments };
}

/** Each planted fault read once, in the middle of a wave: a reading that misses its plant is a problem. */
async function canary(lab: Lab): Promise<string[]> {
  const missed: string[] = [];
  stopEmote();
  await lab.step(40);
  playEmote('wave');
  await lab.step(90);
  const j = lab.joints;
  const hands = lab.model.hands ? { L: lab.model.hands.L.vis, R: lab.model.hands.R.vis } : undefined;
  const before = new Quat().copy(j.shoulderR.quaternion);
  const undo = plant(lab, 'elbow');
  const range = breaches(measureBody(j, hands), RANGE_SLACK).some((b) => /elbow/.test(b.name));
  undo();
  if (!range) missed.push('canary: an elbow bent 150 degrees past its end was not read as out of range');
  const undoChest = plant(lab, 'chest');
  const inside = overlaps(bodyShape(j, hands), 0).some((o) => o.depth > OVERLAP_MOST);
  undoChest();
  if (!inside) missed.push('canary: a forearm driven through his chest was not read as an overlap');
  const undoSnap = plant(lab, 'snap');
  const turned = between(before, j.shoulderR.quaternion) > TURN_MOST;
  undoSnap();
  if (!turned) missed.push('canary: a shoulder turned 70 degrees in a frame was not read as a snap');
  stopEmote();
  return missed;
}
