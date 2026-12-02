// Studying a foe in the library (#964; the Insights themselves are game/insights.ts, the table data/insights.ts). Picked
// at the scroll shelf (ui/screens/study), a study is a few books read in turn at the reading tables about the room
// (world/studyBooks.ts): the hero walks to the one lit for him himself (from Kenneth: the player walks there, so it's
// lit clearly, marked, and one at a time), takes it up and reads it as Brother Hollis reads standing
// (entities/models/readPose.ts), his weapon put away meanwhile, a fact or a tip about the foe shown as he reads. The
// last book read, the Insight is learnt (on at once, or asked which to switch off past five). While he reads, any key,
// click or touch asks whether he leaves his studies (`studyPrompt`: F or a click leaves, keeping nothing; with no more
// input for a moment it goes and he reads on). Each hero's own: in co-op a hero's books are the tables his slot has
// (`spotsFor`), never a partner's, and his reading is told to the other games in his state (`readingOf`, net).
import { Color, Quat, Texture, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { on, emit } from '../events';
import { input, wasPressed } from '../core/input';
import { cameraYaw, turnBy, viewMode } from '../core/renderer';
import { flash, release, type LightSlot } from '../fx/lights';
import { particles, col } from '../fx/particles';
import { heroReading } from '../entities/heroReading';
import { readingPose, type Reading } from '../entities/models/readPose';
import { OPEN_SIZE } from '../entities/models/bookHold';
import { study, STUDY_HEROES } from '../world/studyBooks';
import { shelfClaims } from '../world/shelfSlots';
import { BOOK_BEATS, beatsOf, bookAt, heroSlots, holdBook, letBook, pickSource, showLit, standOf, standWorld, type BookBeat, type Source } from './studyBooks';
import { shelf } from '../world/scrollShelf';
import { takeKeyWhen, takeClickWhen } from './keyTakers';
import { INSIGHTS, INSIGHT_DEFS } from '../data/insights';
import { known, learn, roomForMore, shelfSeen, studyLength } from './insights';
import { anchorLabel, textArt } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { OUTLINE } from '../ui/overlay/paint';
import type { EnemyId } from '../data/enemies';
import type { Player } from '../entities/player';
import type { Gear } from '../types';

/** how near his reading place he takes the book up (m), or nearer than `stuck` once his walk has brought him to a
 *  stand (m, and m/s: something in his way), and how fast he turns to face it (1/s). Taken up within 0.6 m, he stopped
 *  where his steps did, up to 1.4 m from a table's book, and his arm stretched flat to it while the book rose to his
 *  hands by itself (from Kenneth's clip) */
const ARRIVE = { near: 0.12, stuck: 0.6, still: 0.08, ease: 9 };
/** how fast the close views' camera swings round behind him as he takes the book (1/s): turned to it, he faced the
 *  camera, which came in on his face and hands (from Kenneth's clip) */
const CAMERA_SWING = 3;
/** the keys and buttons that move the camera, which never ask whether he leaves (V and the mouse's middle and right
 *  buttons, Alt's cursor): a change of view raised "Leave your studies?" in Kenneth's clip */
const CAMERA_KEYS = new Set(['v', 'mouse1', 'mouse2', 'altleft', 'altright']);
/** the lit book's glow: its colour, its strength and how much it breathes (at most once every 2 s: the flash rule),
 *  its light's colour, strength and reach, and the marker over it (m) */
const LIT = { colour: 0xffc060, strength: 0.9, breathe: 0.35, period: 2.2, light: 0xffc870, intensity: 5, reach: 3.2, marker: 0.4 };

/** What a study's phases are: walking to the lit book, taking it up, reading it, putting it back. */
export type StudyPhase = 'walk' | BookBeat;

/** The local hero's study under way. */
export interface Study {
  foe: EnemyId;
  /** the book he's on now, and the spots and tables this study has taken books from */
  src: Source;
  used: Set<string>;
  /** the books read before this one (each its source), and how many it reads in all */
  read: Source[];
  done: number;
  books: number;
  /** each book's reading (s) */
  each: number;
  phase: StudyPhase;
  /** the time into this phase (s) */
  t: number;
  /** the book's place and turn in his hands, and his hands' aims */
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
/** a harness's planted faults (`lab insights --canary`): the leave prompt held up for good once raised, the scroll
 *  shelf's first-visit highlight kept on after it's been used, the hero snapped 5 cm as he takes a book up */
export const studyPlant = { promptStays: false, shelfStays: false, snap: false, armed: false, cameraAsks: false };

export const studying = (): Study | null => now;
/** whether the leave prompt is up */
export const studyPrompt = (): boolean => !!now && now.phase !== 'walk' && (prompt.until > G.time || (studyPlant.promptStays && prompt.until > 0));
/** whether the local hero stands reading (his keys ask whether he leaves) */
export const reading = (): boolean => !!now && now.phase !== 'walk';

/** Whether a study can begin: the library built, he's in it, and nothing else under way. */
export const canBeginStudy = (): boolean => !!study.group && study.spots.length > 0 && G.arena.room === 'library' && !now;

const newReading = (): Reading => ({ at: new Vec3(), turn: new Quat(), size: OPEN_SIZE.clone(), hand: 0.19, reach: 0, read: 0, t: 0 });

/** A study of `foe` begun by the local hero: its first book lit. */
export function beginStudy(foe: EnemyId): boolean {
  if (!canBeginStudy() || !INSIGHT_DEFS[foe]) return false;
  const p = G.player, { read, books } = studyLength(foe), used = new Set<string>();
  const src = pickSource(p, used);
  if (!src) return false;
  now = { foe, src, used, read: [], done: 0, books, each: read / books, phase: 'walk', t: 0, reading: newReading() };
  studyNews.learnt = null; studyNews.left = false;
  prompt.until = -1;
  // (the canary's: his weapon put away only as he comes to the book, as it was)
  if (!studyPlant.armed) putWeaponAway(p);
  lightBook();
  emit('studyChanged');
  return true;
}

/** his weapon put away on his model alone (his gear unchanged) as a study begins, and his shield: walked to the lit
 *  book with it, the mage's staff swung across the camera as he turned (from Kenneth's clip) */
function putWeaponAway(p: Player): void {
  if (shownGear) return;
  shownGear = { ...p.gear };
  p.model.setGear?.({ ...p.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
}

/** The study left (by the prompt, the tracker's Stop, or the hero gone from the library): nothing of it kept. */
export function leaveStudy(): void {
  if (!now) return;
  const src = now.src;
  now = null;
  prompt.until = -1;
  studyNews.left = true;
  putAway(src);
  emit('studyChanged');
}

/** what the study shows put away: the book (back on its shelf), its light and marker, his claim at the shelves; his
 *  weapon back */
function putAway(src: Source | null): void {
  letBook(G.player, src);
  shelfClaims.heroes.delete(G.player.slot);
  release(light);
  light = null;
  if (shownGear) { G.player.model.setGear?.(shownGear); shownGear = null; }
}

/** the next book lit for him where it lies or stands, glowing, a light over it; his claim on its place */
function lightBook(): void {
  if (!now) return;
  const p = G.player, at = showLit(p, now.src);
  shelfClaims.heroes.set(p.slot, standOf(now.src).clone());
  release(light);
  light = flash({ color: LIT.light, intensity: LIT.intensity, distance: LIT.reach, hold: Infinity, life: 1, pos: { x: at.x, y: at.y + 0.4, z: at.z } });
}

/** The Insight of `foe` learnt as its study ends: switched on, or, with five on, the player asked which to switch off
 *  (ui/screens/insights: `askOff`). */
function finish(): void {
  const foe = now!.foe, wasOn = !!known(foe)?.on && (known(foe)?.waves ?? 0) > 0;
  now = null;
  putAway(null);
  learn(foe);
  studyNews.learnt = foe;
  studyNews.askOff = !wasOn && !known(foe)?.on && !roomForMore() ? foe : null;
  emit('studyChanged');
}

/** whether anything was pressed, clicked or touched this frame that isn't the prompt's own answer (nor the camera's) */
function anyInput(): boolean {
  for (const k of input.pressed) {
    if (k === 'f' || k === 'escape' || (CAMERA_KEYS.has(k) && !studyPlant.cameraAsks)) continue;
    if (k.startsWith('mouse') && input.mouse.overUI) continue;
    return true;
  }
  return Math.hypot(input.stick.x, input.stick.y) > 0.3 || input.touch.size > 0;
}

const _book = { at: new Vec3(), turn: new Quat(), size: new Vec3(), colour: new Color(), map: null as Texture | null, page: 0 };

/** The study's frame for the local hero (`dt` his pose's): his walk's end, his reading's beats, the prompt, the books. */
function step(p: Player, dt: number): void {
  const s = now!;
  // (out of the library, or a run begun: the study left)
  if (G.arena.room !== 'library' || G.mode !== 'menu') { leaveStudy(); return; }
  s.t += dt;
  const { take, put } = beatsOf(s.src);
  if (s.phase === 'walk') {
    const at = standWorld(s.src);
    const off = Math.hypot(at.x - p.pos.x, at.z - p.pos.z), still = Math.hypot(p.vel.x, p.vel.z) < ARRIVE.still;
    if (off < ARRIVE.near || (off < ARRIVE.stuck && still)) { s.phase = 'take'; s.t = 0; p.walkTo = null; s.reading.t = 0; }
  }
  if (s.phase !== 'walk') {
    // (he stays where he stopped, slowed to a stand by his own steps, and turns to face the book: pulled onto his
    // reading place each frame, he was pushed back off the table by his body's circle as often, and the camera that
    // follows him shook as he took a book up, from Kenneth's play)
    bookAt(s.src, p.facing, _book);
    const want = Math.atan2(_book.at.x - p.pos.x, _book.at.z - p.pos.z);
    const turn = Math.atan2(Math.sin(want - p.facing), Math.cos(want - p.facing));
    p.facing += turn * Math.min(1, ARRIVE.ease * dt);
    if (studyPlant.snap && s.phase === 'take') p.pos.x += Math.floor(s.t * 60) % 2 ? 0.04 : -0.04;
    putWeaponAway(p);
    // (over the shoulder or through the eyes, the camera swung round behind him as he takes it, to look over his
    // shoulder at the book; his own look round after it is his)
    if (s.phase === 'take' && viewMode() !== 'top') {
      const behind = want + Math.PI, off = Math.atan2(Math.sin(behind - cameraYaw()), Math.cos(behind - cameraYaw()));
      turnBy(off * Math.min(1, CAMERA_SWING * dt));
    }
    // (the prompt: any input asks; F, or a click on it, leaves; none for a moment, and he reads on)
    if (studyPrompt() && wasPressed('f')) { leaveStudy(); return; }
    if (anyInput()) prompt.until = G.time + INSIGHTS.prompt;
    holdBook(p, s.src, s.phase, s.t, s.reading, dt);
    if (s.phase === 'take' && s.t > BOOK_BEATS.reach * 0.5) { release(light); light = null; unlight(p.slot % STUDY_HEROES); }
  }
  if (s.phase === 'take' && s.t >= take) { s.phase = 'read'; s.t = 0; emit('studyChanged'); }
  else if (s.phase === 'read' && s.t >= s.each) { s.phase = 'put'; s.t = 0; }
  else if (s.phase === 'put' && s.t >= put) {
    letBook(p, s.src);
    s.read.push(s.src);
    s.done++;
    s.reading = newReading();
    if (s.done >= s.books) { finish(); return; }
    const next = pickSource(p, s.used);
    if (!next) { finish(); return; }
    s.src = next;
    s.phase = 'walk'; s.t = 0;
    lightBook();
    emit('studyChanged');
  }
  // (the lit book breathes, and golden motes rise off it)
  if (s.phase === 'walk') {
    const m = study.closedGlow[p.slot % STUDY_HEROES];
    m.emissive.setHex(LIT.colour);
    m.emissiveIntensity = LIT.strength + LIT.breathe * Math.sin((G.time * Math.PI * 2) / LIT.period);
    bookAt(s.src, p.facing, _book);
    if (Math.random() < dt * 10) {
      particles.glow.spawn({
        x: _book.at.x + (Math.random() - 0.5) * 0.25, y: _book.at.y + 0.05, z: _book.at.z + (Math.random() - 0.5) * 0.25,
        vx: 0, vy: 0.25 + Math.random() * 0.2, vz: 0, life: 1.2 + Math.random() * 0.6, size: 0.03, sizeEnd: 0,
        color: col(0xffd890, 1.6), colorEnd: col(0xffa040, 0.2), gravity: 0, drag: 0.5,
      });
    }
  }
}

/** a lit book's glow off again (as it's taken up: its material shared with nothing else) */
function unlight(k: number): void {
  study.closedGlow[k]?.emissive.setHex(0);
  if (study.closedGlow[k]) study.closedGlow[k].emissiveIntensity = 1;
}

/** Where the marker stands: over his lit book while he walks to it. */
function markerAt(): { x: number; y: number; z: number } | null {
  if (!now || now.phase !== 'walk' || !study.group) return null;
  const at = bookAt(now.src, G.player.facing, _book).at;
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
  if (!now) unlight(G.player.slot % STUDY_HEROES);
}

// --- a partner reading, as his game tells it (net/reading.ts: his book and his beat, `readingToSay`) ---

/** the beats a hero at a book is told by, in the order they're said */
const BEATS: readonly BookBeat[] = ['take', 'read', 'put'];
/** a source as a number on the wire: a table's its index, a shelf's book past `SHELF_CODE` */
const SHELF_CODE = 100;
const codeOf = (src: Source): number => (src.kind === 'table' ? src.id : SHELF_CODE + src.id);
const sourceOf = (code: number): Source => (code < SHELF_CODE ? { kind: 'table', id: code } : { kind: 'shelf', id: code - SHELF_CODE });

/** A partner's copy reading: his book and beat as last told, how far into it on this game, his pose's book, and the
 *  gear his model showed before his weapon was put away. */
interface PartnerReading { src: Source; phase: BookBeat; t: number; reading: Reading; gear: Gear }
const partners = new Map<Player, PartnerReading>();

/** What this game's hero is doing at the books, for his partners' games: 0 nothing, else his book and beat in one
 *  number (its code * 3 + the beat's place + 1). */
export function readingToSay(): number {
  if (!now || now.phase === 'walk') return 0;
  return codeOf(now.src) * 3 + BEATS.indexOf(now.phase) + 1;
}

/** Partner `p`'s game says what he's doing at the books (`readingToSay`'s number), as each of his states comes. */
export function heardReading(p: Player, said: number): void {
  const was = partners.get(p);
  if (!said || !study.group || G.arena.room !== 'library') {
    if (was) endPartner(p, was);
    return;
  }
  const src = sourceOf(Math.floor((said - 1) / 3)), phase = BEATS[(said - 1) % 3];
  if (src.kind === 'table' ? !study.spots[src.id] : !heroSlots()[src.id]) return;
  shelfClaims.heroes.set(p.slot, standOf(src).clone());
  if (!was) {
    partners.set(p, { src, phase, t: 0, gear: { ...p.gear }, reading: newReading() });
    p.model.setGear?.({ ...p.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
    return;
  }
  if (codeOf(was.src) !== codeOf(src) || was.phase !== phase) {
    if (codeOf(was.src) !== codeOf(src)) letBook(p, was.src);
    Object.assign(was, { src, phase, t: 0 });
  }
}

/** partner `p` no longer reading: his book put away (back on its shelf), his claim let go, his weapon shown again */
function endPartner(p: Player, was: PartnerReading): void {
  partners.delete(p);
  letBook(p, was.src);
  shelfClaims.heroes.delete(p.slot);
  p.model.setGear?.(was.gear);
}

/** the partners reading now (the lab reads them) */
export const partnersReading = (): ReadonlyMap<Player, { src: Source; phase: StudyPhase }> => partners;

// (a partner gone from the game: his book put away)
on('roomShown', () => { for (const [p, was] of partners) endPartner(p, was); });

// (while he reads: he stands where he is, and E and a click are the prompt's, not a village object's)
heroReading.holds = (p) => p === G.player && reading();
heroReading.pose = (p, dt) => {
  if (!p.model.joints) return;
  const partner = p === G.player ? null : partners.get(p);
  if (partner) {
    partner.t += dt;
    holdBook(p, partner.src, partner.phase, Math.min(partner.t, partner.phase === 'read' ? Infinity : beatsOf(partner.src)[partner.phase === 'take' ? 'take' : 'put']), partner.reading, dt);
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
