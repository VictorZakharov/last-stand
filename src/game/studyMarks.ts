// The study's marks (#964; the study itself is game/study.ts): the lit book outlined while he walks to it, the marker
// over it ("Book 2 of 3"), E Read once he's at it (the village's objects' own prompt), and the scroll shelf pointed
// out on a first visit, its scrolls' glow and its marker. Drawn each frame from `studyFrame` (`markStudy`).
import { Color, Quat, Texture, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { standsAloft } from '../world/ground';
import { study, STUDY_HEROES } from '../world/studyBooks';
import { shelf } from '../world/scrollShelf';
import { bookAt } from './studyBooks';
import { shelfSeen } from './insights';
import { studyAction, studyPlant, studying } from './study';
import { anchorLabel, promptArt, removeLabel, textArt } from '../ui/floaters';
import { isTouch } from '../ui/touch';
import { ORDER, type Label } from '../ui/overlay/layer';
import { OUTLINE } from '../ui/overlay/paint';
import { outline } from '../ui/overlay/outline';

/** the E Read prompt's look over the lit book: the village's objects' own (`syncLabels` in game/village.ts) */
const READ_LOOK = { face: 'display', size: 14, weight: 700, spacing: 0.5, color: '#ffe7b0' } as const;
/** the book to take: outlined as the village's usable things are (the seat E would sit him on, entities/sitting.ts),
 *  and its marker over it (m). It glowed, breathing, with a pooled light and motes over it, and the light and the
 *  bloom lit the books round it as brightly (from Kenneth's play: "too much glowing, just highlight book instead",
 *  "highlight meaning outline") */
const LIT = { outline: 0xffffff, marker: 0.4 };

/** the lit book's marker, and whether the study outlines it now (so it lets go of only its own outline) */
let marker: Label | null = null, markerSaid = '', outlined = false;
/** the gear his model showed before he put his weapon away to read (put back as he's done) */
const _book = { at: new Vec3(), turn: new Quat(), size: new Vec3(), colour: new Color(), map: null as Texture | null, page: 0 };

/** The book to take outlined while he walks to it, and the outline let go of as he takes it or the study ends (only
 *  its own: what else outlines, a seat or a downed partner, is theirs). */
function outlineBook(): void {
  const now = studying();
  const book = now?.phase === 'walk' && !now.waiting ? study.closed[G.player.slot % STUDY_HEROES] : null;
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
  const now = studying();
  if (!now || now.phase !== 'walk' || now.waiting || !study.group) return null;
  const at = bookAt(now.src, _book).at;
  return { x: at.x, y: at.y + LIT.marker, z: at.z };
}

/** The marker's words, painted again only as they change: over the book he's walking to, and E Read at it (on touch
 *  the Use button and the tracker say Read: there's no key). */
function sayMarker(): void {
  const now = studying();
  const walking = !!now && now.phase === 'walk' && !now.waiting;
  const prompts = walking && studyAction() === 'read' && !isTouch();
  const says = !walking ? '' : prompts ? 'E Read' : `Book ${now!.done + 1} of ${now!.books} ▼`;
  if (says === markerSaid) return;
  markerSaid = says;
  if (!says) return;
  marker!.ay = prompts ? 0.5 : 1;
  marker!.show(prompts ? promptArt('E', 'Read', READ_LOOK)
    : textArt(says, { face: 'display', size: 15, weight: 700, spacing: 0.5, color: '#ffd166', shadows: OUTLINE }));
}

/** what the book's marker says now (the lab reads it): its words, or `E Read` */
export const studyMarkerSaid = (): string => markerSaid;

// --- the scroll shelf pointed out on a first visit (from Kenneth's play: point the way until it's been used) ---

/** the shelf's highlight: its scrolls' glow (warm, breathing slower than once in 2 s: the flash rule) and its marker */
const SHELF_LIT = { colour: 0xffb050, strength: 0.55, breathe: 0.3, period: 2.6, says: 'Scrolls of Foes: study here ▼' };
let shelfMarker: Label | null = null, shelfMarkerSaid = false, shelfMarkerClamps = false;

/** Whether the scroll shelf is pointed out now: in the library, while the hero has never used it, and no study on. */
export const shelfLit = (): boolean =>
  !!shelf.glow && G.arena.room === 'library' && !studying() && (!shelfSeen() || studyPlant.shelfStays);

/** Where the shelf's marker stands (world), while it's pointed out. */
function shelfMarkerAt(): { x: number; y: number; z: number } | null {
  // (from the shelf's own floor alone: from the gallery it named what stands under him)
  if (!shelfLit() || !study.group || standsAloft()) return null;
  const at = study.group.localToWorld(shelf.at.clone());
  return { x: at.x, y: at.y, z: at.z };
}

/** the shelf's marker (the lab reads where it stands) */
export const shelfMarkerShown = (): Label | null => shelfMarker;

/** The shelf's glow and marker for this frame. The marker stands over the shelf alone, never held at the screen's
 *  edge as the tutorial's are (`anchorLabel`'s clamp): the shelf is in the room he's in, and looking elsewhere it
 *  stood pinned at the edge over whatever was there (from play, the owner: "make this hidden while looking
 *  elsewhere"). */
function pointOutShelf(): void {
  if (shelfMarker && shelfMarkerClamps !== studyPlant.markerClamps) {
    removeLabel(shelfMarker);
    shelfMarker = null;
    shelfMarkerSaid = false;
  }
  shelfMarkerClamps = studyPlant.markerClamps;
  shelfMarker ??= anchorLabel(ORDER.marker, shelfMarkerAt, shelfMarkerClamps || 'fade');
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

/** The study's marks for this frame: the book's marker and outline, the shelf pointed out. */
export function markStudy(): void {
  marker ??= Object.assign(anchorLabel(ORDER.marker, markerAt, true), { ay: 1 });
  sayMarker();
  pointOutShelf();
  outlineBook();
}
