// The status row over the health bar (`#buffs`, from play: "should display current status effects on hero.. and their
// count, for example how many vines (why they cannot move) etc ... in fights only ofc... above health bar"): the local
// hero's effects in a fight (`statusesOf`, ui/statusList.ts), each an icon with its count and its time left, its name
// and what it does in its tooltip (the mouse's hover, a tap on touch). Nothing in the lobby or the village.
// Written only as it changes: an effect's element is made as it comes and taken out as it goes, its texts set only
// when they differ, so a frame with nothing new writes nothing.
import { G } from '../state';
import { STATUS, type StatusId } from '../data/statusEffects';
import { statusesOf, leftText, type Shown, type StatusHero } from './statusList';
import { bindTooltip, hideTooltip, type TooltipContent } from './tooltip';
import { heroHolds } from '../entities/heroHolds';
import { SKILL_IMPLS } from '../combat/skills';
import { SKILL_KEYS } from '../loot/loadout';
import { statusWords, type Ways } from './statusWords';
import { aleBoost } from '../game/aleBoost';
import type { Player } from '../entities/player';
import { statusRowFights } from './statusRowAt';

interface Shownel { el: HTMLElement; count: HTMLElement; left: HTMLElement; now: Shown }
const shown = new Map<StatusId, Shownel>();
/** the effect the tooltip was last opened over, put away with it if the effect goes */
let tipOver: StatusId | null = null;
let row: HTMLElement | null = null;

/** When a heal last came in on hero `p` from any healer (`Player.healsIn`), or null with none. */
function lastHealAt(p: Player): number | null {
  let at: number | null = null;
  for (const heal of p.healsIn.values()) at = Math.max(at ?? heal.at, heal.at);
  return at;
}

/** What of hero `p`'s state the row reads. */
function heroOf(p: Player): StatusHero {
  return {
    vines: p.vines, rootedUntil: p.rootedUntil, caged: heroHolds.caged(p), stunnedUntil: p.stunnedUntil,
    seizedUntil: p.seizedUntil,
    guardBroken: p.guardBroken, drag: p.drag, chilledUntil: p.chilledUntil, heldUntil: p.heldUntil,
    heldFrozen: p.heldFrozen, ward: p.ward, unchainedUntil: p.unchainedUntil, healAt: lastHealAt(p),
    aleWaves: aleBoost.waves,
    brew: aleBoost.brew,
  };
}

/** The skills on hero `p`'s bar that change what an effect's words say, each named once. */
function waysOf(p: Player): Ways {
  const ways: Ways = { dashes: [], cuts: [], blinks: [], rips: [], shield: p.gear.shield };
  const add = (names: string[], name: string): void => {
    if (!names.includes(name)) names.push(name);
  };
  for (const key of SKILL_KEYS) {
    const def = p.skillAt(key)?.def;
    if (!def) continue;
    const impl = SKILL_IMPLS[def.impl];
    if (impl?.dashes) add(ways.dashes, def.name);
    if (impl?.cutsVines) add(ways.cuts, def.name);
    if (impl?.blinks) add(ways.blinks, def.name);
    if (def.ripsThrough) add(ways.rips, def.name);
  }
  return ways;
}

/** The line under an effect's words saying where it stands now. */
function nowLine(s: Shown): string {
  const left = leftText(s.left);
  const bits: string[] = [];
  if (s.id === 'vines') bits.push(`${s.count.slice(1)} ${s.count === '×1' ? 'vine holds' : 'vines hold'} you`);
  else if (s.id === 'hemmed') bits.push(`${s.count.slice(1)} slower`);
  else if (s.id === 'ward') bits.push(`${s.count} damage left to take`);
  else if (s.id === 'ale' || s.id === 'cider' || s.id === 'bitter') bits.push(`${s.count} ${s.count === '1' ? 'wave' : 'waves'} left`);
  if (left) bits.push(`${left}s left`);
  return bits.join(' · ');
}

/** The tooltip of effect `id`, as it stands when it opens. */
function tipOf(id: StatusId): TooltipContent | null {
  const s = shown.get(id);
  if (!s) return null;
  tipOver = id;
  const def = STATUS[id];
  const line = nowLine(s.now);
  // (its words for the hero as he is: the way out by the skills on his bar, read as it opens)
  const words = statusWords(id, waysOf(G.player));
  const html = `<div class="tt-card" style="--c:${def.color}">`
    + `<div class="tt-name" style="color:${def.color}">${def.name}</div>`
    + `<div class="tt-desc">${words}</div>${line ? `<div class="tt-foot">${line}</div>` : ''}</div>`;
  return { html, color: def.color };
}

/** Effect `s`'s element, made and put in its place in the row. */
function make(s: Shown): Shownel {
  const def = STATUS[s.id];
  const el = document.createElement('div');
  el.className = `buff status${def.bane ? ' bane' : ''}`;
  el.dataset.status = s.id;
  el.style.setProperty('--c', def.color);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', def.name);
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${def.path}"/></svg>`
    + '<b class="bc"></b><span class="bt"></span>';
  bindTooltip(el, () => tipOf(s.id));
  return { el, count: el.querySelector('.bc')!, left: el.querySelector('.bt')!, now: s };
}

const setText = (el: HTMLElement, v: string): void => { if (el.textContent !== v) el.textContent = v; };

/** Effect `id`'s element taken out of the row, and the tooltip over it put away. */
function drop(id: StatusId): void {
  shown.get(id)?.el.remove();
  shown.delete(id);
  if (tipOver === id) { hideTooltip(); tipOver = null; }
}

/** The row brought to hero `p`'s effects now (each frame, from `updateHud`); in no fight, `fight` false, it's empty. */
export function updateStatusRow(p: Player, fight: boolean): void {
  row ??= document.getElementById('buffs');
  if (!row) return;
  statusRowFights(fight);
  const now = fight && p.alive ? statusesOf(heroOf(p), G.time) : [];
  if (!now.length && !shown.size) return;
  const ids = new Set(now.map((s) => s.id));
  for (const id of [...shown.keys()]) if (!ids.has(id)) drop(id);
  let before: Element | null = row.firstElementChild;
  for (const s of now) {
    let it = shown.get(s.id);
    if (!it) shown.set(s.id, it = make(s));
    it.now = s;
    // (in the row's order: an effect that comes between two is put between them)
    if (it.el !== before) row.insertBefore(it.el, before);
    before = it.el.nextElementSibling;
    setText(it.count, s.count);
    setText(it.left, leftText(s.left));
  }
}
