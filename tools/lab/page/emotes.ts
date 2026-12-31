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
import { emotePlaying, playEmote, stopEmote } from '../../../src/game/emotes';
import { G } from '../../../src/state';
import { boundsOf, Mesh, Quat, Vec3, type Node } from './sceneApi.ts';
import { groundHeight } from '../../../src/world/ground';
import { closedFists, IntoBody } from './sit';
import { putsBy } from './sitHung';
import type { Fixture, Lab, Pictured, Report, ViewName } from './lab';

/** Check the drawn surface at both ends. One low tip can hide a floating hilt. */
function swordContact(item: Node, lines: string[], problems: string[]): void {
  const point = new Vec3(),
    local = new Vec3();
  let near = Infinity,
    far = Infinity;
  item.updateWorldMatrix(true, true);
  item.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const gap = point.y - groundHeight(point.x, point.z);
      if (item.worldToLocal(local.copy(point)).y < 0.4) near = Math.min(near, gap);
      else far = Math.min(far, gap);
    }
  });
  const note = `${item.name} floor gaps: hilt ${(near * 1000).toFixed(1)} mm, blade ${(far * 1000).toFixed(1)} mm`;
  lines.push(note);
  if (Math.max(Math.abs(near), Math.abs(far)) > 0.003) problems.push(note);
}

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
const DANCE_JOINTS = [...ARM_JOINTS, 'hips', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'] as const;
const PICTURE_VIEWS: ViewName[] = ['front', 'right', 'third'];
const PICTURE_AT = {
  wave: [0.6, 1.4],
  cheer: [0.6, 1.4],
  clap: [0.55, 0.8, 3.2, 3.3, 3.4, 3.55],
  dance: [0.75, 1.25],
  sit: [],
};

const _a = new Vec3(),
  _b = new Vec3(),
  _c = new Vec3();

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
    const centre = new Vec3(0, j.P.torsoL * 0.12, 0);
    joint.quaternion.setFromUnitVectors(new Vec3(0, -1, 0), centre.sub(joint.position).normalize());
  }
  j.root.updateMatrixWorld(true);
  return () => {
    joint.quaternion.copy(was);
    j.root.updateMatrixWorld(true);
  };
}

/** Whether anything of `piece` is drawn. */
function drawsAnything(piece: Node): boolean {
  let drawn = false;
  piece.traverseVisible(object => {
    drawn ||= (object as Mesh).isMesh === true;
  });
  return drawn && piece.visible;
}

/** Where `node` is on `joint`, and how it's turned there. */
function placedOn(joint: Node, node: Node): { at: Vec3; turn: Quat } {
  const turn = joint.getWorldQuaternion(new Quat()).invert().multiply(node.getWorldQuaternion(new Quat()));
  return { at: joint.worldToLocal(node.getWorldPosition(new Vec3())), turn };
}

/** What each emote must have reached by `at` s, as the state it names (his hand and head in the world). */
function reached(lab: Lab, id: EmoteId): string | null {
  const j = lab.joints;
  j.root.updateMatrixWorld(true);
  j.handR.getWorldPosition(_a);
  j.handL.getWorldPosition(_b);
  j.head.getWorldPosition(_c);
  const head = _c.y;
  if (id === 'wave')
    return _a.y > head - 0.25 ? null : `his right hand is ${(head - _a.y).toFixed(2)} m below his head`;
  if (id === 'cheer') return _a.y > head && _b.y > head ? null : 'a fist is not over his head';
  if (id === 'clap')
    return _a.distanceTo(_b) < 0.45 ? null : `his hands are ${_a.distanceTo(_b).toFixed(2)} m apart`;
  return null;
}

/** Plays each emote for `FOLLOW` s a frame at a time, reading every frame; pictures some. */
export default async function emotes(lab: Lab, options: EmotesOptions): Promise<Report> {
  await lab.setup(options.fixture ?? {});
  const wanted = EMOTES.filter(e => e.id !== 'sit' && (!options.emotes || options.emotes.includes(e.id)));
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const mode = G.mode;
  G.mode = 'menu' as typeof G.mode;
  try {
    for (const e of wanted) {
      stopEmote();
      await lab.step(40);
      const gear = (lab.model.carried ?? []).map(node => ({
        node,
        full: node.scale.length(),
        last: 1,
        min: 1,
        jump: 0,
      }));
      if (!playEmote(e.id)) {
        problems.push(`${e.id}: never began`);
        continue;
      }
      const worst = { range: 0, name: '', overlap: 0, limb: '', turn: 0, joint: '' };
      const was = new Map<string, Quat>();
      let reachedWhy: string | null = 'never read';
      const duration = e.lasts ?? FOLLOW,
        frames = Math.round((duration + 0.65) * FPS);
      let claps = 0,
        together = false,
        low = Infinity,
        high = -Infinity,
        both = 0;
      const light = lab.player.staffLight,
        palm = lab.player.handLight;
      const lit = light && light.intensity > 0;
      let litWhileHidden = 0;
      const feet = [lab.joints.ankleL, lab.joints.ankleR].map(node => ({
        node,
        floor: node.getWorldPosition(new Vec3()),
        top: 0,
      }));
      for (let frame = 0; frame < frames; frame++) {
        if (!e.lasts && frame === Math.round(duration * FPS)) stopEmote();
        await lab.step(1);
        const j = lab.joints;
        j.root.updateMatrixWorld(true);
        for (const name of e.id === 'dance' ? DANCE_JOINTS : ARM_JOINTS) {
          const turn = was.has(name) ? between(was.get(name)!, j[name].quaternion) : 0;
          if (turn > worst.turn) Object.assign(worst, { turn, joint: `${name} at frame ${frame + 1}` });
          was.set(name, new Quat().copy(j[name].quaternion));
        }
        const hands = lab.model.hands ? { L: lab.model.hands.L.vis, R: lab.model.hands.R.vis } : undefined;
        for (const b of breaches(measureBody(j, hands), RANGE_SLACK)) {
          if ((e.id === 'dance' || JUDGED.test(b.name)) && b.by > worst.range)
            Object.assign(worst, { range: b.by, name: b.name });
        }
        for (const o of overlaps(bodyShape(j, hands), 0)) {
          if (o.depth > worst.overlap) Object.assign(worst, { overlap: o.depth, limb: `${o.limb}/${o.solid}` });
        }
        const at = (frame + 1) / FPS;
        for (const g of gear) {
          const ratio = g.node.scale.length() / g.full;
          g.jump = Math.max(g.jump, Math.abs(ratio - g.last));
          g.min = Math.min(g.min, ratio);
          g.last = ratio;
          if (ratio <= 0.0011 && !g.node.userData.strapped && (light?.intensity || palm?.intensity))
            litWhileHidden++;
        }
        if (at >= 0.4 && at < duration && e.id === 'clap') {
          const gap = j.handL.getWorldPosition(_a).distanceTo(j.handR.getWorldPosition(_b));
          if (!together && gap < 0.1) {
            claps++;
            together = true;
          }
          if (gap > 0.22) together = false;
        }
        if (at >= 0.4 && at < duration && e.id === 'dance') {
          const x = j.root.worldToLocal(j.hips.getWorldPosition(_a)).x;
          low = Math.min(low, x);
          high = Math.max(high, x);
          let planted = Infinity;
          for (const f of feet) {
            f.node.getWorldPosition(_a);
            f.top = Math.max(f.top, _a.y - f.floor.y);
            planted = Math.min(planted, _a.distanceTo(f.floor));
          }
          both = Math.max(both, planted);
        }
        if (at > 1.2 && at < 1.3) reachedWhy = reached(lab, e.id);
        if (options.pictures && PICTURE_AT[e.id].some(t => Math.abs(at - t) < 0.5 / FPS)) {
          const full = e.id === 'dance' || at > duration;
          moments.push(
            lab.picture(`${e.id} ${at.toFixed(2)}s`, PICTURE_VIEWS, [], {
              focus: full ? 'hips' : 'chest',
              distance: full ? 5.2 : 4.6,
            })
          );
        }
      }
      if (litWhileHidden) problems.push(`${e.id}: hidden equipment still lights the hero`);
      if (lit && !light.intensity) problems.push(`${e.id}: equipment light never returned`);
      if (
        !gear.length ||
        gear.some(
          g =>
            !(
              (e.id === 'wave' && (g.node.userData.strapped || g.node.userData.bow)
                ? g.min > 0.99
                : g.min < 0.01) &&
              g.jump < 0.18 &&
              Math.abs(g.last - 1) < 0.01
            )
        )
      )
        problems.push(
          `${e.id}: gear failed to stow or return smoothly ` +
          `${gear.map(g => [g.min, g.jump, g.last].map(n => n.toFixed(3)))}`
        );
      if (e.id === 'clap') {
        lines.push(`clap: ${claps} contacts after the hands rise`);
        if (claps !== 7) problems.push('clap: expected seven distinct contacts after entry');
      }
      if (e.id === 'dance') {
        lines.push(
          `dance: hip travel ${(high - low).toFixed(2)}, lifts ${feet.map(f => f.top.toFixed(2))} m, support drift ` +
          `${both.toFixed(3)} m`
        );
        if (high - low < 0.15 || feet.some(f => f.top < 0.08) || both > 0.02)
          problems.push('dance: missed weight shift, lift or plant');
      }
      lines.push(
        `${e.id}: range ${worst.range.toFixed(1)} deg past${worst.name ? ` (${worst.name})` : ''}, ` +
          `overlap ${(worst.overlap * 100).toFixed(1)} cm${worst.limb ? ` (${worst.limb})` : ''}, ` +
          `fastest turn ${worst.turn.toFixed(1)} deg/frame (${worst.joint || 'none'})`
      );
      if (worst.range > 0) problems.push(`${e.id}: ${worst.name} ${worst.range.toFixed(0)} degrees past its range`);
      if (worst.overlap > OVERLAP_MOST)
        problems.push(`${e.id}: ${worst.limb} ${(worst.overlap * 100).toFixed(1)} cm in`);
      if (worst.turn > TURN_MOST)
        problems.push(`${e.id}: ${worst.joint} turned ${worst.turn.toFixed(0)} degrees in a frame`);
      if (reachedWhy) problems.push(`${e.id}: ${reachedWhy}`);
    }
    if (wanted.some(e => e.id === 'cheer')) {
      stopEmote();
      await lab.step(40);
      playEmote('cheer');
      await lab.step(60);
      const raised = () => reached(lab, 'cheer') === null;
      const first = raised();
      playEmote('cheer');
      await lab.step(21);
      const lowered = !raised();
      await lab.step(60);
      if (!first || !lowered || !raised())
        problems.push('cheer: the second cheer did not lower and raise the hands again');
      else lines.push('cheer repeated: hands up, down and up again');
    }
    if (options.canary) problems.push(...(await canary(lab)));
    if (!options.emotes || options.emotes.includes('sit')) {
      stopEmote();
      await lab.step(40);
      const sit = lab.player.sitting;
      const two = !!lab.model.lowerGrip;
      const pickup = !!lab.model.restGear;
      const places = lab.player.cls.id === 'ranger' || lab.player.cls.id === 'mage';
      const follow = async (up: boolean) => {
        const phase = up ? 'getting up' : 'sitting down';
        const into = new IntoBody(phase);
        const gaps = new Map<string, { off: number; frame: number }>();
        const times = places
          ? up
            ? [0.23, 0.37, 0.49, 0.6, 0.78, 0.95]
            : [0.32, 0.5]
          : up
            ? [0.16, 0.32, 0.44, 0.54, 0.64, 0.8]
            : [0.32, 0.6];
        const held = lab.model.carried?.[0],
          prev = new Vec3(),
          prevTurn = new Quat();
        let jump = 0,
          turn = 0,
          worst = 0,
          travel = '';
        await lab.step(two ? (up ? 365 : 300) : 190, up ? f => ({ keys: f === 0 ? ['w'] : [] }) : undefined, f => {
          const pose = sit.pose;
          if ((!two && !places) || !pose) return;
          const stage = places
            ? up
              ? 1 - (pose.w + pose.after) / 2
              : (pose.w + pose.after) / 2
            : up
              ? 1 - pose.before
              : pose.w;
          if (two) into.observe(lab, `${f} at ${stage.toFixed(2)}`);
          if (places && held?.visible) {
            const pos = held.getWorldPosition(_a),
              q = held.getWorldQuaternion(new Quat());
            if (f && pos.distanceTo(prev) > jump) {
              jump = pos.distanceTo(prev);
              worst = f;
              const shoulder = lab.player.cls.id === 'ranger' ? lab.joints.shoulderL : lab.joints.shoulderR;
              const local = (p: Vec3) => {
                const v = lab.model.root.worldToLocal(p.clone());
                return [v.x, v.y, v.z].map(c => c.toFixed(2)).join('/');
              };
              travel = `${local(prev)} to ${local(pos)}, shoulder at ${local(shoulder.getWorldPosition(_b))}`;
            }
            if (f) turn = Math.max(turn, between(prevTurn, q));
            prev.copy(pos);
            prevTurn.copy(q);
          }
          for (const { hand, off } of closedFists(lab)) {
            if (off > (gaps.get(hand)?.off ?? 0)) gaps.set(hand, { off, frame: f });
          }
          if (options.pictures && stage >= times[0]) {
            times.shift();
            moments.push(
              lab.picture(
                `${phase} ${stage.toFixed(2)}`,
                places ? ['front', 'left', 'top'] : ['front', 'right'],
                [],
                { focus: 'hips', distance: 4.5 }
              )
            );
          }
        });
        if (two || places) {
          lines.push(phase);
          if (two) lines.push(...into.nearest());
          if (places) {
            const detail = `largest gear move ${(jump * 100).toFixed(1)} cm at frame ${worst} (${
              travel
            }), largest turn ${
              turn.toFixed(1)
            }°`;
            lines.push(detail);
            if (jump > 0.09 || turn > 14) problems.push(phase + ': ' + detail);
            if (held?.visible && !gaps.size && !lab.model.fists?.length && !putsBy(lab))
              problems.push(phase + ': missing grip reading');
          }
          for (const [hand, gap] of gaps) {
            const detail = `${phase}: ${hand} fist ${(gap.off * 100).toFixed(1)} cm off at frame ${gap.frame}`;
            lines.push(detail);
            if (gap.off > 0.03) problems.push(detail);
          }
          if (two) problems.push(...into.problems().map(p => phase + ': ' + p));
        }
      };
      lab.player.sits = true;
      const began = playEmote('sit');
      await follow(false);
      if (!began || !sit.placed || sit.staged) problems.push('sit: never settled on the floor');
      else {
        lines.push('sit: settled on the floor');
        if (options.pictures)
          moments.push(
            lab.picture('sit', ['front', 'left', 'back', 'leftHigh'], [], { focus: 'hips', distance: 4.5 })
          );
        if (playEmote('sit')) problems.push('sit: accepted a second seat');
        const hips = lab.joints.hips.getWorldPosition(new Vec3());
        const resting =
          lab.model.carried?.map(node => ({
            node,
            size: node.scale.length(),
            at: node.getWorldPosition(new Vec3()),
            turn: node.getWorldQuaternion(new Quat()),
            onBack: placedOn(lab.joints.chest, node),
          })) ?? [];
        for (const id of ['wave', 'cheer', 'clap', 'dance'] as const) {
          const started = playEmote(id);
          await lab.step(50);
          const fault = reached(lab, id);
          if (!resting.length) problems.push(`seated ${id}: missing gear`);
          // (what isn't drawn is nothing's, and his quiver hangs from his back, and sways with it)
          for (const g of resting.filter(({ node }) => !node.userData.wornOnStrap && drawsAnything(node))) {
            if (id === 'cheer')
              for (const item of g.node.children) {
                if (item.visible && (item.name === 'Sword' || item.name === 'Greatsword'))
                  swordContact(item, lines, problems);
              }
            const shield = g.node.userData.strapped;
            const grounded = lab.player.cls.id === 'warrior' && !two && !(shield && id === 'wave');
            if (grounded) {
              const item = shield ? g.node : g.node.children.find(n => n.visible && n.name);
              if (item?.visible) {
                const box = boundsOf(item, undefined, true);
                const centre = box.getCenter(_a);
                const gap = box.min.y - groundHeight(centre.x, centre.z);
                lines.push(`seated ${id}: ${item.name} ${(100 * gap).toFixed(1)} cm above ground`);
                if (Math.abs(gap) > 0.025) problems.push(`seated ${id}: ${item.name} off the floor`);
              }
              if (Math.abs(g.node.scale.length() - g.size) > 0.01) problems.push(`seated ${id}: gear shrank`);
              continue;
            }
            // (what he hung on his back rides with it as he dances: still there, not in the world)
            const onBack = placedOn(lab.joints.chest, g.node);
            const stays = g.node.getWorldPosition(_a).distanceTo(g.at);
            const rides = putsBy(lab) && onBack.at.distanceTo(g.onBack.at) < stays;
            const drift = rides ? onBack.at.distanceTo(g.onBack.at) : stays;
            const turn = rides
              ? between(g.onBack.turn, onBack.turn)
              : between(g.turn, g.node.getWorldQuaternion(new Quat()));
            // The warrior's resting shield turns with his idle wrist (8.4 degrees over this sequence).
            if (Math.abs(g.node.scale.length() - g.size) > 0.01 || drift > 0.03 || turn > 10)
              problems.push(
                `seated ${id}: gear ${resting.indexOf(g)} changed size or moved ${drift.toFixed(3)} m, ` +
                `${turn.toFixed(1)} deg`
              );
          }
          if (
            !started ||
            emotePlaying() !== id ||
            !sit.placed ||
            sit.staged ||
            fault ||
            lab.joints.hips.getWorldPosition(_a).distanceTo(hips) > 0.03
          ) {
            problems.push(`seated ${id}: ${fault ?? 'gesture or seat lost'}`);
          } else lines.push(`seated ${id}: held the seat`);
          if (options.pictures)
            moments.push(lab.picture('sat-' + id, ['front', 'top', 'third'], [], { focus: 'hips', distance: 5.6 }));
          stopEmote();
          await lab.step(pickup ? 65 : 40);
        }
      }
      await follow(true);
      if (sit.under) problems.push('sit: still seated after moving');
      if (pickup)
        for (const click of [false, true]) {
          const id = click ? 'dance' : 'clap',
            label = click ? 'click during Dance' : 'W during Clap';
          if (!playEmote('sit')) {
            problems.push(label + ': could not sit');
            break;
          }
          await lab.step(100);
          if (!playEmote(id)) {
            problems.push(label + ': could not start');
            break;
          }
          await lab.step(50);
          // The unused off-hand grip still follows the wrist, even with no item in it.
          const gear = lab.model
            .carried!.filter(n => n.visible && (n.userData.strapped || n.children.some(c => c.visible && c.name)))
            .map(node => ({
              node,
              start: node.getWorldPosition(new Vec3()),
              prev: node.getWorldPosition(new Vec3()),
              lifted: -1,
            }));
          let lifted = -1,
            rose = -1,
            jump = 0,
            gap = 0,
            frame = -1;
          await lab.step(
            135,
            f => (click ? { m0: f === 0 } : { keys: f === 0 ? ['w'] : [] }),
            f => {
              if ((sit.pose?.w ?? 0) < 1 && rose < 0) rose = f;
              if (rose >= 0) return;
              for (const g of gear) {
                const now = g.node.getWorldPosition(_a);
                if (now.distanceTo(g.prev) > jump) {
                  jump = now.distanceTo(g.prev);
                  frame = f;
                }
                if (now.y > g.start.y + 0.015 && g.lifted < 0) {
                  g.lifted = f;
                  if (lifted < 0) lifted = f;
                }
                g.prev.copy(now);
              }
              if (lifted >= 0) for (const fist of closedFists(lab)) gap = Math.max(gap, fist.off);
              if (!click && options.pictures && [12, 22, 27, 35, 44, 54].includes(f)) {
                moments.push(
                  lab.picture('pickup ' + f, ['front', 'right', 'left'], [], { focus: 'hips', distance: 4.5 })
                );
              }
            }
          );
          const note = `${label}: lift ${lifted}, rise ${rose}, largest move ${(jump * 100).toFixed(1)} cm at ` +
            `${frame}, grip gap ${(gap * 100).toFixed(1)} cm`;
          lines.push(note);
          if (
            !gear.length ||
            sit.under ||
            rose < 0 ||
            gear.some(g => g.lifted < 18 || g.lifted >= rose) ||
            jump > 0.09 ||
            gap > 0.03
          )
            problems.push(note);
        }
      lab.player.sits = false;
    }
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
  const range = breaches(measureBody(j, hands), RANGE_SLACK).some(b => /elbow/.test(b.name));
  undo();
  if (!range) missed.push('canary: an elbow bent 150 degrees past its end was not read as out of range');
  const undoChest = plant(lab, 'chest');
  const inside = overlaps(bodyShape(j, hands), 0).some(o => o.depth > OVERLAP_MOST);
  undoChest();
  if (!inside) missed.push('canary: a forearm driven through his chest was not read as an overlap');
  const undoSnap = plant(lab, 'snap');
  const turned = between(before, j.shoulderR.quaternion) > TURN_MOST;
  undoSnap();
  if (!turned) missed.push('canary: a shoulder turned 70 degrees in a frame was not read as a snap');
  stopEmote();
  return missed;
}
