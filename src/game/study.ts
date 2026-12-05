// Studying a foe in the library (#964; the Insights themselves are game/insights.ts, the table data/insights.ts). Picked
// at the scroll shelf (ui/screens/study), a study is a few books of the shelves read in turn: the hero walks to the one
// outlined for him himself (from Kenneth: the player walks there, so it's shown clearly, marked, and one at a time), and takes
// it, reads it and puts it back on Brother Hollis's own beats, posed as Hollis is (game/studyBooks.ts `readerOf`:
// from Kenneth's play, "I want EXACT animation from Hollis, not similar"), his weapon put away meanwhile, a fact or a
// tip about the foe shown as he reads. The
// last book read, the Insight is learnt (on at once, or asked which to switch off past five). While he reads, any key,
// click or touch asks whether he leaves his studies (`studyPrompt`: F or a click leaves, keeping nothing; with no more
// input for a moment it goes and he reads on). Each hero's own: in co-op a hero's books are the spots his slot has
// (`spotsFor`), never a partner's, and his reading is told to the other games in his state (`readingOf`, net).
import { Color, Quat, Texture, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { on, emit } from '../events';
import { input, wasPressed } from '../core/input';
import { cameraYaw, holdEyesBy, turnBy, viewMode } from '../core/renderer';
import { heroReading } from '../entities/heroReading';
import { eyesOf } from '../entities/models/readPose';
import { poseByAct } from '../entities/models/actPose';
import { study, STUDY_HEROES } from '../world/studyBooks';
import { shelfClaims } from '../world/shelfSlots';
import { beatOf, bookAt, dropReaders, heroSlots, letBook, pickSource, readerOf, relaxedFor, showLit, standOf, standWorld, type BookBeat, type Reader, type Source } from './studyBooks';
import { shelf } from '../world/scrollShelf';
import { takeKeyWhen, takeClickWhen } from './keyTakers';
import { INSIGHTS, INSIGHT_DEFS } from '../data/insights';
import { insightLasts, known, learn, roomForMore, shelfSeen, studyLength } from './insights';
import { anchorLabel, textArt } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { OUTLINE } from '../ui/overlay/paint';
import { outline } from '../ui/overlay/outline';
import type { EnemyId } from '../data/enemies';
import type { Player } from '../entities/player';
import type { Gear } from '../types';

/** how near Hollis's stand for his book he begins (m), or nearer than `stuck` once his walk has brought him to a
 *  stand (m, and m/s: something in his way), and how fast he's eased onto it as he begins (1/s): his beats are
 *  Hollis's from Hollis's place */
const ARRIVE = { near: 0.12, stuck: 0.6, still: 0.08, ease: 6 };
/** how fast the close views' camera swings round behind him as he takes the book (1/s): turned to it, he faced the
 *  camera, which came in on his face and hands (from Kenneth's clip) */
const CAMERA_SWING = 3;
/** the keys and buttons that move the camera, which never ask whether he leaves (V and the mouse's middle and right
 *  buttons, Alt's cursor): a change of view raised "Leave your studies?" in Kenneth's clip */
const CAMERA_KEYS = new Set(['v', 'mouse1', 'mouse2', 'altleft', 'altright']);
/** the book to take: outlined as the village's usable things are (the seat E would sit him on, entities/sitting.ts),
 *  and its marker over it (m). It glowed, breathing, with a pooled light and motes over it, and the light and the
 *  bloom lit the books round it as brightly (from Kenneth's play: "too much glowing, just highlight book instead",
 *  "highlight meaning outline") */
const LIT = { outline: 0xffffff, marker: 0.4 };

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
  /** whether his reader has read this book yet (its beats after are its put-back) */
  readSeen: boolean;
  /** whether the Insight is learnt already (its last book read, put back still to come), and the one to ask about
   *  switching off for it, five being on */
  learnt: boolean;
  askOff: EnemyId | null;
  /** the camera's yaw as the take's swing behind him last left it (null: the swing is done, or the player turned the
   *  camera himself, which ends it: the camera is his to orbit from then, as it is while he reads) */
  swingLeft: number | null;
}

/** the study under way (none: he isn't studying) */
let now: Study | null = null;
/** the leave prompt: shown till when (G.time), and whether it's up */
const prompt = { until: -1 };
/** the lit book's marker, and whether the study outlines it now (so it lets go of only its own outline) */
let marker: Label | null = null, markerSaid = '', outlined = false;
/** the gear his model showed before he put his weapon away to read (put back as he's done) */
let shownGear: Gear | null = null;
/** what the study has said as it ended, for the UI (ui/screens/study): the foe learnt, or left */
export const studyNews = { learnt: null as EnemyId | null, left: false, askOff: null as EnemyId | null, learnings: 0 };
/** a harness's planted faults (`lab insights --canary`): the leave prompt held up for good once raised, the scroll
 *  shelf's first-visit highlight kept on after it's been used, the hero snapped 10 cm to and fro as he takes a book
 *  up (4 cm, under the camera's smoothing, read at the measure's limit and went unseen in a run that took other
 *  books), the first person's eyes left off the book (`blind`), the take's swing kept on over the player's own turn
 *  (`swingStays`), the view through the eyes turning his body as it did before the free look (`lookTurnsBody`, with
 *  core/renderer.ts's `lookFreeWhileHeld(false)`) */
export const studyPlant = {
  promptStays: false, shelfStays: false, snap: false, armed: false, cameraAsks: false, blind: false, swingStays: false,
  lookTurnsBody: false,
};

export const studying = (): Study | null => now;
/** whether the leave prompt is up */
export const studyPrompt = (): boolean => !!now && now.phase !== 'walk' && (prompt.until > G.time || (studyPlant.promptStays && prompt.until > 0));
/** whether the local hero stands reading (his keys ask whether he leaves) */
export const reading = (): boolean => !!now && now.phase !== 'walk';

/** Whether a study can begin: the library built, he's in it, and nothing else under way. */
export const canBeginStudy = (): boolean => !!study.group && study.spots.length > 0 && G.arena.room === 'library' && !now;

/** A study of `foe` begun by the local hero: its first book lit. */
export function beginStudy(foe: EnemyId): boolean {
  if (!canBeginStudy() || !INSIGHT_DEFS[foe]) return false;
  const p = G.player, { read, books } = studyLength(foe), used = new Set<string>();
  const src = pickSource(p, used);
  if (!src) return false;
  now = { foe, src, used, read: [], done: 0, books, each: read / books, phase: 'walk', t: 0, readSeen: false, learnt: false, askOff: null,
    swingLeft: null };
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

/** what the study shows put away: the book (back on its shelf), its marker, his claim at the shelves; his weapon
 *  back */
function putAway(src: Source | null): void {
  readerOf(G.player)?.rounds.stand();
  letBook(G.player, src);
  shelfClaims.heroes.delete(G.player.slot);
  if (shownGear) { G.player.model.setGear?.(shownGear); shownGear = null; }
}

/** the next book shown for him where it stands (outlined while he walks to it: `outlineBook`); his claim on its place */
function lightBook(): void {
  if (!now) return;
  const p = G.player;
  showLit(p, now.src);
  shelfClaims.heroes.set(p.slot, standOf(now.src).clone());
}

/** The Insight of `foe` learnt as its study ends: switched on, or, with five on, the player asked which to switch off
 *  (ui/screens/insights: `askOff`). */
function finish(): void {
  const s = now!;
  if (!s.learnt) learnNow(s);
  now = null;
  putAway(null);
  studyNews.askOff = s.askOff;
  emit('studyChanged');
}

/** The Insight learnt as the study's last book is read, before he puts it back (from Kenneth's play: "should be more
 *  clear when fully learned, maybe pop up saying completed"): told to the UI by `studyNews.learnings`, its count of
 *  Insights learnt, which the pop-up follows (ui/screens/study/learnt.ts). Left during the put-back, it stays
 *  learnt. */
function learnNow(s: Study): void {
  const wasOn = !!known(s.foe)?.on && insightLasts(s.foe);
  learn(s.foe);
  s.learnt = true;
  s.askOff = !wasOn && !known(s.foe)?.on && !roomForMore() ? s.foe : null;
  studyNews.learnt = s.foe;
  studyNews.learnings++;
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
const _dir = new Vec3(), _hero = new Vec3();

/** a yaw in the world (a hero's facing) as the library's room has it, and back */
function roomYaw(worldYaw: number): number {
  _dir.set(Math.sin(worldYaw), 0, Math.cos(worldYaw)).transformDirection(study.group!.matrixWorld.clone().invert());
  return Math.atan2(_dir.x, _dir.z);
}
function worldYaw(yaw: number): number {
  _dir.set(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(study.group!.matrixWorld);
  return Math.atan2(_dir.x, _dir.z);
}

/** how near behind him the swing leaves the camera before it's done (rad) */
const SWING_DONE = 0.02;

/** A step of the take's swing round behind him, ended as it gets there or as the player turns the camera himself. */
function swingBehind(s: Study, p: Player, dt: number): void {
  const turned = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  if (!studyPlant.swingStays && Math.abs(turned(cameraYaw(), s.swingLeft!)) > 1e-4) { s.swingLeft = null; return; }
  bookAt(s.src, _book);
  const behind = Math.atan2(_book.at.x - p.pos.x, _book.at.z - p.pos.z) + Math.PI;
  const off = turned(behind, cameraYaw());
  if (Math.abs(off) < SWING_DONE && !studyPlant.swingStays) { s.swingLeft = null; return; }
  turnBy(off * Math.min(1, CAMERA_SWING * dt));
  s.swingLeft = cameraYaw();
}

/** The study's frame for the local hero (`dt` his pose's): his walk's end, his reader's beats, the prompt, the books. */
function step(p: Player, dt: number, reader: Reader): void {
  const s = now!;
  // (out of the library, or a run begun: the study left)
  if (G.arena.room !== 'library' || G.mode !== 'menu') { leaveStudy(); return; }
  s.t += dt;
  if (s.phase === 'walk') {
    const at = standWorld(s.src);
    const off = Math.hypot(at.x - p.pos.x, at.z - p.pos.z), still = Math.hypot(p.vel.x, p.vel.z) < ARRIVE.still;
    if (off < ARRIVE.near || (off < ARRIVE.stuck && still)) {
      s.phase = 'take'; s.t = 0; s.readSeen = false; p.walkTo = null;
      s.swingLeft = cameraYaw();
      // (his lit book back on its shelf, unlit: Hollis's beats take it from there)
      letBook(p, s.src);
      reader.rounds.readBook(heroSlots()[s.src.id], s.each, roomYaw(p.facing));
    }
  }
  if (s.phase !== 'walk') {
    // (eased onto Hollis's stand for the book, where his beats are made from: his keys move him nowhere meanwhile)
    const at = standWorld(s.src), k = Math.min(1, ARRIVE.ease * dt);
    p.pos.x += (at.x - p.pos.x) * k;
    p.pos.z += (at.z - p.pos.z) * k;
    if (studyPlant.snap && s.phase === 'take') p.pos.x += Math.floor(s.t * 60) % 2 ? 0.1 : -0.1;
    putWeaponAway(p);
    // (his beats, Hollis's, from where he stands: they turn him, and his facing is theirs)
    reader.rounds.update(dt, _hero.set(p.pos.x, 0, p.pos.z), false, 0);
    p.facing = worldYaw(reader.rounds.at.yaw);
    // (over the shoulder or through the eyes, the camera swings round behind him once as he takes it, to look over
    // his shoulder at the book, and is the player's from then: held behind him every frame, it couldn't be orbited
    // round him till he read, from Kenneth's play)
    if (s.phase === 'take' && viewMode() !== 'top' && (s.swingLeft !== null || studyPlant.swingStays)) swingBehind(s, p, dt);
    // (the prompt: any input asks; F, or a click on it, leaves; none for a moment, and he reads on)
    if (studyPrompt() && wasPressed('f')) { leaveStudy(); return; }
    if (anyInput()) prompt.until = G.time + INSIGHTS.prompt;
    const beat = beatOf(reader.rounds.doing, s.readSeen);
    if (beat === 'read' && s.phase === 'take') { s.phase = 'read'; s.t = 0; s.readSeen = true; emit('studyChanged'); }
    else if (beat === 'put' && s.phase === 'read') {
      s.phase = 'put';
      s.t = 0;
      if (s.done + 1 >= s.books && !s.learnt) learnNow(s);
    }
    else if (beat === 'done' && s.readSeen) {
      s.read.push(s.src);
      s.done++;
      if (s.done >= s.books) { finish(); return; }
      const next = pickSource(p, s.used);
      if (!next) { finish(); return; }
      s.src = next;
      s.phase = 'walk'; s.t = 0; s.readSeen = false;
      lightBook();
      emit('studyChanged');
    }
  }
}

/** The book to take outlined while he walks to it, and the outline let go of as he takes it or the study ends (only
 *  its own: what else outlines, a seat or a downed partner, is theirs). */
function outlineBook(): void {
  const book = now?.phase === 'walk' ? study.closed[G.player.slot % STUDY_HEROES] : null;
  if (book?.visible) {
    outline(book, LIT.outline, 1);
    outlined = true;
  } else if (outlined) {
    outline(null);
    outlined = false;
  }
}

/** whether the study outlines a book now (the lab reads it) */
export const bookOutlined = (): boolean => outlined;

/** Where the marker stands: over his lit book while he walks to it. */
function markerAt(): { x: number; y: number; z: number } | null {
  if (!now || now.phase !== 'walk' || !study.group) return null;
  const at = bookAt(now.src, _book).at;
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
  outlineBook();
}

// --- a partner reading, as his game tells it (net/reading.ts: his book and his beat, `readingToSay`) ---

/** the beats a hero at a book is told by, in the order they're said */
const BEATS: readonly BookBeat[] = ['take', 'read', 'put'];
/** a source as a number on the wire: a shelf's book past `SHELF_CODE` (a table's, once, under it) */
const SHELF_CODE = 100;
const codeOf = (src: Source): number => SHELF_CODE + src.id;
const sourceOf = (code: number): Source | null => (code < SHELF_CODE ? null : { kind: 'shelf', id: code - SHELF_CODE });

/** A partner's copy reading: his book and beat as last told, and the gear his model showed before his weapon was put
 *  away. His copy takes, reads and puts back his book on his own reader here, Hollis's beats, read till his game says
 *  he puts it back. */
interface PartnerReading { src: Source; phase: BookBeat; gear: Gear }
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
  const src = said ? sourceOf(Math.floor((said - 1) / 3)) : null;
  if (!src || !study.group || G.arena.room !== 'library' || !heroSlots()[src.id]) {
    if (was) endPartner(p, was);
    return;
  }
  const phase = BEATS[(said - 1) % 3], reader = readerOf(p);
  if (!reader) return;
  shelfClaims.heroes.set(p.slot, standOf(src).clone());
  if (!was || codeOf(was.src) !== codeOf(src)) {
    // (a new book: taken on Hollis's beats, read till his game says he puts it back)
    if (!was) {
      partners.set(p, { src, phase, gear: { ...p.gear } });
      p.model.setGear?.({ ...p.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
    } else Object.assign(was, { src, phase });
    reader.rounds.readBook(heroSlots()[src.id], Infinity, roomYaw(p.facing));
    if (phase === 'put') reader.rounds.endRead();
    return;
  }
  if (was.phase !== phase && phase === 'put') reader.rounds.endRead();
  was.phase = phase;
}

/** partner `p` no longer reading: his book put back on its shelf, his claim let go, his weapon shown again */
function endPartner(p: Player, was: PartnerReading): void {
  partners.delete(p);
  readerOf(p)?.rounds.stand();
  letBook(p, was.src);
  shelfClaims.heroes.delete(p.slot);
  p.model.setGear?.(was.gear);
}

/** the partners reading now (the lab reads them) */
export const partnersReading = (): ReadonlyMap<Player, { src: Source; phase: StudyPhase }> => partners;

// (a partner gone from the game: his book put away)
on('roomShown', () => { for (const [p, was] of partners) endPartner(p, was); });

/** hero `p` posed by his reader's act (or let go of to his model's own as he's done) */
function poseReader(p: Player, reader: Reader, dt: number, on: boolean): void {
  const j = p.model.joints!, hands = p.model.hands!;
  poseByAct(j, hands, eyesOf(j.head), reader.act, dt, reader.pose, on);
  // (the shut book in his hand once his pose is made, as Hollis's is)
  if (on) reader.rounds.held();
}

/** through the eyes at a book, how the view follows his work (from Kenneth, k8: "In first person, camera starts to
 *  shake very aggressively, should be smooth... Cam should follow hands roughly"): it looks at the hands at work and
 *  the book in them, and at his head's own look while none is, its aim eased over `aim` s; it comes onto that aim and
 *  onto his eyes' place by springs that settle without overshoot (`look`, `place`: about the time each takes to come
 *  most of the way), so his head's bob, a hand's quick move and a page's turn move the view slowly and never shake it.
 *  It was kept at once on the hands' edge of the view and on his head's look, his head's heading read off a look
 *  tipped near straight down (a hair's sway of it swung the view round), and through his eyes the view shook 4 times
 *  a second, its turn changing by up to 24 thousand deg/s² (`lab insights --shake`). Its pitch is held within
 *  `lowest` and `highest` (rad): looking near straight down, a turn round is a roll of the picture, and the work under
 *  his eyes is still in view at `lowest`, the view 66 degrees high. Its heading follows the work only as far as the
 *  work lies out from under his eyes (`under` to `out`: the level share of the way to it), as straight under them
 *  its heading is none, and swung the view round as a hand passed under (rolled 110 to 180 deg/s). */
const EYES_FOLLOW = { aim: 0.15, look: 0.3, place: 0.2, lowest: -1.3, highest: 1.1, under: 0.15, out: 0.45 };
/** the work held in view: a hand followed at least `from` and the book are kept within `within` of the view's half
 *  height from its middle, the aim lowered or raised to them (Kenneth: "Cam should follow hands roughly") */
const EYES_KEEP = { from: 0.5, within: 0.7 };
const _keepAt = new Vec3();
/** a hand's reach from which the view begins to follow it, and from which it follows it wholly: as it starts to move,
 *  before it's at work (0.3, where `lab insights --eyes` holds it to the view), so the view has turned to it by then */
const AT_WORK = { from: 0.05, wholly: 0.35 };
/** how far ahead of his eyes' joints the view stands (m), clear of his face */
const EYES_AHEAD = 0.04;
const _eyeAt = new Vec3(), _eyeQ = new Quat(), _aimAt = new Vec3(), _work = new Vec3();
/** the view through the eyes as it follows (none: not since he came to a book): its aim, its look and its place, each
 *  with its speed, and the game's time it was last moved at */
let eyesView: {
  aimYaw: number; aimPitch: number; yaw: number; pitch: number; yawSpeed: number; pitchSpeed: number;
  at: Vec3; atSpeed: Vec3; t: number;
} | null = null;

/** `a` less `b` as the nearer way round (rad) */
const roundTo = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** One step of a spring onto `target` that settles without overshoot in about `settle` s (Game Programming Gems 4's
 *  smooth damp, stable at any step): the value and its speed after `dt`. */
function settleOn(value: number, speed: number, target: number, settle: number, dt: number): [number, number] {
  const omega = 2 / settle, x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const off = value - target, pull = (speed + omega * off) * dt;
  return [target + (off + pull) * decay, (speed - omega * pull) * decay];
}

/** the way `look` goes as a heading and a pitch (rad) */
const headingOf = (look: Vec3): number => Math.atan2(look.x, look.z);
const pitchOf = (look: Vec3): number => Math.asin(Math.max(-1, Math.min(1, look.y)));

/** How far the view follows a hand of `reach` (0 none, 1 wholly), eased between `AT_WORK`'s two. */
function followsHand(reach: number): number {
  const k = Math.max(0, Math.min(1, (reach - AT_WORK.from) / (AT_WORK.wholly - AT_WORK.from)));
  return k * k * (3 - 2 * k);
}

/** His eyes and their look while he's at a book (`holdEyesBy`): the view through the eyes is his head's place,
 *  looking at his work as `EYES_FOLLOW` says (from Kenneth's play: his hands showed as he gripped the book, then went,
 *  the view his own and the hands placed under it while the book stayed in the world). */
function eyesAtBook(p: Player, at: Vec3, look: Vec3): boolean {
  const reader = now && now.phase !== 'walk' ? readerOf(p) : null;
  const j = p.model.joints;
  if (!reader || !j || studyPlant.blind) { eyesView = null; return false; }
  const eyes = eyesOf(j.head);
  at.set(0, 0, 0);
  if (eyes.length) { for (const e of eyes) at.add(e.getWorldPosition(_eyeAt)); at.divideScalar(eyes.length); }
  else j.head.getWorldPosition(at);
  look.set(0, 0, 1).applyQuaternion(j.head.getWorldQuaternion(_eyeQ)).normalize();
  at.addScaledVector(look, EYES_AHEAD);
  // (where his work is: each hand by how far out it is, the book in them by the more of the two)
  const left = followsHand(reader.act.reachL), right = followsHand(reader.act.reachR), work = Math.max(left, right);
  _work.set(0, 0, 0);
  let weight = 0;
  // (each point's pitch from his eyes kept too, so the aim can be lowered or raised to hold them all in view)
  let lowestAt = Infinity, highestAt = -Infinity;
  const weigh = (point: Vec3, w: number): void => {
    _work.addScaledVector(point, w);
    weight += w;
    if (w < EYES_KEEP.from) return;
    const towards = pitchOf(_keepAt.copy(point).sub(at).normalize());
    lowestAt = Math.min(lowestAt, towards);
    highestAt = Math.max(highestAt, towards);
  };
  if (left > 0) weigh(j.handL.getWorldPosition(_aimAt), left);
  if (right > 0) weigh(j.handR.getWorldPosition(_aimAt), right);
  const k = p.slot % 4;
  const book = study.open[k]?.visible ? study.open[k] : study.closed[k]?.visible ? study.closed[k] : null;
  if (book && work > 0) weigh(book.getWorldPosition(_aimAt), work);
  let aimYaw = headingOf(look), aimPitch = pitchOf(look);
  if (weight > 0) {
    _work.multiplyScalar(1 / weight).sub(at).normalize();
    const level = Math.hypot(_work.x, _work.z);
    const out = Math.max(0, Math.min(1, (level - EYES_FOLLOW.under) / (EYES_FOLLOW.out - EYES_FOLLOW.under)));
    aimYaw += roundTo(headingOf(_work), aimYaw) * work * out;
    aimPitch += (pitchOf(_work) - aimPitch) * work;
    // (a hand or the book further down or up than the view's edge less a margin brings the aim to it)
    const reach = EYES_KEEP.within * (G.camera.fov * Math.PI / 360);
    if (lowestAt < aimPitch - reach) aimPitch = lowestAt + reach;
    else if (highestAt > aimPitch + reach) aimPitch = highestAt - reach;
  }
  aimPitch = Math.max(EYES_FOLLOW.lowest, Math.min(EYES_FOLLOW.highest, aimPitch));
  if (!eyesView) {
    eyesView = {
      aimYaw, aimPitch, yaw: aimYaw, pitch: aimPitch, yawSpeed: 0, pitchSpeed: 0,
      at: at.clone(), atSpeed: new Vec3(), t: G.time,
    };
  }
  const v = eyesView, dt = Math.max(0, Math.min(0.1, G.time - v.t));
  v.t = G.time;
  // (the aim eased first, so a jump of it, his head's snap to the case, comes to the springs as a glide)
  const ease = 1 - Math.exp(-dt / EYES_FOLLOW.aim);
  v.aimYaw += roundTo(aimYaw, v.aimYaw) * ease;
  v.aimPitch += (aimPitch - v.aimPitch) * ease;
  [v.yaw, v.yawSpeed] = settleOn(v.yaw, v.yawSpeed, v.yaw + roundTo(v.aimYaw, v.yaw), EYES_FOLLOW.look, dt);
  [v.pitch, v.pitchSpeed] = settleOn(v.pitch, v.pitchSpeed, v.aimPitch, EYES_FOLLOW.look, dt);
  for (const axis of ['x', 'y', 'z'] as const) {
    [v.at[axis], v.atSpeed[axis]] = settleOn(v.at[axis], v.atSpeed[axis], at[axis], EYES_FOLLOW.place, dt);
  }
  at.copy(v.at);
  look.set(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
  return true;
}

// (while he reads: he stands where he is, and E and a click are the prompt's, not a village object's)
heroReading.holds = (p) => p === G.player && reading();
// (the mouse and a drag look round from his eyes, core/renderer.ts's free look, and never turn him: #964)
heroReading.keepsFacing = (p) => heroReading.holds(p) && !studyPlant.lookTurnsBody;
/** the view through the eyes held to the local hero's at a book (`eyesAtBook`): a harness puts it back after one
 *  of its own */
export const heroEyes = (at: Vec3, look: Vec3): boolean => eyesAtBook(G.player, at, look);
holdEyesBy(heroEyes);
heroReading.relaxed = (p) => ((p === G.player ? !!now : partners.has(p)) ? relaxedFor() : null);
heroReading.pose = (p, dt) => {
  if (!p.model.joints || !p.model.hands || !study.group || G.arena.room !== 'library') return;
  const reader = readerOf(p);
  if (!reader) return;
  if (p !== G.player) {
    const partner = partners.get(p);
    if (partner) reader.rounds.update(dt, _hero.set(p.pos.x, 0, p.pos.z), false, 0);
    poseReader(p, reader, dt, !!partner);
    return;
  }
  if (now) step(p, dt, reader);
  poseReader(p, reader, dt, !!now && now.phase !== 'walk');
};
takeKeyWhen(() => reading());
takeClickWhen(() => reading());
// (a run begun, or the hero changed: the study left)
on('waveStarted', () => leaveStudy());
on('roomShown', (room) => { if (room !== 'library') { leaveStudy(); dropReaders(); } });
