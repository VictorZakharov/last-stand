// Studying a foe in the library (#964; the Insights themselves are game/insights.ts, the table data/insights.ts). Picked
// at the scroll shelf (ui/screens/study), a study is a few books read in turn at the reading tables about the room
// (world/studyBooks.ts): the hero walks to the one lit for him himself (from Kenneth: the player walks there, so it's
// lit clearly, marked, and one at a time), takes it up and reads it as Brother Hollis reads standing
// (entities/models/readPose.ts), his weapon put away meanwhile, a fact or a tip about the foe shown as he reads. The
// last book read, the Insight is learnt (on at once, or asked which to switch off past five). While he reads, any key,
// click or touch asks whether he leaves his studies (`studyPrompt`: F or a click leaves, keeping nothing; with no more
// input for a moment it goes and he reads on). Each hero's own: in co-op a hero's books are the tables his slot has
// (`spotsFor`), never a partner's, and his reading is told to the other games in his state (`readingOf`, net).
import * as THREE from 'three';
import { G } from '../state';
import { on, emit } from '../events';
import { input, wasPressed } from '../core/input';
import { flash, release, type LightSlot } from '../fx/lights';
import { particles, col } from '../fx/particles';
import { heroReading } from '../entities/heroReading';
import { readHold, readingPose, type Reading } from '../entities/models/readPose';
import { study, STUDY_HEROES, type StudySpot } from '../world/studyBooks';
import { shelf } from '../world/scrollShelf';
import { takeKeyWhen, takeClickWhen } from './keyTakers';
import { INSIGHTS, INSIGHT_DEFS } from '../data/insights';
import { known, learn, roomForMore, shelfSeen, studyLength } from './insights';
import { anchorLabel, textArt } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { OUTLINE } from '../ui/overlay/paint';
import { damp, smooth } from '../util';
import type { EnemyId } from '../data/enemies';
import type { Player } from '../entities/player';
import type { Gear } from '../types';

/** a study's beats (s): turning to the table and reaching for the book, bringing it up, and putting it back */
export const STUDY_BEATS = { reach: 0.55, lift: 0.7, put: 0.8 };
/** how near the spot he stands to read at he takes the book up (m), and how fast he's eased onto it (1/s) */
const ARRIVE = { near: 0.6, ease: 9 };
/** the lit book's glow: its colour, its strength and how much it breathes (at most once every 2 s: the flash rule),
 *  its light's colour, strength and reach, and the marker over it (m) */
const LIT = { colour: 0xffc060, strength: 0.9, breathe: 0.35, period: 2.2, light: 0xffc870, intensity: 5, reach: 3.2, marker: 0.55 };

/** What a study's phases are: walking to the lit book, taking it up, reading it, putting it back. */
export type StudyPhase = 'walk' | 'take' | 'read' | 'put';

/** The local hero's study under way. */
export interface Study {
  foe: EnemyId;
  /** the spots read at, in turn (indices into `study.spots`), and how many books are read already */
  order: number[];
  done: number;
  books: number;
  /** each book's reading (s) */
  each: number;
  phase: StudyPhase;
  /** the time into this phase (s), and into reading this book */
  t: number;
  /** the book's place and turn in his hands */
  reading: Reading;
}

/** the study under way (none: he isn't studying) */
let now: Study | null = null;
/** the leave prompt: shown till when (G.time), and whether it's up */
const prompt = { until: -1 };
/** the lit book's light and marker */
let light: LightSlot | null = null, marker: Label | null = null, markerSaid = '';
/** the gear his model showed before he put his weapon away to read (put back as he's done) */
let shownGear: Gear | null = null;
/** what the study has said as it ended, for the UI (ui/screens/study): the foe learnt, or left */
export const studyNews = { learnt: null as EnemyId | null, left: false, askOff: null as EnemyId | null };
/** a harness's planted faults (`lab insights --canary`): every partner sent to the same book, the leave prompt held
 *  up for good once raised, and the scroll shelf's first-visit highlight kept on after it's been used */
export const studyPlant = { sameBook: false, promptStays: false, shelfStays: false };

export const studying = (): Study | null => now;
/** whether the leave prompt is up */
export const studyPrompt = (): boolean => !!now && now.phase !== 'walk' && (prompt.until > G.time || (studyPlant.promptStays && prompt.until > 0));
/** whether the local hero stands reading (his keys ask whether he leaves) */
export const reading = (): boolean => !!now && now.phase !== 'walk';

/** The spots hero `p`'s books are read at: in a party, those of his slot's turn round the tables (a party of n takes
 *  every n-th table from its slot's), so no two partners are ever sent to one book. */
export function spotsFor(p: Player): number[] {
  const all = study.spots.map((_, i) => i);
  const party = Math.max(1, G.players.length);
  if (party <= 1 || studyPlant.sameBook) return all;
  const mine = all.filter((i) => i % party === p.slot % party);
  return mine.length ? mine : [p.slot % all.length];
}

/** the book this game's hero uses (a party's heroes each their own, by slot) */
const bookOf = (p: Player): number => p.slot % STUDY_HEROES;

/** spot `i`'s table top's middle (world), into `out` */
function spotAt(i: number, out: THREE.Vector3): THREE.Vector3 {
  const s = study.spots[i];
  return study.group!.localToWorld(out.set(s.x, s.top, s.z));
}
/** spot `i`'s reading place (world) and the way he faces there */
function standAt(i: number): { x: number; z: number; facing: number } {
  const s: StudySpot = study.spots[i], w = study.group!.localToWorld(new THREE.Vector3(s.stand[0], 0, s.stand[1]));
  const yaw = new THREE.Euler().setFromQuaternion(study.group!.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
  return { x: w.x, z: w.z, facing: s.facing + yaw };
}

/** Whether a study can begin: the library built, he's in it, and nothing else under way. */
export const canBeginStudy = (): boolean => !!study.group && study.spots.length > 0 && G.arena.room === 'library' && !now;

/** A study of `foe` begun by the local hero: its first book lit. */
export function beginStudy(foe: EnemyId): boolean {
  if (!canBeginStudy() || !INSIGHT_DEFS[foe]) return false;
  const p = G.player, { read, books } = studyLength(foe);
  const mine = spotsFor(p);
  // (from the table nearest him onwards round his own)
  const near = (i: number) => { const s = standAt(i); return Math.hypot(s.x - p.pos.x, s.z - p.pos.z); };
  const first = mine.reduce((a, b) => (near(b) < near(a) ? b : a), mine[0]);
  const start = mine.indexOf(first), order: number[] = [];
  // (the first book a step away from him, the next across the room: never the same table twice running where he has two)
  for (let k = 0; k < books; k++) order.push(mine[(start + 1 + k) % mine.length]);
  now = { foe, order, done: 0, books, each: read / books, phase: 'walk', t: 0,
    reading: { at: new THREE.Vector3(), turn: new THREE.Quaternion(), reach: 0, read: 0, t: 0 } };
  studyNews.learnt = null; studyNews.left = false;
  prompt.until = -1;
  lightBook();
  emit('studyChanged');
  return true;
}

/** The study left (by the prompt, the tracker's Stop, or the hero gone from the library): nothing of it kept. */
export function leaveStudy(): void {
  if (!now) return;
  now = null;
  prompt.until = -1;
  studyNews.left = true;
  putAway();
  emit('studyChanged');
}

/** what the study shows put away: the lit book, the book in his hands, its light and marker; his weapon back */
function putAway(): void {
  const k = bookOf(G.player);
  if (study.lying[k]) study.lying[k].visible = false;
  if (study.open[k]) study.open[k].visible = false;
  release(light);
  light = null;
  if (shownGear) { G.player.model.setGear?.(shownGear); shownGear = null; }
}

/** the book on the next spot lit for him: it lies there, glowing, a light over it */
function lightBook(): void {
  if (!now) return;
  const k = bookOf(G.player), book = study.lying[k], s = study.spots[now.order[now.done]];
  book.position.set(s.x, s.top + 0.025, s.z);
  book.rotation.set(0, s.facing, 0);
  book.visible = true;
  release(light);
  const at = spotAt(now.order[now.done], new THREE.Vector3());
  light = flash({ color: LIT.light, intensity: LIT.intensity, distance: LIT.reach, hold: Infinity, life: 1, pos: { x: at.x, y: at.y + 0.5, z: at.z } });
}

/** The Insight of `foe` learnt as its study ends: switched on, or, with five on, the player asked which to switch off
 *  (ui/screens/insights: `askOff`). */
function finish(): void {
  const foe = now!.foe, wasOn = !!known(foe)?.on && (known(foe)?.waves ?? 0) > 0;
  now = null;
  putAway();
  learn(foe);
  studyNews.learnt = foe;
  studyNews.askOff = !wasOn && !known(foe)?.on && !roomForMore() ? foe : null;
  emit('studyChanged');
}

/** whether anything was pressed, clicked or touched this frame that isn't the prompt's own answer (nor the camera's) */
function anyInput(): boolean {
  for (const k of input.pressed) {
    if (k === 'f' || k === 'escape') continue;
    if (k.startsWith('mouse') && input.mouse.overUI) continue;
    return true;
  }
  return Math.hypot(input.stick.x, input.stick.y) > 0.3 || input.touch.size > 0;
}

const _book = new THREE.Vector3(), _hold = new THREE.Vector3(), _turn = new THREE.Quaternion(), _flat = new THREE.Quaternion();
const _y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();

/**
 * Hero `p`'s book at table `table` as he is `t` s into `phase` (`r` set for his pose, eased by `dt`): taken up off the
 * table (his hands to it, then brought up to read), held open before him while he reads, and laid back down. His own
 * game's hero and a partner's copy alike: his open book is the one his slot has (`bookOf`), shown while in his hands.
 */
function holdBook(p: Player, phase: Exclude<StudyPhase, 'walk'>, t: number, r: Reading, table: number, dt: number): void {
  const open = study.open[bookOf(p)];
  spotAt(table, _book);
  // (the book flat where it lies, its x across to his right: its pages up)
  _flat.setFromAxisAngle(_y, p.facing);
  readHold(p.model.joints!, _hold, _turn);
  if (phase === 'take') {
    const lift = Math.max(0, (t - STUDY_BEATS.reach) / STUDY_BEATS.lift);
    r.reach = Math.min(1, t / STUDY_BEATS.reach);
    r.at.copy(_book).addScaledVector(_y, 0.1).lerp(_hold, smooth(Math.min(1, lift)));
    r.turn.copy(_flat).slerp(_turn, smooth(Math.min(1, lift)));
    open.visible = lift > 0;
  } else if (phase === 'read') {
    r.reach = 1;
    r.read = Math.min(1, r.read + dt / 0.8);
    r.t += dt;
    r.at.copy(_hold);
    r.turn.copy(_turn);
    open.visible = true;
  } else {
    const k = Math.min(1, t / STUDY_BEATS.put);
    r.read = Math.max(0, r.read - dt / 0.3);
    r.at.copy(_hold).lerp(_book.addScaledVector(_y, 0.1), smooth(Math.min(1, k * 1.6)));
    r.turn.copy(_turn).slerp(_flat, smooth(Math.min(1, k * 1.6)));
    r.reach = 1 - smooth(Math.max(0, k * 2.5 - 1.5));
    open.visible = k <= 0.62;
  }
  if (!open.visible) return;
  open.position.copy(open.parent!.worldToLocal(_hold.copy(r.at)));
  open.quaternion.copy(open.parent!.getWorldQuaternion(_q).invert().multiply(r.turn));
}

/** The study's frame for the local hero (`dt` his pose's): his walk's end, his reading's beats, the prompt, the books. */
function step(p: Player, dt: number): void {
  const s = now!;
  // (out of the library, or a run begun: the study left)
  if (G.arena.room !== 'library' || G.mode !== 'menu') { leaveStudy(); return; }
  s.t += dt;
  const spot = s.order[s.done], k = bookOf(p);
  if (s.phase === 'walk') {
    const at = standAt(spot);
    if (Math.hypot(at.x - p.pos.x, at.z - p.pos.z) < ARRIVE.near) { s.phase = 'take'; s.t = 0; p.walkTo = null; }
  }
  if (s.phase !== 'walk') {
    // (held where he reads, facing the table: eased there from where he stopped)
    const at = standAt(spot);
    p.vel.set(0, 0, 0);
    p.pos.x = damp(p.pos.x, at.x, ARRIVE.ease, dt);
    p.pos.z = damp(p.pos.z, at.z, ARRIVE.ease, dt);
    const turn = Math.atan2(Math.sin(at.facing - p.facing), Math.cos(at.facing - p.facing));
    p.facing += turn * Math.min(1, ARRIVE.ease * dt);
    if (!shownGear) {
      shownGear = { ...p.gear };
      p.model.setGear?.({ ...p.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
    }
    // (the prompt: any input asks; F, or a click on it, leaves; none for a moment, and he reads on)
    if (studyPrompt() && wasPressed('f')) { leaveStudy(); return; }
    if (anyInput()) prompt.until = G.time + INSIGHTS.prompt;
  }
  const r = s.reading, lying = study.lying[k];
  spotAt(spot, _book);
  if (s.phase !== 'walk') holdBook(p, s.phase, s.t, r, spot, dt);
  if (s.phase === 'take' && s.t > STUDY_BEATS.reach) { lying.visible = false; release(light); light = null; }
  if (s.phase === 'take' && s.t >= STUDY_BEATS.reach + STUDY_BEATS.lift) { s.phase = 'read'; s.t = 0; r.t = 0; emit('studyChanged'); }
  else if (s.phase === 'read' && s.t >= s.each) { s.phase = 'put'; s.t = 0; }
  else if (s.phase === 'put' && s.t >= STUDY_BEATS.put) {
    s.done++;
    r.reach = 0;
    if (s.done >= s.books) { finish(); return; }
    s.phase = 'walk'; s.t = 0;
    lightBook();
    emit('studyChanged');
  }
  // (the lit book breathes, and golden motes rise off it)
  if (lying.visible) {
    const m = study.glow[k];
    m.emissive.setHex(LIT.colour);
    m.emissiveIntensity = LIT.strength + LIT.breathe * Math.sin((G.time * Math.PI * 2) / LIT.period);
    if (Math.random() < dt * 10) {
      particles.glow.spawn({
        x: _book.x + (Math.random() - 0.5) * 0.3, y: _book.y + 0.05, z: _book.z + (Math.random() - 0.5) * 0.3,
        vx: 0, vy: 0.25 + Math.random() * 0.2, vz: 0, life: 1.2 + Math.random() * 0.6, size: 0.03, sizeEnd: 0,
        color: col(0xffd890, 1.6), colorEnd: col(0xffa040, 0.2), gravity: 0, drag: 0.5,
      });
    }
  }
}

/** a lit book's glow off again (as the book's put back: its material shared with nothing else) */
function unlight(k: number): void {
  study.glow[k]?.emissive.setHex(0);
  if (study.glow[k]) study.glow[k].emissiveIntensity = 1;
}

/** Where the marker stands: over his lit book while he walks to it. */
function markerAt(): { x: number; y: number; z: number } | null {
  if (!now || now.phase !== 'walk' || !study.group) return null;
  const at = spotAt(now.order[now.done], new THREE.Vector3());
  return { x: at.x, y: at.y + LIT.marker, z: at.z };
}

/** The marker's words, painted again only as they change. */
function sayMarker(): void {
  const says = now && now.phase === 'walk' ? `Book ${now.done + 1} of ${now.books} ▼` : '';
  if (says === markerSaid) return;
  markerSaid = says;
  if (says) marker!.show(textArt(says, { face: 'display', size: 15, weight: 700, spacing: 0.5, color: '#ffd166', shadows: OUTLINE }));
}

/** What his current book tells him: its fact (none while he walks). */
export function studyFact(): string | null {
  if (!now || now.phase === 'walk' || now.phase === 'take') return null;
  const facts = INSIGHT_DEFS[now.foe]!.facts;
  return facts[now.done % facts.length];
}

// --- the scroll shelf pointed out on a first visit (from Kenneth's play: point the way until it's been used) ---

/** the shelf's highlight: its scrolls' glow (warm, breathing slower than once in 2 s: the flash rule) and its marker */
const SHELF_LIT = { colour: 0xffb050, strength: 0.55, breathe: 0.3, period: 2.6, says: 'Scrolls of Foes: study here ▼' };
let shelfMarker: Label | null = null, shelfMarkerSaid = false;

/** Whether the scroll shelf is pointed out now: in the library, while the hero has never used it, and no study on. */
export const shelfLit = (): boolean =>
  !!shelf.glow && G.arena.room === 'library' && !now && (!shelfSeen() || studyPlant.shelfStays);

/** Where the shelf's marker stands (world), while it's pointed out. */
function shelfMarkerAt(): { x: number; y: number; z: number } | null {
  if (!shelfLit() || !study.group) return null;
  const at = study.group.localToWorld(shelf.at.clone());
  return { x: at.x, y: at.y, z: at.z };
}

/** The shelf's glow and marker for this frame. */
function pointOutShelf(): void {
  shelfMarker ??= Object.assign(anchorLabel(ORDER.marker, shelfMarkerAt, true), { ay: 1 });
  const lit = shelfLit();
  if (lit && !shelfMarkerSaid) {
    shelfMarker.show(textArt(SHELF_LIT.says, { face: 'display', size: 15, weight: 700, spacing: 0.5, color: '#ffd166', shadows: OUTLINE }));
  }
  shelfMarkerSaid = lit;
  const glow = shelf.glow;
  if (!glow) return;
  glow.emissive.setHex(lit ? SHELF_LIT.colour : 0);
  glow.emissiveIntensity = lit ? SHELF_LIT.strength + SHELF_LIT.breathe * Math.sin((G.time * Math.PI * 2) / SHELF_LIT.period) : 1;
}

/** The study's own frame for the UI and its marker (from ui/screens/study, after the game's update). */
export function studyFrame(): void {
  marker ??= Object.assign(anchorLabel(ORDER.marker, markerAt, true), { ay: 1 });
  sayMarker();
  pointOutShelf();
  if (!now) for (let k = 0; k < STUDY_HEROES; k++) unlight(k);
}

// --- a partner reading, as his game tells it (net/reading.ts: his table and his beat, `readingToSay`) ---

/** the beats a hero at a table is told by, in the order they're said */
const BEATS: readonly Exclude<StudyPhase, 'walk'>[] = ['take', 'read', 'put'];

/** A partner's copy reading: his table and beat as last told, how far into it on this game, his pose's book, and the
 *  gear his model showed before his weapon was put away. */
interface PartnerReading { table: number; phase: Exclude<StudyPhase, 'walk'>; t: number; reading: Reading; gear: Gear }
const partners = new Map<Player, PartnerReading>();

/** What this game's hero is doing at the tables, for his partners' games: 0 nothing, else his table and beat in one
 *  number (`table` * 3 + the beat's place + 1). */
export function readingToSay(): number {
  if (!now || now.phase === 'walk') return 0;
  return now.order[now.done] * 3 + BEATS.indexOf(now.phase) + 1;
}

/** Partner `p`'s game says what he's doing at the tables (`readingToSay`'s number), as each of his states comes. */
export function heardReading(p: Player, said: number): void {
  const was = partners.get(p);
  if (!said || !study.group || G.arena.room !== 'library') {
    if (was) endPartner(p, was);
    return;
  }
  const table = Math.floor((said - 1) / 3), phase = BEATS[(said - 1) % 3];
  if (!study.spots[table]) return;
  if (!was) {
    partners.set(p, { table, phase, t: 0, gear: { ...p.gear },
      reading: { at: new THREE.Vector3(), turn: new THREE.Quaternion(), reach: 0, read: 0, t: 0 } });
    p.model.setGear?.({ ...p.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
    return;
  }
  if (was.table !== table || was.phase !== phase) Object.assign(was, { table, phase, t: 0 });
}

/** partner `p` no longer reading: his book put away, his weapon shown again */
function endPartner(p: Player, was: PartnerReading): void {
  partners.delete(p);
  study.open[bookOf(p)].visible = false;
  p.model.setGear?.(was.gear);
}

/** the partners reading now (the lab reads them) */
export const partnersReading = (): ReadonlyMap<Player, { table: number; phase: StudyPhase }> => partners;

// (a partner gone from the game: his book put away)
on('roomShown', () => { for (const [p, was] of partners) endPartner(p, was); });

// (while he reads: he stands where he is, and E and a click are the prompt's, not a village object's)
heroReading.holds = (p) => p === G.player && reading();
heroReading.pose = (p, dt) => {
  if (!p.model.joints) return;
  const partner = p === G.player ? null : partners.get(p);
  if (partner) {
    partner.t += dt;
    holdBook(p, partner.phase, partner.t, partner.reading, partner.table, dt);
    readingPose(p.model.joints, p.model.hands, partner.reading);
    return;
  }
  if (p !== G.player || !now) return;
  step(p, dt);
  if (now && now.reading.reach > 0) readingPose(p.model.joints, p.model.hands, now.reading);
};
takeKeyWhen(() => reading());
takeClickWhen(() => reading());
// (a run begun, or the hero changed: the study left)
on('waveStarted', () => leaveStudy());
on('roomShown', (room) => { if (room !== 'library') leaveStudy(); });
