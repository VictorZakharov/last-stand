// The markers at the screen's edge toward the foes a ghost can't see (from the owner: "pointers at enemies off screen,
// their health etc... and able to possess them from any screen position based on that"): the foe's
// portrait on a disc of ink, its health a ring round it and in figures under it, an arrow the way to it. Foes whose markers would
// lie on one another share one, the healthiest's (a boss's before all), with how many it stands for. They're the overlay's labels
// (ui/overlay), which take no pointer, so where one is picked is worked out here: the mouse's through game/versus.ts's
// own pointing (outlined, clicked and E as a foe under the cursor), a finger's by its tap.
import { cannotPossess } from '../../../net/versus';
import { G } from '../../../state';
import { pickAtEdge } from '../../../game/versus';
import { onLayout, onScreenOrEdge, project } from '../../floaters';
import { Label, ORDER, type LabelArt } from '../../overlay/layer';
import { drawText, measure, OUTLINE, type TextStyle } from '../../overlay/paint';
import { foeCard } from '../../foeCards';
import { offMinimap } from '../../ping';
import { uiScales } from '../../scale';
import { healthOf, wholeness } from './roster';
import type { Enemy } from '../../../entities/enemy';

/** what a marker keeps from the screen's sides and its top (px of the HUD's scale), and from its foot or the cards there
 *  (the arrow under the marker between) */
const EDGE = { side: 48, top: 92, foot: 40 } as const;
/** the wave's badge at the top's middle: how far either side of it, and how far down, a marker stands clear (px of the
 *  HUD's scale) */
const BADGE = { side: 84, top: 146 } as const;
/** the line of words over the cards (px of the lobby's scale), which their markers stand over */
const LINE = 26;
/** how near two markers' middles are before they share one (px of the HUD's scale) */
const SHARE_WITHIN = 58;
/** how far apart the markers of two kinds stand, one's figures clear of the other's arrow (px of the HUD's scale) */
const APART = 80;
/** how far from its middle a marker is picked (px of the HUD's scale), and the least for a finger (css px) */
const PICK = { reach: 27, finger: 26 } as const;
/** the arrow's turn is drawn in steps of this (rad), and its health in this many parts: painted again only as either
 *  changes */
const STEPS = { turn: Math.PI / 30, health: 24 } as const;
/** the medallion's art: its box, its middle, its portrait's radius and its ring's */
const ART = { w: 88, h: 94, x: 42, y: 45, face: 18, ring: 21.5, arrow: 27 } as const;
const FIGURES: TextStyle = { face: 'body', weight: 700, size: 12, color: '#ffe9c4', shadows: OUTLINE };
const COUNT: TextStyle = { face: 'body', weight: 700, size: 13, color: '#ffc45c', shadows: OUTLINE };

/** a marker's least scale (css px a px of its art): an upright tablet's HUD is drawn at 0.55, its figures unreadable */
const LEAST_SCALE = 0.86;
const scaleNow = (): number => Math.max(LEAST_SCALE, uiScales.hud);
/** how much larger than the HUD's labels a marker is drawn */
const larger = (): number => scaleNow() / uiScales.hud;

interface Marker { label: Label; look: string; foe: Enemy; count: number }
interface Spot { foe: Enemy; x: number; y: number; turn: number; count: number }

const markers = new Map<Enemy, Marker>();
/** Where the cards stand (css px): their top, and their left and right. */
export interface CardsBox { top: number; left: number; right: number }
/** whether they show, and the cards at the foot */
const shown = { on: false, cards: null as CardsBox | null, row: null as CardsBox | null };
/** a foe is in sight with its middle this far inside the window (css px), clear of the cards */
const SEEN = 14;
/** the marker under the pointer, drawn larger */
let picked: Enemy | null = null;

/** A lab canary's switch: off, no marker is made. */
export const POINTERS_KEPT = { on: true };

/** The markers shown for a ghost, clear of the cards (null: none drawn yet) and none under the open `row` of a kind's
 *  foes; or put away. */
export function showPointers(on: boolean, cards: CardsBox | null = null, row: CardsBox | null = null): void {
  shown.row = row;
  shown.on = on;
  shown.cards = cards;
  if (!on) picked = null;
}

/** For the lab: each marker's foe, how many it stands for and its middle (css px). */
export const pointersShown = (): { foe: Enemy; count: number; x: number; y: number }[] =>
  [...markers.values()].map(({ foe, count, label }) => ({ foe, count, x: label.x, y: label.y }));

/** Which foe leads a shared marker, the one its press takes: a boss before all, then the healthiest, as a card's
 *  (alike, the one that had the marker already: none changes hands from frame to frame). */
function leads(a: Enemy, b: Enemy): number {
  const boss = Number(!!b.def.boss) - Number(!!a.def.boss);
  const life = Math.ceil(b.life) - Math.ceil(a.life);
  return boss || life || Number(markers.has(b)) - Number(markers.has(a)) || a.id - b.id;
}

/** Whether a foe's middle is in plain sight: inside the window and not behind the cards. */
export function inSight(foe: Enemy): boolean {
  const at = project(foe.pos.x, foe.obj.position.y + foe.height * 0.5, foe.pos.z);
  if (at.behind || at.x < SEEN || at.x > innerWidth - SEEN || at.y < SEEN || at.y > innerHeight - SEEN) return false;
  const { cards } = shown;
  return !cards || at.y < cards.top || at.x < cards.left || at.x > cards.right;
}

/** `spot` moved along its edge of the screen, clear of the markers of other kinds already placed: sharing one with a
 *  foe of another kind, a witch's read as two witches. */
function clearOfOthers(spot: Spot, placed: readonly Spot[]): void {
  const apart = APART * scaleNow();
  const upright = spot.x < innerWidth * 0.2 || spot.x > innerWidth * 0.8;
  for (let tries = 0; tries < placed.length; tries++) {
    const other = placed.find((one) => Math.hypot(one.x - spot.x, one.y - spot.y) < apart - 1);
    if (!other) return;
    // (towards the screen's middle: the other way is its corner)
    if (upright) spot.y = other.y + apart * (other.y > innerHeight / 2 ? -1 : 1);
    else spot.x = other.x + apart * (other.x > innerWidth / 2 ? -1 : 1);
  }
}

/** Whether a marker's disc at `x`, `y` (css px) lies on `box`, which reaches down to the screen's foot. */
function meets(box: CardsBox | null, x: number, y: number, k: number): boolean {
  const reach = ART.arrow * k;
  return !!box && y > box.top - reach && x > box.left - reach && x < box.right + reach;
}

/** Where a foe out of sight is marked: the screen's edge, or over the cards where the edge is behind them (held over
 *  them the whole way across, markers floated in the middle of a phone's short screen). */
function markedAt(foe: Enemy, k: number): ReturnType<typeof onScreenOrEdge> {
  const to = [foe.pos.x, foe.obj.position.y + foe.height * 0.5, foe.pos.z] as const;
  const edge = { side: EDGE.side * k, top: EDGE.top, bottom: EDGE.foot * k };
  const at = onScreenOrEdge(...to, edge);
  const { cards } = shown;
  const badged = Math.abs(at.x - innerWidth / 2) < BADGE.side * uiScales.hud && at.y < BADGE.top * uiScales.hud;
  if (badged && !at.inView) return onScreenOrEdge(...to, { ...edge, top: BADGE.top });
  if (!cards || (!at.inView && !meets(cards, at.x, at.y, scaleNow()))) return at;
  return onScreenOrEdge(...to, { ...edge, bottom: edge.bottom + (innerHeight - cards.top + LINE * uiScales.ui) / uiScales.hud });
}

/** Where the foes off the screen have their markers, those of a kind that would lie on one another as one. */
function spots(): Spot[] {
  const k = larger();
  const out: Spot[] = [];
  const foes = G.enemies.filter((foe) => !cannotPossess(foe)).sort(leads);
  for (const foe of foes) {
    if (inSight(foe)) continue;
    const at = markedAt(foe, k);
    if (at.inView) continue;
    offMinimap(at);
    const kin = out.find((spot) => spot.foe.type === foe.type
      && Math.hypot(spot.x - at.x, spot.y - at.y) < SHARE_WITHIN * scaleNow());
    if (kin) {
      kin.count++;
      continue;
    }
    const spot = { foe, x: at.x, y: at.y, turn: at.turn, count: 1 };
    clearOfOthers(spot, out);
    out.push(spot);
  }
  return out.filter((spot) => !meets(shown.row, spot.x, spot.y, scaleNow()));
}

function place(): void {
  const now = shown.on && POINTERS_KEPT.on ? spots() : [];
  for (const [foe, marker] of markers) {
    if (now.some((spot) => spot.foe === foe)) continue;
    marker.label.remove();
    markers.delete(foe);
  }
  for (const spot of now) {
    let marker = markers.get(spot.foe);
    if (!marker) {
      marker = { label: new Label(ORDER.marker), look: '', foe: spot.foe, count: 1 };
      markers.set(spot.foe, marker);
    }
    marker.count = spot.count;
    draw(marker, spot);
  }
}

function draw(marker: Marker, spot: Spot): void {
  const { foe } = spot;
  const { label } = marker;
  const turn = Math.round(spot.turn / STEPS.turn) * STEPS.turn;
  const share = Math.ceil(wholeness(foe) * STEPS.health) / STEPS.health;
  const picture = foeCard(foe.type);
  const on = picked === foe;
  const look = `${turn.toFixed(2)}|${share}|${spot.count}|${!!picture}|${on}`;
  if (look !== marker.look) {
    marker.look = look;
    label.show(medallion({ turn, share, count: spot.count, picture, on, figures: healthOf(foe),
      prized: !!foe.def.boss || foe.hero }));
  }
  label.x = spot.x;
  label.y = spot.y;
  label.scale = larger() * (on ? 1.14 : 1);
  label.shown = true;
}

interface Look {
  turn: number;
  share: number;
  count: number;
  picture: HTMLImageElement | null;
  on: boolean;
  figures: string;
  prized: boolean;
}

function medallion(look: Look): LabelArt {
  return { w: ART.w, h: ART.h, anchor: { x: ART.x, y: ART.y }, paint(c, scale) {
    c.save();
    c.translate(ART.x, ART.y);
    arrow(c, look);
    disc(c, look);
    c.restore();
    const figures = measure(look.figures, FIGURES);
    // (over the ring where the arrow points down: under it, the arrow lay on them)
    const down = Math.sin(look.turn) > 0.5;
    const y = down ? ART.y - ART.ring - 5 - figures.h : ART.y + ART.ring + 5;
    drawText(c, figures, ART.x - figures.w / 2, y, FIGURES, scale);
    if (look.count > 1) countBadge(c, look.count, scale);
  } };
}

/** The arrow past the ring, the way to the foe. */
function arrow(c: CanvasRenderingContext2D, look: Look): void {
  c.save();
  c.rotate(look.turn);
  const head = new Path2D(`M${ART.arrow - 1} -7L${ART.arrow + 7} 0L${ART.arrow - 1} 7Z`);
  c.shadowColor = '#000';
  c.shadowBlur = 4;
  c.fillStyle = look.on ? '#ffc45c' : '#e6d9bd';
  c.fill(head);
  c.restore();
}

function disc(c: CanvasRenderingContext2D, look: Look): void {
  const round = (radius: number): Path2D => {
    const path = new Path2D();
    path.arc(0, 0, radius, 0, Math.PI * 2);
    return path;
  };
  c.shadowColor = 'rgba(0,0,0,.85)';
  c.shadowBlur = 7;
  c.fillStyle = '#0d0805';
  c.fill(round(ART.ring + 3));
  c.shadowBlur = 0;
  c.save();
  c.clip(round(ART.face));
  // (a lit ground behind it: a dark brute on the ink was a smudge)
  const ground = c.createRadialGradient(0, 0, 0, 0, 0, ART.face);
  ground.addColorStop(0, '#6a5a48');
  ground.addColorStop(1, '#2b221a');
  c.fillStyle = ground;
  c.fillRect(-ART.face, -ART.face, ART.face * 2, ART.face * 2);
  const side = ART.face * 2.3;
  if (look.picture) c.drawImage(look.picture, -side / 2, -side * 0.46, side, side);
  c.restore();
  // (the health, from the top round clockwise, over what's been lost of it)
  c.lineWidth = 3;
  c.strokeStyle = '#3a1712';
  c.stroke(round(ART.ring));
  c.strokeStyle = look.prized ? '#ffa63a' : '#d23a28';
  c.beginPath();
  c.arc(0, 0, ART.ring, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * look.share);
  c.stroke();
  if (!look.on) return;
  c.lineWidth = 1.5;
  c.strokeStyle = '#ffc45c';
  c.stroke(round(ART.ring + 3));
}

/** How many it stands for, by its shoulder. */
function countBadge(c: CanvasRenderingContext2D, count: number, scale: number): void {
  drawText(c, measure(`×${count}`, COUNT), ART.x + 17, ART.y - ART.ring - 6, COUNT, scale);
}

/** The foe whose marker is at (`x`, `y`) css px, the nearest's. */
function foeAt(x: number, y: number, touch: boolean): Enemy | null {
  let best: Enemy | null = null;
  let near = Math.max(PICK.reach * scaleNow(), touch ? PICK.finger : 0);
  for (const { foe, label } of markers.values()) {
    const away = Math.hypot(label.x - x, label.y - y);
    if (away > near || cannotPossess(foe)) continue;
    near = away;
    best = foe;
  }
  return best;
}

/** The markers placed each frame with the rest of the labels, and picked by game/versus.ts. */
export function initPointers(): void {
  onLayout(place);
  pickAtEdge((x, y, touch) => {
    const foe = foeAt(x, y, touch);
    if (!touch) picked = foe;
    return foe;
  });
}
