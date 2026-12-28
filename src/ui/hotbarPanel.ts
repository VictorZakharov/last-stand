// The skill bar drawn by the engine (ui/kit; #973), in the bottom bar between the health and the energy
// (`bottomBar.ts`): a row of slots in one sculpted frame, a single moulding between each two (no tray round them:
// from the owner, "remove double border, like skill border and container border, and just have one, skills"; and no
// frame a slot with a gap between: "join them together, ensure no double border between skills"), the potion's slot
// apart in a frame of its own, joined to the skills by a stud or the inventory clasp, each
// its skill's face (`slotFace.ts`), its cooldown's shade swept round from the top and the seconds left, its key. It
// was `#hotbar`'s `.slot`s, styled by `_hud.scss`, in px of the HUD's reference layout. The page's `#hotbar` stays,
// out of sight (`.kit-mirror`): `hud.ts` builds and writes it as before (`buildHotbar`, `updateHud`), and each
// slot here follows its slot there each frame (its classes, its cooldown's `--p`, its words). A slot takes no press
// (one there is the world's, core/input.ts's TIP_ONLY); the mouse over it is its page slot's, which opens its
// skill's tooltip (`tips` in kit/press.ts).
import type { PanelStyle } from '../engine/ui';
import { G } from '../state';
import type { SkillDef, SkillKey } from '../types';
import { on } from '../events';
import { Panel } from './kit/panel';
import { now, reducedMotion } from './kit/motion';
import { warmPooledLabel } from './kit/labelPool';
import { noStandIn, standIn, tips, untipped } from './kit/press';
import type { TextStyle } from './overlay/paint';
import { uiScales } from './scale';
import { makeJoin } from './barJoin';
import { skillArt } from './skillArt';
import { FACE, artLoaded, faceKey, paintFace, type SlotFace } from './slotFace';
import { paintSlotShade } from './barFrames';
import { BOOK_EXTRA, ORB, SLOT_FRAME, SLOT_GAP, SLOT_PITCH, slotsWide } from './barPieces.ts';
import { castLight, skillTrim } from './fernTrim';
import { SculptedPictures } from './barSculptArt';
import { readKept } from './domCache';

/** the slot's side (its face and a 1 px black border), the frame's moulding between two slots and round a group
 *  of them (`barPieces.ts`'s sculpted frame), and how far a slot after the page's separator (`.slot.sep`: the
 *  potion's) stands past the gap of a moulding: its group's frame starts a gap after the last one's end */
const SLOT = 62;
const MOULDING = SLOT_PITCH - SLOT;

/** the slots' frame's height */
const BEVEL = SLOT_FRAME;
/** the black ground under a group's frame: how far in from the frame's edges it starts (under the moulding's
 *  middle, clear of the frame's round corners), and its own corners. What lies under the row (the energy's rails,
 *  run on under the potion's slot for the chevron) showed as specks in the hairline between the moulding's soft
 *  inner edge and a slot's face, and at a face's round corners. */
if (BEVEL !== SLOT + MOULDING * 2) throw new Error(`a slot of ${SLOT} px doesn't fill its frame of ${BEVEL}`);
/** Lower the strip a little to meet the swept branches at the base of each orb. */
const HANG = (ORB - BEVEL) / 2 + 6;
const GROUND = { inset: 3.5, cut: 8.2, fill: '#050405' };
const COOLDOWN = 'rgba(0,0,0,.78)';
const SECONDS: TextStyle = {
  face: 'display', size: 20, weight: 700, color: '#fff', shadows: [{ x: 0, y: 0, blur: 4, color: '#000' }],
};
const KEY: TextStyle = {
  face: 'display', size: 12.5, weight: 700, color: '#fff1cd',
  shadows: [{ x: 0, y: 2, blur: 1, color: '#000' }, { x: 0, y: 1, blur: 4, color: '#000' }],
};

/** A slot drawn: its panels, the page's slot it follows, and cached DOM refs to avoid 28 `querySelector`s a frame. */
interface DrawnSlot {
  page: HTMLElement;
  /** the slot's bevel and key tab round it (what's taken away with it) */
  cell: Panel;
  root: Panel;
  face: Panel;
  grey: Panel;
  fade: { from: number; to: number; value: number; at: number };
  cooldown: Panel;
  seconds: Panel;
  cast: Panel;
  flare: Panel;
  started: number;
  released: number;
  skill?: string;
  key: Panel;
  cdEl: HTMLElement | null;
  cdtEl: HTMLElement | null;
  keyEl: HTMLElement | null;
  /** cached last-seen DOM state to short-circuit unchanged slots without regex/style/say work */
  lastIconEl: HTMLElement | null;
  lastIconClass: string;
  lastIconBg: string;
  lastIconText: string;
  lastIconColor: string;
  lastArtReady: boolean;
  lastPageClass: string;
  lastCdP: string;
  lastCdt: string;
  lastKey: string;
  /** the page's slot as last read (`slotRead`), read again only after a write to it */
  read: SlotRead | null;
  /** a watch on the page's slot, its records saying it was written (`slotRead`) */
  watch: MutationObserver | null;
}

/** What a slot's page shows, as `followSlot` reads it. */
interface SlotRead {
  icon: HTMLElement | null;
  iconClass: string;
  iconBg: string;
  iconText: string;
  iconColor: string;
  pageClass: string;
  cdP: string;
  cdt: string;
  keyText: string;
  skill: string | undefined;
}

/** The skill bar drawn: its row of slots (`tray`, in `root`), the slots, their one frame, its picture and the
 *  grounds under it. */
export interface Hotbar {
  root: Panel;
  tray: Panel;
  groups: Panel[];
  frames: { layer: Panel; join: (clasp: number) => void; clasp: number } | null;
  grounds: Panel[];
  /** the grounds hidden (the lab's canary: `groundsShown`) */
  bare: boolean;
  slots: DrawnSlot[];
  /** the drawn slots' groups (the potion's apart: `groupsOf`), as they were made */
  counts: number[];
  slotArt: SculptedPictures;
}

/** The skill bar made in `parent`, standing for the page's `#hotbar`: a row of slots in one frame. */
export function makeHotbar(parent: Panel): Hotbar {
  const root = new Panel(parent, {});
  // (as much room over the frame as the keys' tabs hang under it: the frame on the row's middle, the bars'; the
  // slots a moulding apart and a moulding in from the frame's ends)
  const tray = new Panel(root, { direction: 'row', alignItems: 'center' });
  const page = document.getElementById('hotbar');
  if (page) standIn(page, tray);
  return {
    root, tray, groups: [], frames: null, grounds: [], bare: false, slots: [], counts: [],
    slotArt: new SculptedPictures(),
  };
}

/** The page's `slots` as groups: how many in each, a new one starting at each separator (`.slot.sep`). */
/** A page's slots as last read: its children then, the slots among them and their groups. A slot's `slot` and `sep`
 *  are its own from its making (`hud.ts`, `loadoutEditor.ts`), so the same children are the same slots: read each
 *  frame, the bar's width and its follow asked every slot's classes again, 20 to 30 reads a frame (#1568). */
interface SlotsRead {
  kids: Element[];
  pages: HTMLElement[];
  groups: number[];
}
const slotsRead = new WeakMap<Element, SlotsRead>();

/** `page`'s slots and their groups, read again only as its children change. */
function slotsOf(page: Element): SlotsRead {
  // (read again only as its own children or classes are written, #1568)
  return readKept(page, 'slots', () => {
    const kids = [...page.children];
    const kept = slotsRead.get(page);
    if (kept && kept.kids.length === kids.length && kept.kids.every((kid, at) => kid === kids[at])) return kept;
    const pages = kids.filter((child) => child.classList.contains('slot')) as HTMLElement[];
    const read = { kids, pages, groups: groupsOf(pages) };
    slotsRead.set(page, read);
    return read;
  }, true);
}

/** Whether a class list read as one string (`className`) has `name`. */
const hasClass = (classes: string, name: string): boolean => ` ${classes} `.includes(` ${name} `);

function groupsOf(slots: readonly Element[]): number[] {
  const groups: number[] = [];
  for (const slot of slots) {
    if (!groups.length || slot.classList.contains('sep')) groups.push(0);
    groups[groups.length - 1]++;
  }
  return groups;
}

/** The shadow follows the eight edges as well. A rectangular backing or
 *  box shadow leaves dark pixels outside the metal at the corners. */
function makeGround(parent: Panel, count: number): Panel {
  const w = slotsWide([count]), h = BEVEL;
  const d = GROUND.cut, a = GROUND.inset, b = w - a, f = h - a;
  const ground = new Panel(parent, {
    position: 'absolute', inset: [HANG - 4, 'auto', 'auto', -4], width: w + 8, height: h + 13,
  });
  return ground.picture(`slot-ground-${count}`, w + 8, h + 13, (c, scale) => {
    c.save();
    c.translate(4, 4);
    c.fillStyle = GROUND.fill;
    c.shadowColor = 'rgba(0,0,0,.88)';
    c.shadowOffsetY = 4 * scale;
    c.shadowBlur = 6 * scale;
    c.beginPath();
    c.moveTo(a + d, a);
    c.lineTo(b - d, a);
    c.lineTo(b, a + d);
    c.lineTo(b, f - d);
    c.lineTo(b - d, f);
    c.lineTo(a + d, f);
    c.lineTo(a, f - d);
    c.lineTo(a, a + d);
    c.closePath();
    c.fill();
    c.restore();
  }, true);
}

/** The grounds under the frame shown, or hidden (the lab's canary: every slot is bare then). */
export function groundsShown(bar: Hotbar, shown: boolean): void {
  if (bar.bare === !shown) return;
  bar.bare = !shown;
  for (const ground of bar.grounds) ground.show(shown);
}

/** How many of the bar's slots there are, and how many have no ground under the whole of their face (the lab's
 *  check: none may be bare, or what lies under the row shows round its face). */
export function slotsOnGround(bar: Hotbar): { slots: number; bare: number } {
  const grounds = bar.bare ? [] : bar.grounds.map((ground) => ground.rect());
  let bare = 0;
  for (const slot of bar.slots) {
    const face = slot.root.rect();
    const under = face && grounds.some((ground) => {
      if (!ground) return false;
      const across = ground.x <= face.x && ground.x + ground.w >= face.x + face.w;
      return across && ground.y <= face.y && ground.y + ground.h >= face.y + face.h;
    });
    if (!under) bare++;
  }
  return { slots: bar.slots.length, bare };
}

/** A slot in one continuous group. */
function makeSlot(tray: Panel, page: HTMLElement) {
  const cell = new Panel(tray, { direction: 'column', alignItems: 'center' });
  const bevel = new Panel(cell, { width: SLOT, height: BEVEL, alignItems: 'center', justify: 'center' });
  const root = new Panel(bevel, { width: SLOT, height: SLOT, border: 1, overflow: 'hidden' }, { border: '#000', radius: 3 });
  const inner = { position: 'absolute', inset: 0 } as const;
  const iconBox: PanelStyle = { position: 'absolute', inset: [-4, 'auto', 'auto', 4], width: 52, height: 52 };
  const face = new Panel(root, iconBox, { radius: 2 });
  const grey = new Panel(root, iconBox, { radius: 2, fill: '#030203', opacity: 0 });
  // (the bevel's shadow on the face, so it sits in its frame)
  new Panel(root, { ...inner, width: FACE, height: FACE }).picture('slotShade', FACE, FACE, paintSlotShade(FACE), true);
  const cooldown = new Panel(root, inner, { fill: COOLDOWN, radius: 2, sweep: 0 });
  const middle = new Panel(root, { ...inner, alignItems: 'center', justify: 'center' });
  const seconds = new Panel(middle, {});
  const cast = new Panel(cell, { position: 'absolute', inset: [0, -3, 0, -3] });
  const tab = new Panel(cell, {
    position: 'absolute', inset: ['auto', 0, 7, 0], height: 15, alignItems: 'center', justify: 'center',
  });
  const key = new Panel(tab, {});
  tips(root, page);
  return {
    page, cell, root, face, grey, cooldown, seconds, key, cast,
    fade: { from: 0, to: 0, value: 0, at: -Infinity },
    started: -Infinity, released: -Infinity,
    cdEl: page.querySelector<HTMLElement>('.cd'),
    cdtEl: page.querySelector<HTMLElement>('.cdt'),
    keyEl: page.querySelector<HTMLElement>('.key'),
    lastIconEl: null,
    lastIconClass: '',
    lastIconBg: '',
    lastIconText: '',
    lastIconColor: '',
    lastArtReady: false,
    lastPageClass: '',
    lastCdP: '',
    lastCdt: '',
    lastKey: '',
    read: null,
    watch: null,
  };
}

/** Only the light from the cast comes forward over the edge. */
function withLight(frame: Panel, slot: ReturnType<typeof makeSlot>): DrawnSlot {
  const flare = new Panel(frame, {
    position: 'absolute', inset: [0, 'auto', 'auto', 0], width: 68, height: BEVEL,
  }, { opacity: 0 });
  return { ...slot, flare };
}

/** A slot taken away with its page slot. */
function dropSlot(slot: DrawnSlot): void {
  slot.watch?.disconnect();
  untipped(slot.root);
  noStandIn(slot.page);
  slot.cell.remove();
}

/** The address of a painted icon in `icon`'s background, if it has one. */
function artOf(icon: HTMLElement | null): string | undefined {
  const background = icon?.classList.contains('art') ? icon.style.backgroundImage : '';
  return /url\(["']?(.*?)["']?\)/.exec(background ?? '')?.[1];
}

/** Fast lookup of `.icon` inside a slot (placed first by `makeSkillSlot` / `setSlotFace`). */
function iconOf(page: HTMLElement): HTMLElement | null {
  const first = page.firstElementChild as HTMLElement | null;
  if (first && hasClass(first.className, 'icon')) return first;
  return page.querySelector<HTMLElement>('.icon');
}

/** What the page's slot shows now (a touch skill button's too, `touchPanels.ts`). */
export function faceOf(page: HTMLElement): SlotFace {
  const icon = iconOf(page);
  const art = artOf(icon);
  const looks = page.classList;
  return {
    art,
    glyph: art ? undefined : icon?.textContent ?? undefined,
    color: art ? undefined : icon?.style.color || undefined,
    nomana: looks.contains('nomana'),
    active: looks.contains('active'),
    busy: looks.contains('busy'),
  };
}

// Where the painted icon differs from its fallback glyph, match its light.
const REFLECTIONS: Record<string, string> = {
  bullRush: '#ff7818', cleave: '#ffaf19', ironBellow: '#ffb411', potion: '#ff2514',
  powerStrike: '#ff1308', tempest: '#a4dbff',
};

/** The skill's reflected light in the rail and spellbook. */
export function skillAccent(impl?: string, cls = G.player?.cls): string {
  return (impl && (REFLECTIONS[impl] ?? cls?.skills.find(s => s.impl === impl)?.icon.color)) || '#efb45e';
}

const NOTHING = (): void => undefined;

let warmKey = '';
let warmIdx = 0;

/** A missing picture can arrive later. Keep the live slot's normal fallback in that case. */
function warmFace(def: SkillDef, nomana: boolean, ratio: number): boolean | null {
  const art = skillArt(def);
  const image = art ? artLoaded(art, NOTHING) : null;
  if (art && !image) return null;
  const face: SlotFace = art
    ? { art, nomana, active: false, busy: false }
    : { glyph: def.icon.glyph, color: def.icon.color, nomana, active: false, busy: false };
  const key = `P|bar|${FACE}x${FACE}|${faceKey(face, !!image)}`;
  return warmPooledLabel(key, 'bar', {
    w: FACE, h: FACE, paint: (c, scale) => paintFace(c, face, image, scale),
  }, ratio);
}

const trimKey = (hue: string, active: boolean, empty: boolean) => `skill-trim-${hue}-${active}-${empty}`;

/** Paint only into the bounded label pool. Back and a late change of loadout keep their own live slots. */
export function warmHallSkill(player: typeof G.player, key: SkillKey): void {
  const def = player.skillAt(key)?.def;
  if (!def) return;
  const ratio = G.renderer.getPixelRatio() * uiScales.hud;
  const hue = skillAccent(def.impl, player.cls);
  warmPooledLabel(`P|bar|68x${BEVEL}|${trimKey(hue, false, false)}`, 'bar', {
    w: 68, h: BEVEL, paint: skillTrim(hue, false, false),
  }, ratio);
  warmFace(def, false, ratio);
}

/** Pre-warm up to two uncached icons for weapon-style or staff-school switches in the chest. */
function warmOneSkillFace(): void {
  const player = G.player;
  const cls = player?.cls;
  if (!cls || !G.renderer) return;
  const paintRatio = G.renderer.getPixelRatio() * uiScales.hud;
  if (paintRatio <= 0) return;
  const k = `${cls.id}@${paintRatio}`;
  if (k !== warmKey) {
    warmKey = k;
    warmIdx = 0;
  }
  const skills = cls.skills;
  let warmed = 0;
  while (warmIdx < skills.length && warmed < 2) {
    const def = skills[warmIdx];
    const nomana = player.energy < (def.channel ? def.cost * 0.2 : def.cost);
    const painted = warmFace(def, nomana, paintRatio);
    if (painted === null) return;
    warmIdx++;
    if (painted) warmed++;
  }
}

// Instant skills fire without entering the casting state. Keep the same
// brief opening beat for them as for the start of a channel.
const usedAt = new Map<string, number>();
on('skillUsed', impl => usedAt.set(impl, G.time));

/** Hold the edge light through the cast, then let it decay. */
function followCast(slot: DrawnSlot, casting: boolean): void {
  const time = G.time;
  if (casting && slot.released !== Infinity) {
    slot.flare.look({ opacity: 1 });
    slot.started = time;
    slot.released = Infinity;
  } else if (!casting && slot.released === Infinity) {
    slot.released = Math.max(time, slot.started + 0.24);
  }
  if (slot.started === -Infinity) return;
  const still = reducedMotion();
  const fade = still && !casting ? 1 : Math.max(0, (time - slot.released) / 0.32);
  if (fade >= 1 || time < slot.started) {
    slot.started = slot.released = -Infinity;
    slot.flare.look({ opacity: 0 });
    return;
  }
  if (casting) return;
  slot.flare.look({ opacity: 1 - fade * fade * (3 - 2 * fade) });
}

/** Crossfade the cached pictures, including the reflected colour. A change
 *  of direction starts at the last displayed opacity, even on short casts. */
function followColour(slot: DrawnSlot): void {
  const fade = slot.fade;
  if (fade.value === fade.to) return;
  const t = reducedMotion() ? 1 : Math.min(1, (now() - fade.at) / 0.25);
  fade.value = t === 1 ? fade.to : fade.from + (fade.to - fade.from) * t * t * (3 - 2 * t);
  slot.grey.look({ opacity: fade.value });
  slot.cast.look({ opacity: 1 - 0.78 * fade.value });
}

/** `slot`'s page slot read, or as last read where nothing was written to it since: the HUD writes a slot as its
 *  state changes (`hud.ts`), and read every frame, the bar's seven slots were some 60 reads of the page a frame of
 *  a fight (#1568). */
function slotRead(slot: DrawnSlot): SlotRead {
  if (!slot.watch) {
    slot.watch = new MutationObserver(() => { slot.read = null; });
    slot.watch.observe(slot.page, { subtree: true, attributes: true, childList: true, characterData: true });
  }
  if (slot.read && slot.watch.takeRecords().length === 0) return slot.read;
  const icon = iconOf(slot.page);
  slot.read = {
    icon,
    iconClass: icon?.className ?? '',
    iconBg: icon?.style.backgroundImage ?? '',
    iconText: icon?.textContent ?? '',
    iconColor: icon?.style.color ?? '',
    pageClass: slot.page.className,
    cdP: slot.cdEl?.style.getPropertyValue('--p') ?? '',
    cdt: slot.cdtEl?.textContent ?? '',
    keyText: slot.keyEl?.textContent ?? '',
    skill: slot.page.dataset.impl,
  };
  return slot.read;
}

/** A slot brought up to its page slot: its face, its cooldown, its words, its glow as it's cast. */
function followSlot(slot: DrawnSlot): void {
  const { icon, iconClass, iconBg, iconText, iconColor, pageClass, cdP, cdt, keyText, skill } = slotRead(slot);
  const faceSame = slot.lastArtReady && icon === slot.lastIconEl
    && iconClass === slot.lastIconClass && iconBg === slot.lastIconBg && iconText === slot.lastIconText
    && iconColor === slot.lastIconColor && pageClass === slot.lastPageClass;
  if (!faceSame) {
    const face = faceOf(slot.page);
    // (loaded, it's painted at the next frame's follow)
    const image = face.art ? artLoaded(face.art, NOTHING) : null;
    const impl = skill;
    const colour = { ...face, nomana: false, busy: false };
    slot.face.picture(faceKey(colour, !!image), FACE, FACE, (c, scale) => paintFace(c, colour, image, scale), true);
    const dim = face.nomana || face.busy;
    if (dim) {
      slot.grey.picture(faceKey(face, !!image), FACE, FACE, (c, scale) => paintFace(c, face, image, scale), true);
    }
    const fade = slot.fade;
    if (fade.to !== Number(dim) || slot.skill !== impl) {
      fade.from = fade.value;
      fade.to = Number(dim);
      fade.at = slot.skill !== impl ? -Infinity : now();
    }
    const empty = !face.art && !face.glyph;
    const light = skillAccent(impl);
    const hue = empty ? '#78542a' : light;
    slot.cast.picture(trimKey(hue, face.active, empty), 68, BEVEL, skillTrim(hue, face.active, empty), true);
    slot.flare.picture(`cast-light-${light}`, 68, BEVEL, castLight(light), true);
    slot.lastIconEl = icon;
    slot.lastIconClass = iconClass;
    slot.lastIconBg = iconBg;
    slot.lastIconText = iconText;
    slot.lastIconColor = iconColor;
    slot.lastPageClass = pageClass;
    slot.lastArtReady = !face.art || !!image;
  }
  followColour(slot);
  if (slot.skill !== skill) {
    slot.started = slot.released = -Infinity;
    slot.skill = skill;
    slot.flare.look({ opacity: 0 });
  }
  const elapsed = G.time - (skill ? usedAt.get(skill) ?? -Infinity : -Infinity);
  followCast(slot, hasClass(pageClass, 'active') || (elapsed >= 0 && elapsed < 0.32));
  if (cdP !== slot.lastCdP) {
    slot.lastCdP = cdP;
    const share = parseFloat(cdP) || 0;
    slot.cooldown.look({ sweep: share / 100 });
  }
  if (cdt !== slot.lastCdt) {
    slot.lastCdt = cdt;
    slot.seconds.say(cdt, SECONDS);
  }
  if (keyText !== slot.lastKey) {
    slot.lastKey = keyText;
    slot.key.say(keyText, KEY);
  }
}

/** Update one kept, hidden slot. A rebuilt tray or an early reveal always takes the full path. */
export function warmHiddenSlot(bar: Hotbar, index: number): boolean {
  const slot = bar.slots[index];
  if (!slot || !slot.page.isConnected) return false;
  followSlot(slot);
  return true;
}

/** The skill bar brought up to the page's `#hotbar`: its slots made again where the page's were, each followed. */
export function followHotbar(bar: Hotbar, page: HTMLElement, clasp: number): void {
  const read = slotsOf(page);
  const same = read.pages.length === bar.slots.length && read.pages.every((child, at) => bar.slots[at].page === child);
  if (!same) {
    for (const slot of bar.slots) dropSlot(slot);
    for (const group of bar.groups) group.remove();
    bar.frames?.layer.remove();
    bar.frames = null;
    bar.groups = [];
    bar.grounds = [];
    bar.slots = [];
    bar.bare = false;
    bar.slotArt.clear();
    const { pages, groups } = read;
    bar.counts = groups;
    const cells = [];
    let start = 0;
    for (const n of groups) {
      const group = new Panel(bar.tray, {
        position: 'relative', direction: 'row', alignItems: 'start', gap: MOULDING,
        padding: [HANG, MOULDING, ORB - HANG - BEVEL, MOULDING],
      });
      bar.groups.push(group);
      bar.grounds.push(makeGround(group, n));
      for (let i = 0; i < n; i++) cells.push(makeSlot(group, pages[start++]));
    }
    if (groups.length) {
      const layer = new Panel(bar.tray, { position: 'absolute', inset: [HANG, 0, 'auto', 0], height: BEVEL });
      bar.frames = { layer, join: makeJoin(layer, groups, bar.slotArt), clasp: -1 };
      bar.slots = cells.map(cell => withLight(layer, cell));
    }
  }
  const frames = bar.frames;
  if (frames && frames.clasp !== clasp) {
    frames.clasp = clasp;
    frames.join(clasp);
    const gap = SLOT_GAP + BOOK_EXTRA * clasp;
    bar.tray.style({ gap });
    let center = BEVEL / 2;
    for (const slot of bar.slots) {
      if (slot.page.classList.contains('sep')) center += MOULDING + gap;
      slot.flare.style({ inset: [0, 'auto', 'auto', center - 34] });
      center += SLOT_PITCH;
    }
  }
  for (const slot of bar.slots) followSlot(slot);
  bar.slotArt.follow();
  warmOneSkillFace();
}

export const HOTBAR_HEIGHT = ORB;

/** The tray's width with `bar`'s slots (px), as the page lays it out: its ring's room in the bottom bar. */
export const hotbarWidth = (bar: Hotbar): number => trayWidth(bar.counts);

/** The tray's width with the page's `#hotbar` slots as they stand now (px): what the drawn tray will be once it
 *  follows them. */
export function pageHotbarWidth(page: HTMLElement): number {
  return trayWidth(slotsOf(page).groups);
}

/** The tray's width with slots of `groups` (px). */
function trayWidth(groups: readonly number[]): number {
  return groups.length ? slotsWide(groups) : 0;
}
