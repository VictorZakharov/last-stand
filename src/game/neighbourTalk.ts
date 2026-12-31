import { dialogueReader } from '../audio/dialogueReader';
import { speaking } from '../audio/speech';
import { volumeSettings } from '../core/audio';
import { spendPress, wasPressed } from '../core/input';
import { dilemmas, type Dilemma } from '../data/neighbourDilemmas';
import { driverReplies } from '../data/driverTalk';
import { jobs, postAnswers } from '../data/neighbourJobs';
import { Vec3 } from '../engine/api/index';
import { saveProfile } from '../loot/profile';
import { placeLife } from '../net/placeLife';
import { G } from '../state';
import { anchorLabel, promptArt } from '../ui/floaters';
import { streetCaption } from '../ui/neighbourTalk';
import { ORDER, type Label } from '../ui/overlay/layer';
import { castleTalk } from '../world/castle/talking';
import { hourNow } from './clock';
import { keyTakenExcept, objectNearAt, offerUseWhen, takeKeyWhen } from './keyTakers';
import { memories, type Question, type Turn } from './neighbourMemory';
import { connects } from './neighbourSight';
import { expression, lipCurve } from './neighbourSpeech';
import { advanceSocial, greetingDelay, neighbours, type Neighbour, type SocialCue } from './social';
import { aimScore, aimTakes } from './useAim';
import { hasWagonReward } from './wagonReward';
import { weather } from './weatherState';
import { shareSpeakers } from './wardSpeakers';

type Face = { actor: Neighbour; eye: Vec3; cue: SocialCue };
type Talk = {
  a: Face;
  visitor?: typeof G.player;
  b?: Face;
  asking?: Dilemma;
  finish?: () => void;
  lines: Turn[];
  line: number;
  elapsed: number;
  end: number;
  pending: boolean;
  lips?: ReturnType<typeof lipCurve>;
  question?: boolean;
  thanks?: boolean;
  clock: number;
};
const eyes = new WeakMap<Neighbour, Vec3>();
const hero = new Vec3();
let current: Talk | undefined, nearest: Neighbour | undefined;
let clock = 0, scan = 0, after = 6;
const here = () => G.arena.room || 'village';
const nameOf = (n: Neighbour) => n.name ?? jobs[n.role].title;
const concern = (n: Neighbour) => dilemmas[n.id] ?? dilemmas[n.role];
const talking = () => !!current && !current.b;
export const meetingNeighbour = () => !!current || !!nearest;
const takesE = (): boolean => talking() || !!nearest && objectNearAt() > hero.distanceTo(eye(nearest));
const RELEASE_DISTANCE = 2.65;
let prompt: Label | undefined;

/** Reuse one label across rooms. A door, chessboard or closer interactive
 * object that takes E must suppress this prompt in the same frame. */
function showTalkPrompt() {
  if (prompt) return;
  prompt = anchorLabel(ORDER.tag, () => {
    if (!nearest || !takesE() || keyTakenExcept(takesE)) return null;
    const at = eye(nearest);
    return { x: at.x, y: at.y + 0.58, z: at.z };
  }, 'fade', true);
  prompt.ay = 0.5;
  prompt.show(promptArt('E', 'Talk', { face: 'display', size: 14, weight: 700, spacing: 0.5, color: '#ffe7b0' }));
}
takeKeyWhen(takesE);
offerUseWhen(() => {
  const person = nearest;
  if (talking()) return { verb: 'Leave', use: end };
  return person && takesE() ? { verb: 'Talk', use: () => approach(person) } : null;
});

function conditions() {
  const { rescued, hunted } = memories(G.profile);
  return { rescued, hunted, room: here(), hour: hourNow(), showers: weather.rain > 0.1,
    wet: weather.wet > 0.18, delivered: hasWagonReward() };
}

function eye(actor: Neighbour): Vec3 {
  let point = eyes.get(actor);
  if (!point) { point = new Vec3(); eyes.set(actor, point); }
  return actor.head.getWorldPosition(point);
}

function face(actor: Neighbour, other?: Neighbour): Face {
  const cue: SocialCue = { speaking: false, prompted: !other, active: true, open: 0, round: 0,
    elapsed: 0, peer: other?.id, look: other ? eye(other) : hero };
  actor.cue = cue;
  return { actor, eye: eye(actor), cue };
}

function end() {
  if (!current) return;
  dialogueReader.stop('street');
  if (current.visitor) current.visitor.neighbourLook = null;
  current.a.actor.cue = null;
  if (current.b) current.b.actor.cue = null;
  current = undefined;
  nearest = undefined;
  after = clock + 14;
  scan = 0;
  streetCaption();
}

function approach(actor: Neighbour) {
  if (nearest !== actor || !takesE() || !available(actor) || !connects(hero, eye(actor), RELEASE_DISTANCE)) return;
  end();
  const { words, finish } = memories(G.profile).prepare(actor.id,
    page => page.greet(actor.id, conditions(), clock, actor.busy, concern(actor), actor.role));
  const at = eye(actor);
  const delay = greetingDelay(actor.root.rotation.y, hero.x - at.x, hero.z - at.z);
  current = { a: face(actor), visitor: G.player, lines: [{ who: actor.id, words }], finish,
    line: 0, elapsed: -delay, end: 0, pending: true, clock };
  G.player.neighbourLook = current.a.eye;
  nearest = undefined;
}

function reply(talk: Talk, topic: Question | 'leave', follow?: { words: string; finish: () => void }) {
  if (talk !== current || talk.b) return;
  if (topic === 'leave') { end(); return; }
  const { id, role } = talk.a.actor;
  const book = memories(G.profile), previous = talk.asking;
  const asking = topic === 'reply' && !talk.a.actor.busy ? book.concern(talk.a.actor) : undefined;
  let response: { words: string; finish?: () => void } | undefined;
  if (topic === 'follow') response = follow;
  else if (topic === 'first' || topic === 'second') {
    if (previous) response = book.prepare(id, page => page.suggest(id, previous, topic === 'first' ? 1 : 2, clock));
  } else if (asking) response = { words: asking.ask };
  else response = book.prepare(id, page => page.answer(id, topic, (driverReplies[id] ?? postAnswers(id, role))[topic], clock));
  if (!response) return;
  talk.asking = asking;
  talk.thanks = topic === 'thanks';
  const { words, finish } = response;
  talk.finish = finish;
  talk.lines = [{ who: id, words }];
  talk.line = 0;
  talk.clock = clock;
  talk.pending = true;
  talk.elapsed = -0.25;
  talk.a.cue.speaking = false;
  streetCaption(nameOf(talk.a.actor), '…');
}

function next(t: Talk) {
  const line = t.lines[t.line], n = t.a.actor.id === line.who ? t.a : t.b!;
  n.cue.speaking = true;
  t.lips = lipCurve(line.words);
  t.question = line.words.endsWith('?');
  t.pending = false;
  t.end = Math.max(1.45, line.words.length * 0.053 + 0.32);
  t.elapsed = 0;
  streetCaption(nameOf(n.actor), line.words);
  dialogueReader.read('street', n.actor.id, !!n.actor.female, line.words, volumeSettings(), hero.distanceTo(n.eye));
}

const turns = shareSpeakers(placeLife);
const watching = new Set<Neighbour>();
const visitor = new Vec3();

function watchPartner() {
  const t = current;
  const seats = turns(t?.a.actor.id, t?.b?.actor.id, t?.a.cue.speaking ? 1 : t?.b?.cue.speaking ? 2 : 0);
  if (!seats.length && !watching.size) return;
  for (const n of watching) if (n.partner) n.partner.active = false;
  for (const seat of seats) {
    if (seat.owner === placeLife.me) continue;
    const actor = neighbours.get(seat.a), peer = seat.b ? neighbours.get(seat.b) : undefined;
    const person = placeLife.partners.find(p => p.id === seat.owner)?.player;
    if (!actor || actor.locked || actor.room !== here() || !person || !person.alive) continue;
    visitor.copy(person.obj.position);
    visitor.y += 1.56;
    if (seat.b && (!peer || peer.locked || peer.busy || actor.busy || peer.room !== here() ||
        !connects(eye(actor), eye(peer), 4.3))) continue;
    // A player may interrupt an overheard conversation. The room
    // leader then releases the pair together for all other visitors.
    if (peer && t && !t.b && (t.a.actor === actor || t.a.actor === peer)) continue;
    const target = peer ? eye(peer) : visitor;
    if (peer ? visitor.distanceTo(eye(actor)) > 10 : !connects(eye(actor), visitor, 3.9)) continue;
    const age = Math.max(0, placeLife.time - seat.since);
    attend(actor, target, age, seat.voice === 1, peer);
    if (peer) attend(peer, eye(actor), age, seat.voice === 2, actor);
  }
  for (const n of watching) if (!n.partner?.active) {
    n.partner = undefined;
    watching.delete(n);
  }
}

function attend(n: Neighbour, at: Vec3, age: number, speaking: boolean, peer?: Neighbour) {
  const cue = n.partner ??= { active: true, speaking, prompted: !peer, elapsed: 0, open: 0, round: 0, look: new Vec3() };
  cue.active = true;
  cue.prompted = !peer;
  cue.peer = peer?.id;
  cue.elapsed = age;
  cue.speaking = speaking;
  (cue.look as Vec3).copy(at);
  cue.open = speaking ? 0.6 * Math.sin(age * 14.5) ** 2 : 0;
  cue.round = cue.open * 0.35;
  watching.add(n);
}

function available(n: Neighbour) {
  return !n.partner?.prompted && !n.locked && n.room === here() && neighbours.get(n.id) === n && n.root.visible && !!jobs[n.role];
}

function find() {
  const previous = nearest;
  nearest = undefined;
  const people: Neighbour[] = [];
  const distance = Math.min(2.48, objectNearAt());
  let bestAim = Infinity;
  for (const n of neighbours.values()) {
    if (!available(n)) continue;
    const at = eye(n), d = hero.distanceTo(at);
    if (d > 8.5) continue;
    if (!n.named && d < distance && connects(hero, at, distance)) {
      // Two neighbours have just finished talking. Match the ordinary
      // village aim rules instead of picking the nearer person's back.
      const aim = aimScore({ x: at.x, z: at.z, y0: at.y - 1.4, y1: at.y + 0.24, rad: 0.32 });
      const wins = n === previous ? !aimTakes(bestAim, aim)
        : nearest === previous ? aimTakes(aim, bestAim) : aim < bestAim;
      if (!nearest || wins) {
        nearest = n;
        bestAim = aim;
      }
    }
    if (!current && !n.busy && !n.partner && d < 7 && connects(hero, at, 7)) people.push(n);
  }
  if (nearest) showTalkPrompt();
  if (current || clock < after || nearest || people.length < 2) return;
  const book = memories(G.profile), place = conditions();
  people.sort((a, b) => hero.distanceTo(eye(a)) - hero.distanceTo(eye(b)));
  for (let i = 0; i < people.length; i++) {
    const a = people[i];
    for (let j = i + 1; j < people.length; j++) {
      const b = people[j];
      if (!connects(eye(a), eye(b), 3.65)) continue;
      const scene = book.exchange(a, b, place, clock);
      if (!scene) continue;
      current = { a: face(a, b), b: face(b, a), lines: scene.lines,
        finish: () => { if (scene.finish(clock)) saveProfile(G.profile); },
        line: 0, elapsed: -0.38, pending: true, end: 0, clock };
      return;
    }
  }
}

function animate(t: Talk, f: Face, dt: number) {
  const c = f.cue;
  // Keep the expression clock running while a visitor chooses an answer.
  c.elapsed += dt;
  expression(c, dt, !!t.question && t.elapsed > t.end * 0.52, !!t.thanks);
  if (!c.speaking) { c.open = c.round = 0; return; }
  t.lips?.(c, dialogueReader.progress('street', t.elapsed / t.end));
}

/** Run once per simulation step. Choose nearby actors at 5 Hz, then track
 * the two heads at rig rate. No NPC pair search beyond earshot. */
export function updateNeighbours(dt: number, free: boolean) {
  advanceSocial(dt);
  watchPartner();
  clock += dt;
  if (!free || !G.profile || !G.player || !G.player.alive || G.player.inScene || G.player.seized ||
      G.arena.hallShown || castleTalk.with || speaking() || !neighbours.size) {
    nearest = undefined;
    end();
    return;
  }
  hero.copy(G.player.obj.position);
  hero.y += 1.56;
  // The visitor may call either speaker away. Leave their conversation
  // alone until the visitor acts, then approach() releases both cues
  // without marking an unfinished story as heard.
  if (!talking() && clock >= scan) {
    scan = clock + 0.2;
    find();
  }
  if (nearest && (!available(nearest) || !connects(hero, eye(nearest), RELEASE_DISTANCE) || !takesE())) nearest = undefined;
  if (takesE() && wasPressed('e') && !keyTakenExcept(takesE)) {
    spendPress('e');
    if (talking()) { end(); return; }
    if (nearest) approach(nearest);
  }
  const t = current;
  if (!t) return;
  const a = t.a.actor, b = t.b?.actor;
  // Let visitors read at their own pace. Release an unattended shared
  // speaker eventually so another player gets a turn. Keep the watchdog
  // on spontaneous chatter and on lines still playing.
  const reading = !b && !t.pending && t.line === t.lines.length;
  const timeout = reading ? (placeLife.shared ? 90 : Infinity) : 24;
  if (t.visitor && t.visitor !== G.player ||
      !available(a) || a.cue !== t.a.cue || !connects(hero, eye(a), b ? 9 : 3.3) ||
      b && (!available(b) || b.cue !== t.b!.cue || b.busy || a.busy ||
        !connects(hero, eye(b), 9) || !connects(eye(a), eye(b), 4.3)) ||
      clock - t.clock > timeout) {
    end();
    return;
  }
  t.elapsed += dt;
  if (t.pending && t.elapsed >= 0) next(t);
  const readingAloud = dialogueReader.active('street');
  if (readingAloud && t.elapsed > t.end * 1.9 + 1.6) dialogueReader.stop('street');
  if (!t.pending && t.line < t.lines.length && t.elapsed >= t.end && !dialogueReader.active('street')) {
    t.a.cue.speaking = false;
    if (t.b) t.b.cue.speaking = false;
    if (++t.line < t.lines.length) {
      t.elapsed = -0.37;
      t.pending = true;
    } else if (b) {
      t.finish?.();
      end();
      return;
    } else {
      t.finish?.();
      t.finish = undefined;
      saveProfile(G.profile);
      const book = memories(G.profile);
      const follow = book.follow(a.id, clock) ?? book.roadNews(a, hasWagonReward());
      streetCaption(nameOf(a), t.lines[0].words, topic => reply(t, topic, follow), follow?.label, t.asking);
    }
  }
  animate(t, t.a, dt);
  if (t.b) animate(t, t.b, dt);
}
