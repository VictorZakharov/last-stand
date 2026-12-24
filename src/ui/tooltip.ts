// Item & skill tooltips. Item tooltips can show a side-by-side comparison
// with the item currently equipped in the same slot.
import { shownBox } from './kit/press';
import { SLOT_INFO, STATS } from '../data/items';
import { rarityOf, formatStat, itemPower, statEntries, implicitsFor, isTwoHanded, fitsOffhand } from '../loot/items';
import { G } from '../state';
import { BLOCK } from '../data/balance';
import { SCHOOLS, schoolCss } from '../data/schools';
import { input } from '../core/input';
import { itemIconSVG } from './itemIcons';
import { skillDamageHTML, skillHealHTML, skillRamHTML, skillWallHTML, skillWardHTML } from './skillDamage';
import { uiScales } from './scale';
import type { ClassDef, Item, SkillDef, StatKey } from '../types';
import { cachedId, hasKept } from './domCache';

/** Tooltip content: HTML, accent color and optional footer hint. */
export interface TooltipContent { html: string; color: string; foot?: string }

/** reusable template for parsing tooltip HTML before morphing into `#tooltip` */
let morphTemplate: HTMLTemplateElement | null = null;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Morphs `target`'s attributes and children in place to match `desired`, keeping existing DOM elements (and their
 *  Bulwark `Panel`s, wrapped widths, and pooled atlas slots) alive across item-to-item hover switches. Identical
 *  subtrees (such as the "Currently equipped" card when comparing items of the same slot) are skipped untouched. */
function morphChildren(target: ParentNode, desired: ParentNode): void {
  const cur = target.childNodes;
  let i = 0;
  while (desired.firstChild) {
    const next = desired.firstChild;
    const prev = cur[i];
    if (!prev) {
      target.appendChild(next);
      i++;
      continue;
    }
    if (prev.nodeType === Node.TEXT_NODE && next.nodeType === Node.TEXT_NODE) {
      if (prev.nodeValue !== next.nodeValue) prev.nodeValue = next.nodeValue;
      next.remove();
      i++;
      continue;
    }
    if (prev.nodeType === Node.ELEMENT_NODE && next.nodeType === Node.ELEMENT_NODE) {
      const a = prev as Element, b = next as Element;
      if (a.tagName === b.tagName && a.namespaceURI === b.namespaceURI) {
        if (a.isEqualNode(b)) {
          b.remove();
          i++;
          continue;
        }
        // (SVGs are cached by element identity in `svgArt.ts`: replace when content differs rather than mutating)
        // Keep comparisons and keyed item cards separate. A text-only label also needs a
        // fresh panel when it replaces a container. Otherwise the kit
        // keeps drawing the old child panels (a trophy's lines above a curio's name).
        const sameLayout = a.classList.contains('tt-cards') === b.classList.contains('tt-cards')
          && !!a.firstElementChild === !!b.firstElementChild
          && a.hasAttribute('data-kit-keyed') === b.hasAttribute('data-kit-keyed');
        if (sameLayout && a.namespaceURI !== SVG_NS) {
          syncAttributes(a, b);
          morphChildren(a, b);
          b.remove();
          i++;
          continue;
        }
      }
    }
    target.replaceChild(next, prev);
    i++;
  }
  while (cur.length > i) cur[cur.length - 1].remove();
}

function syncAttributes(a: Element, b: Element): void {
  const aAttrs = a.attributes;
  for (let i = aAttrs.length - 1; i >= 0; i--) {
    const name = aAttrs[i].name;
    if (!b.hasAttribute(name)) a.removeAttribute(name);
  }
  const bAttrs = b.attributes;
  for (let i = 0; i < bAttrs.length; i++) {
    const { name, value } = bAttrs[i];
    if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
}

/** Updates `#tooltip`'s DOM in place so `SheetTree` reuses its panels instead of tearing down and rebuilding ~55
 *  panels on every inventory item hover switch. */
function writeTooltipHtml(t: HTMLElement, fullHtml: string): void {
  morphTemplate ??= document.createElement('template');
  morphTemplate.innerHTML = fullHtml;
  morphChildren(t, morphTemplate.content);
}

const el = (): HTMLElement => cachedId('tooltip')!;

/** The tooltip's size as laid out for what it shows and the window (comparison cards side by side, or stacked when
 *  that is too wide), measured when it's shown or the window's size changes, so a move only places it: laid out on
 *  every move, stacked cards were taken apart and stacked again each time, two layouts of them (tools/stalls
 *  `--scenario sweep`: 10 to 16 ms of the browser's work after each move). null: to be measured. */
let laidOut: { width: number; height: number; w: number; h: number } | null = null;
/** last HTML written into `#tooltip`: re-entering the same item skips DOM teardown and panel rebuild */
let lastHtml = '';
/** bounded cache of laid-out tooltip dimensions by viewport + UI scale + HTML, avoiding forced Blink reflows on sweep */
const sizeCache = new Map<string, { w: number; h: number; stacked: boolean; wide: boolean }>();
const SIZE_CACHE_MOST = 96;

/** The tooltip's one card (a skill's, an attribute's), or none where it compares two. */
const loneCard = (t: HTMLElement): HTMLElement | null => t.querySelector<HTMLElement>(':scope > .tt-card');

/** A lone card taller than `most` (css px) laid out wider, its text in fewer lines; whether it was. On a phone held
 *  sideways Savage Fists' card was 104% of the window's height, its last lines under the screen's edge. */
function widened(t: HTMLElement, most: number): boolean {
  const card = loneCard(t);
  if (!card) return false;
  card.classList.remove('wide');
  if (t.offsetHeight <= most) return false;
  card.classList.add('wide');
  return true;
}

function sizeOf(t: HTMLElement): { w: number; h: number } {
  const width = window.innerWidth, height = window.innerHeight;
  if (laidOut && laidOut.width === width && laidOut.height === height) return laidOut;
  const cacheKey = `${width}x${height}|${uiScales.ui}|${lastHtml}`;
  const cached = lastHtml ? sizeCache.get(cacheKey) : undefined;
  if (cached) {
    if (cached.stacked) t.querySelector<HTMLElement>('.tt-cards')?.classList.add('stack');
    loneCard(t)?.classList.toggle('wide', cached.wide);
    laidOut = { width, height, w: cached.w, h: cached.h };
    return laidOut;
  }
  const cards = t.querySelector<HTMLElement>('.tt-cards');
  let stacked = false;
  if (cards) {
    cards.classList.remove('stack');
    if (t.offsetWidth > width - 16) {
      cards.classList.add('stack');
      stacked = true;
    }
  }
  const wide = widened(t, height - 16);
  laidOut = { width, height, w: t.offsetWidth, h: t.offsetHeight };
  if (lastHtml && laidOut.w > 0) {
    sizeCache.set(cacheKey, { w: laidOut.w, h: laidOut.h, stacked, wide });
    if (sizeCache.size > SIZE_CACHE_MOST) sizeCache.delete(sizeCache.keys().next().value!);
  }
  return laidOut;
}

// Keep the tooltip fully on screen: flip left/up when needed, stack comparison
// cards vertically when side-by-side is too wide, widen a lone card too tall for
// the window, and clamp as a last resort.
// Moved by its transform alone, on a layer of its own (_tooltip.scss): placed by
// left/top, each move laid it out and painted it again, with what lay under it.
function place(e: MouseEvent): void {
  const t = el();
  const maxW = window.innerWidth - 16, maxH = window.innerHeight - 16;
  const { w, h } = sizeOf(t);
  let x = e.clientX + 18, y = e.clientY + 14;
  if (x + w > maxW + 8) x = e.clientX - w - 18;
  if (y + h > maxH + 8) y = e.clientY - h - 14;
  x = Math.max(8, Math.min(x, maxW + 8 - w));
  y = Math.max(8, Math.min(y, maxH + 8 - h));
  // (on the screen's pixels, its text crisp: a css px is 1.25 of them at 125%)
  const px = (v: number): number => Math.round(v * devicePixelRatio) / devicePixelRatio;
  t.style.transform = `translate(${px(x)}px, ${px(y)}px)`;
}

const round = (k: StatKey, v: number): number => { const f = 10 ** (STATS[k].dec || 0); return Math.round(v * f) / f; };

function deltaHTML(k: StatKey, d: number): string {
  if (Math.abs(d) < 0.05) return '';
  const cls = d > 0 ? 'up' : 'down';
  return ` <span class="tt-delta ${cls}">(${d > 0 ? '+' : '−'}${round(k, Math.abs(d))})</span>`;
}

/** One item card. `other` (optional) = item to diff against (shows per-stat deltas). `cls`: the
 *  class it belongs to (the hero's by default; the save slots screen shows every class's gear). */
function card(item: Item, { header = '', other = null as Item | null, showDelta = false, cls = G.player.cls } = {}): string {
  const r = rarityOf(item.rarity);
  const implicit = new Set(implicitsFor(item.slot, cls).map(([k]) => k));
  let html = `<div class="tt-card" data-kit-keyed="" style="--c:${r.color}">`;
  if (header) html += `<div class="tt-header">${header}</div>`;
  html += `<div class="tt-head"><div class="tt-icon" style="--c:${r.color}">${itemIconSVG(item)}</div><div class="tt-name" style="color:${r.color}">${item.name}</div></div>`;
  const pw = itemPower(item), opw = other ? itemPower(other) : 0;
  const pdelta = showDelta && other && pw !== opw ? `<span class="tt-delta ${pw > opw ? 'up' : 'down'}">${pw > opw ? '▲' : '▼'} ${Math.abs(pw - opw)}</span>` : '';
  html += `<div class="tt-type">${r.name} ${isTwoHanded(item, cls) ? 'Two-handed ' : fitsOffhand(item, cls) ? 'One-handed ' : ''}${SLOT_INFO[item.slot].label} · Item level ${item.ilvl} · Power ${pw}${pdelta ? ' ' + pdelta : ''}</div>`;
  if (item.school) html += `<div class="tt-stat implicit" style="color:${schoolCss(item.school)}">School of ${SCHOOLS[item.school].name}</div>`;
  for (const [k, v] of statEntries(item.stats)) {
    const d = showDelta ? v - (other?.stats[k] || 0) : 0;
    html += `<div class="tt-stat ${implicit.has(k) ? 'implicit' : ''}">${formatStat(k, v)}${showDelta ? deltaHTML(k, d) : ''}</div>`;
  }
  // stats the other item has that this one lacks
  if (showDelta && other) {
    for (const [k, v] of statEntries(other.stats)) {
      if (k in item.stats) continue;
      html += `<div class="tt-stat lost"><s>${formatStat(k, v)}</s> <span class="tt-delta down">(−${round(k, v)})</span></div>`;
    }
  }
  return html + blockNote(item, cls) + '</div>';
}

/** A shield spells out how its block works (Player.tryBlock), with its own numbers. */
function blockNote(item: Item, cls: ClassDef): string {
  const chance = item.stats.block ?? 0, amount = Math.round(item.stats.blockAmount ?? 0);
  if (amount <= 0) return '';
  const raise = cls.skills.find((s) => s.block);
  let t = `Lowered, the shield has a ${Math.round(chance)}% chance to stop ${amount} damage of a hit, then needs ${BLOCK.recovery}s to recover.`;
  if (raise) {
    t += ` Held up with ${raise.name}, it stops ${Math.round(amount * raise.block!)} damage of every hit from the front.`
      + ` A bigger hit breaks the guard: ${BLOCK.guardBreak}s of stagger, when you can only move.`;
  }
  return `<div class="tt-foot tt-block">${t}</div>`;
}

/** equipped: undefined = no comparison, null = empty slot, Item = compare against it. */
export function itemTooltipHTML(item: Item, equipped?: Item | null, cls?: ClassDef): TooltipContent {
  const r = rarityOf(item.rarity);
  // equipped === undefined: no comparison; null: slot is empty; item: compare against it
  if (equipped === undefined) return { html: card(item, { cls }), color: r.color };
  let html = '<div class="tt-cards">';
  html += card(item, { other: equipped, showDelta: true });
  if (equipped) {
    html += card(equipped, { header: 'Currently equipped' });
  } else {
    html += `<div class="tt-card empty"><div class="tt-header">Currently equipped</div><div class="tt-type">Nothing in the ${SLOT_INFO[item.slot].label} slot — this is a pure upgrade.</div></div>`;
  }
  html += '</div>';
  return { html, color: r.color };
}

function show(c: TooltipContent, at: { clientX: number; clientY: number }): void {
  const t = el();
  const fullHtml = c.html + (c.foot ? `<div class="tt-footbar">${c.foot}</div>` : '');
  if (fullHtml !== lastHtml) {
    writeTooltipHtml(t, fullHtml);
    lastHtml = fullHtml;
    laidOut = null;
  }
  t.classList.remove('hidden');
  beside = false;
  place(at as MouseEvent);
}

// With a mouse the tooltip follows hovering. With touch (where the browser's emulated mouse events
// are ignored) a tap opens it pinned beside the element, and the next tap anywhere closes it.
let pinned = false;
/** whether tooltips are held off (a divider dragged: each one shown laid the page out again, `sizeOf`) */
let held = false;

/** Tooltips held off (`on`, the one shown hidden) or let show again. */
export function holdTooltips(on: boolean): void {
  held = on;
  if (on) hideTooltip();
}
document.addEventListener('pointerdown', (e) => {
  if (pinned && !el().contains(e.target as Node)) hideTooltip();
}, true);

export function bindTooltip(node: HTMLElement, getContent: () => TooltipContent | null): void {
  node.addEventListener('mouseenter', (e) => {
    if (input.touchMode || held) return;
    const c = getContent();
    if (c) show(c, e);
  });
  node.addEventListener('mousemove', (e) => { if (!input.touchMode && !pinned && !held) place(e); });
  node.addEventListener('mouseleave', () => { if (!input.touchMode) hideTooltip(); });
  node.addEventListener('click', () => {
    if (!input.touchMode) return;
    const c = getContent();
    if (!c) return;
    // (as drawn: a slot or an item the kit draws in its page element's place)
    const r = shownBox(node);
    show(c, { clientX: r.right - 6, clientY: r.top });
    pinned = true;
    el().classList.add('pinned');
  });
}

/** Shows `c` at a point of the page (for what isn't an element: a label over the world), pinned there with `pin` (touch),
 *  else following the mouse as `moveTooltip` moves it. */
export function showTooltipAt(c: TooltipContent, at: { clientX: number; clientY: number }, pin = false): void {
  show(c, at);
  pinned = pin;
  el().classList.toggle('pinned', pin);
}

/** Moves a following tooltip to the mouse. */
export function moveTooltip(at: { clientX: number; clientY: number }): void {
  if (!pinned && !beside) place(at as MouseEvent);
}

/** whether the tooltip stands where `showTooltipClear` put it: it stays there, the mouse moving or not */
let beside = false;
/** a box on the page (css px) */
interface PageBox { x: number; y: number; w: number; h: number }
/** a spot for the card: its place, how much of what it must keep clear of it covers (css px²), how far from `near` */
interface Spot { x: number; y: number; over: number; away: number }

/** how far the card keeps from what it stands clear of, and from the window's edges (css px) */
const CLEAR_GAP = 6;
/** the steps the window is searched by for a clear spot (css px) */
const SEARCH_STEP = 8;

/** The card laid out side by side or stacked (its comparison under the item), measured: its size (css px). */
function layOut(t: HTMLElement, stacked: boolean): { w: number; h: number } {
  const cards = t.querySelector<HTMLElement>('.tt-cards');
  if (cards) {
    cards.classList.remove('stack');
    if (stacked || t.offsetWidth > innerWidth - 16) cards.classList.add('stack');
  }
  laidOut = { width: innerWidth, height: innerHeight, w: t.offsetWidth, h: t.offsetHeight };
  return laidOut;
}

/** How much of `a` lies on `b` (css px²). */
function areaOn(a: PageBox, b: PageBox): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** The places from `from` to `to` by `SEARCH_STEP`, `to` itself among them. */
function stepsTo(from: number, to: number): number[] {
  const out: number[] = [];
  for (let v = from; v < to; v += SEARCH_STEP) out.push(v);
  out.push(Math.max(from, to));
  return out;
}

/** The spot in the window for a card `w` by `h` that covers least of `clear`, the nearest `near` of those. */
function clearSpot(w: number, h: number, clear: PageBox[], near: { x: number; y: number }): Spot {
  const grown = clear.map((b) => ({ x: b.x - CLEAR_GAP, y: b.y - CLEAR_GAP, w: b.w + CLEAR_GAP * 2, h: b.h + CLEAR_GAP * 2 }));
  let best: Spot | null = null;
  for (const y of stepsTo(CLEAR_GAP, innerHeight - CLEAR_GAP - h)) {
    for (const x of stepsTo(CLEAR_GAP, innerWidth - CLEAR_GAP - w)) {
      const card = { x, y, w, h };
      const over = grown.reduce((sum, b) => sum + areaOn(card, b), 0);
      const away = Math.hypot(x + w / 2 - near.x, y + h / 2 - near.y);
      if (!best || over < best.over || (over === best.over && away < best.away)) best = { x, y, over, away };
    }
  }
  return best!;
}

/** Shows `c` where it covers none of `clear` (css px boxes), the nearest `near` such spot; its comparison stacked
 *  under the item where only that fits; where nothing fits, the spot covering least of them. Pinned there with `pin`
 *  (touch), else it stays there as the mouse moves. (The floor's names: a card over a pile's plate and tags hid them,
 *  from review on #1022, "Should not overlap".) */
export function showTooltipClear(c: TooltipContent, clear: PageBox[], near: { x: number; y: number }, pin = false): void {
  const t = el();
  const fullHtml = c.html + (c.foot ? `<div class="tt-footbar">${c.foot}</div>` : '');
  writeTooltipHtml(t, fullHtml);
  lastHtml = fullHtml;
  laidOut = null;
  t.classList.remove('hidden');
  const wide = layOut(t, false);
  let spot = clearSpot(wide.w, wide.h, clear, near);
  if (spot.over > 0 && t.querySelector('.tt-cards')) {
    const tall = layOut(t, true);
    const stacked = clearSpot(tall.w, tall.h, clear, near);
    if (stacked.over < spot.over) spot = stacked;
    else layOut(t, false);
  }
  const px = (v: number): number => Math.round(v * devicePixelRatio) / devicePixelRatio;
  t.style.transform = `translate(${px(spot.x)}px, ${px(spot.y)}px)`;
  beside = true;
  pinned = pin;
  t.classList.toggle('pinned', pin);
}

/** The tooltip's box on the page (css px) while it shows, else null (for the lab). */
export function tooltipBox(): PageBox | null {
  const t = el();
  if (t.classList.contains('hidden')) return null;
  const r = t.getBoundingClientRect();
  return r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
}

export function hideTooltip(): void {
  el().classList.add('hidden');
  el().classList.remove('pinned');
  pinned = false;
  beside = false;
}

export function itemTooltip(item: Item, withCompare = true): () => TooltipContent {
  return () => {
    const eq = G.profile.equipped[item.slot];
    // no comparison against itself
    const cmp = withCompare && eq?.id !== item.id ? (eq ?? null) : undefined;
    return itemTooltipHTML(item, cmp);
  };
}

/** A skill's tooltip: with `ofHero`, as the hero has it now (his weapons' way of it, the damage his modifiers make
 *  it: `skillDamage.ts`), else its base figures (another save's skill, whose gear isn't his). */
/** A skill's cost as its card says it, `now` the next cast's: red, with its own beside it, while it's raised (from
 *  play: "bloodrush should update its energy cost in tooltip too, but mark it in red (worse than original)"). */
function costText(def: SkillDef, now: number): string {
  return now > def.cost ? `<span class="tt-raised">${now} Energy</span> (${def.cost} at first)` : `${def.cost} Energy`;
}

/** The cost's place on the card, named by its skill so `updateSkillCost` finds it. */
const costHTML = (def: SkillDef, now: number): string =>
  `<span class="tt-cost" data-impl="${def.impl}" data-now="${now}">${costText(def, now)}</span>`;

/** A raised cost on the card shown kept up to the moment (each frame, from the HUD): a cast as it shows raises it, its
 *  cooldown run out brings it down. Written only as it changes. */
export function updateSkillCost(): void {
  const tip = el();
  if (hasKept(tip, 'hidden', true)) return;
  const at = tip.querySelector<HTMLElement>('.tt-cost');
  const def = at && G.player.known.get(at.dataset.impl ?? '')?.def;
  if (!at || !def) return;
  const now = G.player.costOf(def);
  if (String(now) === at.dataset.now) return;
  at.dataset.now = String(now);
  at.innerHTML = costText(def, now);
}

export function skillTooltip(raw: SkillDef, ofHero = true): () => TooltipContent {
  return () => {
    const hero = ofHero ? G.player : null;
    const def = hero?.known.get(raw.impl)?.def ?? raw;
    const stats = hero?.stats ?? null;
    let html = `<div class="tt-card" style="--c:${def.icon.color}"><div class="tt-name" style="color:${def.icon.color}">${def.name}</div>`;
    html += `<div class="tt-type">${def.tags.join(' · ')}</div>`;
    html += `<div class="tt-desc">${def.desc}</div>`;
    html += skillDamageHTML(def, stats) + skillHealHTML(def, stats) + skillWardHTML(def, stats) + skillWallHTML(def, G.run?.wave ?? 1);
    const bits = [];
    // (a cost raised by casts within its cooldown, Bloodrush's, is what the next cast costs now, in red, kept up to the
    // moment while the card shows: `updateSkillCost`)
    if (def.overCooldownCost) bits.push(costHTML(def, hero?.costOf(def) ?? def.cost));
    else if (def.cost) bits.push(def.channel ? `${def.cost} Energy / sec` : `${def.cost} Energy`);
    if (def.overCooldownCost) bits.push(`×${def.overCooldownCost} a cast within its cooldown`);
    if (def.lasts) bits.push(`${def.lasts}s at most from a full bar`);
    if (def.gain) bits.push(`+${def.gain} Energy per hit`);
    // (a drawn shot's castTime is what follows its release: its charge is the draw)
    if (def.draw) bits.push(`${def.draw}s to full draw`);
    else if (def.castTime >= 1) bits.push(`${def.castTime}s to charge`);
    if (def.cooldown) bits.push(`${def.cooldown}s cooldown`);
    html += `<div class="tt-foot">${bits.join(' · ')}</div>`;
    html += skillRamHTML(def);
    if (def.both) html += `<div class="tt-foot">With no staff, put it on two keys: either casts it from one hand, both together from both hands, for ${def.both.cost} Energy / sec.</div>`;
    const alt = (id?: string) => (id ? G.player.known.get(id)?.def.name : undefined);
    if (def.needs === 'shield') {
      const two = alt(def.fallback?.twoHanded), dual = alt(def.fallback?.dual), one = alt(def.fallback?.oneHanded);
      const alts = [two && `${two} with a two-handed weapon`, dual && `${dual} with a weapon in each hand`, one && `${one} with a one-handed weapon`].filter(Boolean);
      html += `<div class="tt-foot">Needs a shield.${alts.length ? ` Without one this key uses ${alts.join(', or ')}.` : ''}</div>`;
    } else if (def.needs === 'dual') {
      html += `<div class="tt-foot">Needs a weapon in each hand.</div>`;
    } else if (def.needs === 'twoHanded') {
      const sh = alt(def.fallback?.shield), one = alt(def.fallback?.oneHanded);
      const alts = [sh && `${sh} with a shield`, one && `${one} with a one-handed weapon`].filter(Boolean);
      html += `<div class="tt-foot">Needs a two-handed weapon.${alts.length ? ` Without one this key uses ${alts.join(', or ')}.` : ''}</div>`;
    } else if (def.needs === 'fist') {
      html += `<div class="tt-foot">Needs your weapon hand empty. With a shield on the other arm, a little lighter.</div>`;
    } else if (def.needs === 'armed' || def.needs === 'weapon') {
      const bare = alt(def.fallback?.bare);
      html += `<div class="tt-foot">Needs a weapon.${bare ? ` With both hands empty this key uses ${bare}.` : ''}</div>`;
    } else if (def.needs === 'bare') {
      html += `<div class="tt-foot">Needs both hands empty: no weapon, no shield.</div>`;
    }
    html += '</div>';
    return { html, color: def.icon.color };
  };
}
