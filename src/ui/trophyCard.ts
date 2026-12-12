// A beaten boss's trophy or Hollis's circlet in the house of records, pointed at: a card of what it was (world/houses/records.ts watches its
// trophies with it, a frame at a time while the room is shown). The mouse's pointer from above, the crosshair through
// the eyes and over the shoulder (Alt's cursor there too, `pointOf`), and on touch a tap on the trophy, which pins the
// card until the next tap, as the floor's items' cards are (game/groundItems.ts). The card is the game's tooltip
// (ui/tooltip.ts: kept within the window at every size, at the lobby's scale), its words read from the boss's own data:
// its name and part (data/foes/<boss>.ts, its guide note's `role`), where it comes (the guide's own reading of the
// battlegrounds, ui/guide/foes.ts `bossComesIn`), the first of its note's lines, and how often it fell, or the circlet's
// own (ui/artifactCard.ts): nothing is written twice; the profile keeps no date a boss first fell, so the card gives none.
// A curio on display there (world/homeDecor.ts) pointed at, or tapped, the same way shows its name alone, small, in
// the same tooltip (from play, Kenneth's: "hovering a curio on display shows its name only, small. Nothing else").
import { Node, Raycaster, Vec2 } from '../engine/api/index.ts';
import { G } from '../state';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { FOE_NOTES } from '../data/guide';
import { TROPHIES } from '../data/houses';
import { DECOR, type DecorId } from '../data/decor';
import { homeDecor } from '../world/homeDecor';
import { cursorRay, input } from '../core/input';
import { bossComesIn } from './guide/foes';
import { css } from './guide/parts';
import { altCursorOn, pointOf } from './altCursor';
import { hideTooltip, moveTooltip, showTooltipAt, type TooltipContent } from './tooltip';
import { inOwnHouseRoom } from '../game/home';

/** A trophy or artifact shown in the room, and the card it shows: a boss's trophy (`id` its boss), the circlet or the
 *  medallion. */
export interface TrophyShown { id: string; trophy: Node; card: () => TooltipContent }

/** the furthest from the camera a trophy is pointed at (m): from above, where the camera stands furthest off, and
 *  more (at 12 the top view's camera was too far off to point at any) */
const REACH = 60;
/** the note's lines the card gives: its first, and the next while they come to fewer than this many letters */
const LEAD_LETTERS = 110;
/** the class every trophy card's box has, by which the tooltip is told to be this card's (a curio's name's too) */
const CARD_CLASS = 'trophy-card';

/** What's pointed at: a trophy shown (or Hollis's circlet, as a trophy entry) or a curio on display. */
type Pointed = { trophy: TrophyShown } | { curio: DecorId };
/** A name for what's pointed at, to tell one from the next: the shown id, or `curio:` and the curio's. */
const keyOf = (p: Pointed): string => ('trophy' in p ? p.trophy.id : `curio:${p.curio}`);

/** what the card shows now (`keyOf`), whether it's pinned (a tap's), and the trophies the room has shown */
let showing: string | null = null;
let pinned = false;
let shownNow: () => TrophyShown[] = () => [];
let bound = false;
/** why the last frame showed what it did, for tools/lab `trophies` */
let said = 'not watched yet';
/** where the last tap in the room landed, and on what */
let tapSaid = 'no tap yet';
const ray = new Raycaster();
const ndc = new Vec2();
/** Text made safe for the card's markup. */
const plain = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The first of a note's sentences, and the next while the two stay short. */
function leadOf(does: string): string {
  const sentences = does.match(/[^.!?]+[.!?]+/g) ?? [does];
  let lead = sentences[0].trim();
  if (sentences[1] && lead.length + sentences[1].length < LEAD_LETTERS) lead += ` ${sentences[1].trim()}`;
  return lead;
}

/** The card of boss `boss`'s trophy, its boss fallen `slain` times. */
export function trophyCardOf(boss: EnemyId, slain: number): TooltipContent {
  const def = ENEMIES[boss];
  const note = FOE_NOTES[boss as Exclude<EnemyId, 'dummy'>];
  const trophy = TROPHIES[boss];
  const colour = css(trophy?.trim ?? def.accent ?? 0xc89a4a);
  const comes = bossComesIn(boss);
  const html = `<div class="tt-card ${CARD_CLASS}" style="--c:${colour}" data-boss="${boss}">`
    + `<div class="tt-name" style="color:${colour}">${plain(def.pair ?? def.name)}</div>`
    + (note ? `<div class="tt-type">${plain(note.role)}</div>` : '')
    + (comes ? `<div class="tt-stat implicit">${plain(comes)}</div>` : '')
    + (note ? `<div class="tt-desc">${plain(leadOf(note.does))}</div>` : '')
    + `<div class="tt-foot">${plain(trophy?.name ?? '')} · Slain ${slain} ${slain === 1 ? 'time' : 'times'}</div>`
    + '</div>';
  return { html, color: colour };
}

/** A curio's name alone, small (`.curio-name`). */
export function curioNameOf(id: DecorId): TooltipContent {
  return { html: `<div class="tt-card ${CARD_CLASS} curio-name" data-curio="${id}">${plain(DECOR[id].name)}</div>`, color: '' };
}

/** The card of what's pointed at: the entry's own card, or a curio's name. */
const cardOf = (p: Pointed): TooltipContent => ('trophy' in p ? p.trophy.card() : curioNameOf(p.curio));

/** Whether `o` is seen: it and every group it's in shown (a bookcase's curio goes with the west wall as the camera
 *  cuts it away, and a ray meets what's hidden too). */
function seen(o: Node): boolean {
  for (let at: Node | null = o; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** Whether the hero stands where things are pointed at: the house of records (its trophies) or his own house (its
 *  curios, world/homeDecor.ts). */
const pointedRoom = (): boolean => !!G.arena?.room && inOwnHouseRoom(G.arena.room);

/** What's drawn under (`x`, `y`) on the page, a trophy of those shown or a curio on display, the nearer, within
 *  `REACH` of the camera; null for none. */
function pointedAt(x: number, y: number): Pointed | null {
  const shown = shownNow();
  const curios = homeDecor().filter((p) => p.shown && seen(p.piece));
  if (!shown.length && !curios.length) return null;
  ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  G.camera.updateMatrixWorld();
  ray.setFromCamera(ndc, G.camera);
  ray.far = REACH;
  const hit = ray.intersectObjects([...shown.map((s) => s.trophy), ...curios.map((p) => p.piece)], true)
    .find((h) => seen(h.object));
  if (!hit) return null;
  const trophy = shown.find((s) => isWithin(hit.object, s.trophy));
  if (trophy) return { trophy };
  const curio = curios.find((p) => isWithin(hit.object, p.piece));
  return curio ? { curio: curio.id } : null;
}

/** Whether `object` is `group` or within it. */
function isWithin(object: Node, group: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (o === group) return true;
  return false;
}

/** Whether the tooltip shows this card now (another may have taken its place: an item's, a skill's). */
const cardShown = (): boolean => {
  const tooltip = document.getElementById('tooltip');
  return !!tooltip && !tooltip.classList.contains('hidden') && !!tooltip.querySelector(`.${CARD_CLASS}`);
};

/** The card put away, if it's this one showing. */
function close(): void {
  if (showing && cardShown()) hideTooltip();
  showing = null;
  pinned = false;
  G.renderer.domElement.style.cursor = '';
}

/** Where the pointer is on the page for a trophy (css px): the mouse's, or under mouse look the crosshair's (or Alt's
 *  cursor); none on touch, or with the pointer on a part of the page. */
function pointerNow(): { clientX: number; clientY: number } | null {
  if (input.touchMode || input.mouse.overUI) return null;
  if (input.centerAim) {
    if (!altCursorOn()) return { clientX: innerWidth / 2, clientY: innerHeight / 2 };
    return pointOf(new MouseEvent('mousemove', { clientX: input.mouse.x, clientY: input.mouse.y }));
  }
  return cursorRay() ? { clientX: input.mouse.x, clientY: input.mouse.y } : null;
}

/** a tap: at most this long (ms) and this far (css px) from where it went down; the stick's pad takes a press that's
 *  longer or moves, and a tap there is a trophy's (as the pad lets a tap on the performance overlay through) */
const TAP = { ms: 300, near: 12 };

/** The card of the thing at (`x`, `y`), pinned till the next tap, if one is there. */
function tapAt(x: number, y: number, on: string): boolean {
  const found = pointedAt(x, y);
  const met = found ? keyOf(found) : `no trophy of ${shownNow().length} shown`;
  tapSaid = `a tap at ${Math.round(x)}, ${Math.round(y)} on ${on}: ${met}`;
  if (!found) return false;
  showTooltipAt(cardOf(found), { clientX: x, clientY: y }, true);
  showing = keyOf(found);
  pinned = true;
  return true;
}

/**
 * A tap on a trophy shows its card, pinned till the next tap (heard after the tooltip's own, which puts away the last
 * pinned card: both are the document's). On the world itself the press is the card's alone: no walk. On the move
 * stick's pad, which lies over the left half of the screen, the press stays the stick's and a short, still one is
 * taken as the tap as it lifts: a trophy on the left of the screen was out of a finger's reach.
 */
function bindTap(): void {
  const pad = document.getElementById('touch-pad');
  let pressed: { id: number; x: number; y: number; t: number } | null = null;
  document.addEventListener('pointerdown', (e) => {
    pressed = null;
    if (e.pointerType !== 'touch' || !pointedRoom()) return;
    if (pad && e.target === pad) {
      pressed = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      return;
    }
    if (e.target !== G.renderer.domElement) {
      const target = e.target as Element | null;
      tapSaid = `a tap on ${target?.id ? `#${target.id}` : target?.tagName.toLowerCase() ?? 'nothing'}`;
      return;
    }
    if (!tapAt(e.clientX, e.clientY, 'the world')) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  document.addEventListener('pointerup', (e) => {
    const was = pressed;
    pressed = null;
    if (!was || was.id !== e.pointerId || !pointedRoom()) return;
    if (e.timeStamp - was.t > TAP.ms || Math.hypot(e.clientX - was.x, e.clientY - was.y) > TAP.near) return;
    tapAt(was.x, was.y, 'the stick\'s pad');
  }, true);
}

/** The card's frame: the trophy under the mouse or the crosshair found, its card shown, followed or put away. */
function frame(): void {
  if (!pointedRoom() || G.mode !== 'menu') {
    said = `not in his house (room ${G.arena?.room}, mode ${G.mode})`;
    if (showing) close();
    return;
  }
  if (showing && !cardShown()) {
    showing = null;
    pinned = false;
  }
  if (pinned) {
    said = 'pinned by a tap';
    return;
  }
  const at = pointerNow();
  const found = at ? pointedAt(at.clientX, at.clientY) : null;
  said = !at ? `no pointer (touch ${input.touchMode}, over the page ${input.mouse.overUI}, aiming ${!!input.aim})`
    : `${found ? `on ${keyOf(found)}` : `on no trophy of ${shownNow().length} shown`} at ${Math.round(at.clientX)}, `
      + `${Math.round(at.clientY)}`;
  if (!found || !at) {
    if (showing) close();
    return;
  }
  if (keyOf(found) !== showing) {
    showTooltipAt(cardOf(found), at);
    showing = keyOf(found);
    G.renderer.domElement.style.cursor = 'var(--cursor-hand)';
  } else moveTooltip(at);
}

/** The house of records' trophies watched for the card: `shown` says those shown now. Returns the room's updater. */
export function watchTrophies(shown: () => TrophyShown[]): () => void {
  shownNow = shown;
  if (!bound) {
    bound = true;
    bindTap();
  }
  return frame;
}

/** The player's house's curios watched for their names (none of its own trophies): the room's updater. */
export function watchCurios(): () => void {
  if (!bound) {
    bound = true;
    bindTap();
  }
  return frame;
}

/** the artifacts watched with the trophies, by the ids they're watched under (world/houses/records.ts): no boss's */
const ARTIFACTS: readonly string[] = ['circlet', 'medallion'];

/** The boss whose trophy's card shows now, and whether a tap pinned it (tools/lab `trophies`). */
export const trophyCardShown = (): { boss: EnemyId | null; pinned: boolean; said: string } => ({
  boss: cardShown() && showing && !showing.startsWith('curio:') && !ARTIFACTS.includes(showing) ? showing as EnemyId : null,
  pinned,
  said: input.touchMode ? tapSaid : said,
});

/** The curio whose name shows now, pointed at or tapped (tools/lab `decor`). */
export const curioNameShown = (): DecorId | null =>
  (cardShown() && showing?.startsWith('curio:') ? showing.slice('curio:'.length) as DecorId : null);
