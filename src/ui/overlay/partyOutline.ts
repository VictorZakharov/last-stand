// Party members' outlines through whatever hides them (from the owner and Victor: "friends should be visible on
// screen... when friends are behind mobs, show them in outline", as the survivors in Left 4 Dead): a partner the
// camera can't see for a prop or a foe standing between is given the engine's outline (ui/overlay/outline.ts,
// engine/outlined.ts: drawn into a mask whatever stands before it, its edge over the finished frame), in his colour;
// none while he's in plain view, none for a foe. The engine has one outline a frame, so this is the outline's idle
// state: a thing the page names (Quarry Mark's foe, a seat) always comes first, and with several partners hidden at
// once they share one neutral colour (their name tags, which show through, carry each one's own).
// Nothing here is drawn by the page and nothing is compiled: it reads the frame's positions, a handful of lines to
// each partner, and eases a strength.
import { Color, LinearSRGBColorSpace, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { groundHeight } from '../../world/ground';
import { queryFoeRay } from '../../world/foeGrid';
import { heroColour } from '../../data/heroColours';
import type { Enemy } from '../../entities/enemy';
import { readCookie, writeCookie } from '../../core/cookies';
import { behindProp } from '../floaters';
import type { OutlineTarget } from './outline';

/** the player's choice (On by default), and the quality level's (`partyOutline` in data/quality.ts) */
const COOKIE = 'last-stand-party-outline';
let chosen = typeof document === 'undefined' || readCookie(COOKIE) !== 'off';
let allowed = true;

/** The player's own choice. */
export const partyOutlineChosen = (): boolean => chosen;

/** Whether partners hidden from the camera are outlined. */
export const partyOutlineOn = (): boolean => chosen && allowed;

/** The Settings' choice, kept. */
export function setPartyOutline(on: boolean, persist = true): void {
  chosen = on;
  if (persist && typeof document !== 'undefined') writeCookie(COOKIE, on ? 'on' : 'off');
}

/** The quality level's say (`setPartyOutlineByLevel`, from core/quality.ts's `apply`). */
export function setPartyOutlineByLevel(on: boolean): void { allowed = on; }

export const PARTY_OUTLINE = {
  /** the heights of the body's points the camera's line is tried to (m over the floor): head, chest, hips */
  samples: [1.6, 1.1, 0.6],
  /** hidden when at least this many of the points are, shown again only when none is (a step between holds) */
  hideAt: 2,
  /** the fewest seconds the outline stays on or off once it changed: a partner walking along a column's edge would
   *  otherwise flicker (nothing may flash faster than about 1.5 times a second) */
  dwell: 0.5,
  /** seconds to fade in or out */
  fade: 0.2,
  /** the strength a partner far off is drawn at (past `far` metres; between `near` and `far` it eases down) */
  farStrength: 0.45, near: 30, far: 70,
  /** the colour several hidden partners share */
  shared: 0xcfeaff,
  /** how much of white a partner's colour is mixed with, to read on a dark floor */
  lift: 0.35,
  /** a foe this close to the partner (m, past its radius) is standing on him, not before him */
  own: 0.4,
};

/** What each partner's outline is now: its state, its dwell, its strength. */
interface Seen { hidden: boolean; since: number; strength: number }
const seen = new Map<object, Seen>();

const from = new Vec3();
const to = new Vec3();
const _outlineFoes: Enemy[] = [];

/** Whether a foe stands between the camera and `to` (m): the line to it passes a foe's column, from its feet up. */
function behindFoe(at: Vec3): boolean {
  const o = G.camera.position;
  const dx = at.x - o.x, dy = at.y - o.y, dz = at.z - o.z, a = dx * dx + dz * dz;
  if (a < 1e-6) return false;
  const count = queryFoeRay(o.x, o.z, dx, dz, 0.2, _outlineFoes);
  let hidden = false;
  for (let i = 0; i < count; i++) {
    const e = _outlineFoes[i];
    if (e.deadT >= 0 || !e.obj.visible) continue;
    const r = e.radius;
    if (Math.hypot(at.x - e.pos.x, at.z - e.pos.z) < r + PARTY_OUTLINE.own) continue;
    const ox = o.x - e.pos.x, oz = o.z - e.pos.z, b = ox * dx + oz * dz, c = ox * ox + oz * oz - r * r;
    if (c < 0) continue;   // (the camera inside it)
    const disc = b * b - a * c;
    if (disc <= 0) continue;
    const t0 = Math.max(0, (-b - Math.sqrt(disc)) / a), t1 = Math.min(1, (-b + Math.sqrt(disc)) / a);
    if (t0 >= t1) continue;
    const top = e.worldY + e.height;
    if (Math.min(o.y + dy * t0, o.y + dy * t1) < top && Math.max(o.y + dy * t0, o.y + dy * t1) > e.worldY) {
      hidden = true;
      break;
    }
  }
  _outlineFoes.length = 0;
  return hidden;
}

/** How many of the partner's sample points the camera can't see (0 to the number of samples). */
function hiddenPoints(x: number, z: number): number {
  const base = groundHeight(x, z);
  let n = 0;
  for (const h of PARTY_OUTLINE.samples) {
    to.set(x, base + h, z);
    if (behindProp(to) || behindFoe(to)) n++;
  }
  return n;
}

/** A partner's colour for the outline: his cloth's, lifted toward white. */
function colourOf(id: string | null, out: Color): Color {
  const swatch = heroColour(id)?.swatch;
  out.set(swatch ?? PARTY_OUTLINE.shared);
  return out.lerp(white, PARTY_OUTLINE.lift);
}
const white = new Color(1, 1, 1);
const tint = new Color();

/** the outline handed on: kept as one object, its targets rebuilt only when who's hidden changes */
const look = { targets: [] as OutlineTarget[], given: {} as object, color: new Color(), strength: 0 };
let lastKey = '';

/** The distance fade: 1 near, `farStrength` past `far`. */
function reach(m: number): number {
  const k = Math.min(1, Math.max(0, (m - PARTY_OUTLINE.near) / (PARTY_OUTLINE.far - PARTY_OUTLINE.near)));
  return 1 - k * (1 - PARTY_OUTLINE.farStrength);
}

/** The strengths, the partners' states stepped by `dt` seconds; fills `shown` with those outlined (strength > 0). */
const shown: { who: (typeof G.players)[number]; strength: number }[] = [];
function step(dt: number, now: number): void {
  shown.length = 0;
  const live = new Set<object>();
  counts.length = 0;
  const eye = G.camera.position;
  for (const p of G.players) {
    if (p.local || !p.active || !p.obj.visible || !p.obj.parent) continue;
    live.add(p);
    let s = seen.get(p);
    if (!s) seen.set(p, s = { hidden: false, since: now - PARTY_OUTLINE.dwell, strength: 0 });
    const n = hiddenPoints(p.pos.x, p.pos.z);
    counts.push(n);
    const want = n >= PARTY_OUTLINE.hideAt ? true : n === 0 ? false : s.hidden;
    if (want !== s.hidden && now - s.since >= PARTY_OUTLINE.dwell) { s.hidden = want; s.since = now; }
    const goal = s.hidden ? 1 : 0;
    s.strength += Math.sign(goal - s.strength) * Math.min(Math.abs(goal - s.strength), dt / PARTY_OUTLINE.fade);
    if (s.strength <= 0.001) continue;
    from.set(p.pos.x, p.pos.y, p.pos.z);
    shown.push({ who: p, strength: s.strength * reach(from.distanceTo(eye)) });
  }
  for (const key of [...seen.keys()]) if (!live.has(key)) seen.delete(key);
}

let before = 0;
/** how many of each partner's points were hidden this frame (for a harness) */
const counts: number[] = [];

/** The outline the partners hidden from the camera are given this frame, or null: none are (or it's off). */
export function partyOutlineLook(): { targets: OutlineTarget[]; given: object; color: Color; strength: number } | null {
  if (!partyOutlineOn() || G.players.length < 2 || !G.camera) { seen.clear(); shown.length = 0; return null; }
  const now = performance.now() / 1000;
  const dt = before ? Math.min(0.1, now - before) : 0;
  before = now;
  step(dt, now);
  if (!shown.length) return null;
  const key = shown.map((s) => s.who.slot).join(',');
  if (key !== lastKey) {
    lastKey = key;
    look.targets = shown.map((s) => ({ root: s.who.obj }));
    look.given = {};
  }
  if (shown.length === 1) colourOf(shown[0].who.colour, look.color);
  else look.color.set(PARTY_OUTLINE.shared);
  look.strength = shown.reduce((m, s) => Math.max(m, s.strength), 0);
  tint.copy(look.color);
  return look;
}

/** For a harness: who is outlined now, each one's strength and the colour (as a hex). */
export function partyOutlined(): { slots: number[]; strengths: number[]; color: number; hiddenPoints: number[] } {
  return {
    slots: shown.map((s) => s.who.slot),
    strengths: shown.map((s) => s.strength),
    color: look.color.getHex(LinearSRGBColorSpace),
    hiddenPoints: [...counts],
  };
}
