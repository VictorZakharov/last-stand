// Versus (net/versus.ts, game/versus.ts): the mob player's HUD while he plays the foes. Playing a foe, it has the
// hero's own bottom bar (from the owner: "we need a professional HUD similar to character HUD, can reuse same code"):
// `hud.ts` lends it (`lendBottomBar`) and this writes it as `hud.ts` writes the hero's, the page's `#bottombar` the
// engine's bar follows (`bottomBar.ts`, `hotbarPanel.ts`): the left orb the foe's health, the right one its energy
// (`FOE_ENERGY`), a slot a move (entities/foeMoves.ts: its painted icon, else a glyph by what it does, `moveFaces.ts`, its key, its
// cooldown's sweep and seconds as the simulator last said them, `moveReadyIn`, its card by hover; from the owner:
// "attacks should reflect on the skill bar too, with descriptions"). Touch's bottom bar has no slots (the touch
// buttons are the hero's), so there the moves stand as a row of buttons a tap makes (`pressMove`). Over the bar, what
// he does now (flying free and pointing at a foe, asking for it, playing it, refused) and its keys, and on touch
// Possess and Let go. Written only as what it says changes.
import { drawVersusBar, followVersusFoot } from './versusSheet';
import { moveArt, moveFace } from './moveFaces';
import { G } from '../../../state';
import { input } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { energyHere, moveReadyIn, playsMobs, possessedHere, possessionAsked, refusedWhy } from '../../../net/versus';
import { letGoOfFoe, MOVE_KEY_NAMES, MOVE_KEYS, pointedFoe, possessPointed, pressMove } from '../../../game/versus';
import { myWish, rollNews } from '../../../net/versusMuster';
import { mouseGlyph } from '../../mouseGlyph';
import { healthOf, kindName } from '../warband/roster';
import { cardPointed, noteNow } from '../warband/notes';
import { FOE_ENERGY, moveCost, movesOf, type FoeMove } from '../../../entities/foeMoves';
import { bindTooltip } from '../../tooltip';
import { screen } from '../../screenKit';
import { cachedId, followClass } from '../../domCache';
import { cooldownText, lendBottomBar } from '../../hud';
import { barReading } from '../../barReading';
import type { Enemy } from '../../../entities/enemy';

let bar: HTMLElement | null = null;
let shown = false;
let said = '';
/** the foe whose moves the slots are, and the slots' cooldowns as last written (their words and sweeps) */
let slotsOf: Enemy | null = null;
let moves: FoeMove[] = [];
let cooling: string[] = [];
/** whether the bottom bar is this screen's now */
let lent = false;
/** what was last written on the bottom bar's bars (`hud.ts` keeps its own as it gets the bar back) */
const barWritten = new Map<Element, string>();

function part(name: string): HTMLElement { return bar!.querySelector<HTMLElement>('.' + name)!; }
/** A part of the page's bottom bar. */
const ofBar = (selector: string): HTMLElement => cachedId('bottombar')!.querySelector<HTMLElement>(selector)!;

/** What the bar says now (`[L]` and `[R]` a mouse drawn with that button lit), and which buttons it has. */
function saying(): { what: string; take: boolean; go: boolean } {
  const touch = input.touchMode;
  const foe = possessedHere();
  const news = rollNews();
  const wish = myWish();
  const waits = wish ? ` · waiting for ${kindName(wish)}` : '';
  if (foe) {
    const keys = touch ? '' : ' · R lets go · V changes the view';
    return { what: news || `Playing ${foe.def.name}${keys}${waits}`, take: false, go: true };
  }
  if (possessionAsked() >= 0) return { what: 'Taking the foe…', take: false, go: false };
  const told = news || noteNow() || refusedWhy();
  if (told) return { what: told, take: false, go: false };
  // (a card open: it says the rest itself, but where it has none to take)
  if (cardPointed.kind) {
    const none = !cardPointed.on && !cardPointed.wished && !cardPointed.canWish;
    return { what: none ? `${cardPointed.kind} · none to take` : '', take: false, go: false };
  }
  const pointed = pointedFoe();
  if (pointed) {
    const what = touch ? '' : `${pointed.name} · ${healthOf(pointed)} health · [L] or E possess`;
    return { what, take: true, go: false };
  }
  // (told once: nothing stands here after his first card)
  if (cardPointed.told) return { what: '', take: false, go: false };
  return { what: touch ? 'Tap a card to choose a foe' : '[L] possess · [R] autoplay as it spawns', take: false, go: false };
}

/** `words` as the line's markup, its mice drawn. */
const lineHtml = (words: string): string => words.split(/(\[[LR]\]| · )/).filter(Boolean).map((piece) => (
  piece === '[L]' ? mouseGlyph('left') : piece === '[R]' ? mouseGlyph('right')
    : `<span>${piece.trim().replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</span>`)).join('');

/** A move's keys as its card says them. */
const keysOf = (i: number): string => MOVE_KEY_NAMES[i] + (i === 0 ? ' · Space' : '');
/** A move's key as its slot shows it (the mouse's buttons for the first two, as the hero's bar has them). */
const slotKey = (i: number): string => MOVE_KEY_NAMES[i];

/** The slots made again for foe `foe`'s moves (none: no slots), on the bottom bar and in the touch row. */
function buildSlots(foe: Enemy | null): void {
  slotsOf = foe;
  moves = foe ? movesOf(foe).slice(0, MOVE_KEYS.length) : [];
  cooling = moves.map(() => '');
  const row = part('vs-moves');
  row.replaceChildren(...moves.map(touchSlot));
  if (lent) cachedId('hotbar')!.replaceChildren(...moves.map(barSlot));
}

/** A move's slot on the bottom bar, in the hero's slot's markup (`makeSkillSlot` in hud.ts). */
function barSlot(m: FoeMove, i: number): HTMLElement {
  const face = moveFace(m.name);
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.dataset.move = m.name;
  slot.style.background = `radial-gradient(circle at 50% 40%, ${face.color}40, #0b0a0c 75%)`;
  // (its painted icon, as a hero's skill shows its own; its glyph where it has none)
  const art = slotsOf ? moveArt(m.name, slotsOf.def.model) : undefined;
  const icon = document.createElement('span');
  if (art) {
    slot.classList.add('art');
    icon.className = 'icon art';
    icon.style.backgroundImage = `url('${art}')`;
  } else {
    icon.className = 'icon';
    icon.style.color = face.color;
    icon.textContent = face.glyph;
  }
  const key = document.createElement('span');
  key.className = 'key';
  key.textContent = slotKey(i);
  slot.append(icon, Object.assign(document.createElement('div'), { className: 'cd' }),
    Object.assign(document.createElement('div'), { className: 'cdt' }), key);
  bindTooltip(slot, () => tipOf(m, i));
  return slot;
}

/** A move's button in the touch row: a tap makes it. */
function touchSlot(m: FoeMove, i: number): HTMLElement {
  const slot = document.createElement('button');
  slot.type = 'button';
  slot.className = 'vs-move';
  slot.innerHTML = '<b class="vs-name"></b><span class="vs-cd">\u00a0</span>';
  slot.querySelector('.vs-name')!.textContent = m.name;
  slot.addEventListener('pointerdown', (e) => e.stopPropagation());
  slot.addEventListener('click', (e) => { e.stopPropagation(); pressMove(i); });
  bindTooltip(slot, () => tipOf(m, i));
  return slot;
}

/** A move's card: its name, its words, its cooldown, its keys. */
function tipOf(m: FoeMove, i: number): { html: string; color: string } {
  const foe = possessedHere();
  const every = foe ? m.every(foe) : 0;
  const cost = foe ? moveCost(foe, m, i) : 0;
  const color = moveFace(m.name).color;
  const costLine = cost > 0 ? `<div class="tt-desc">Energy ${cost}</div>` : '<div class="tt-desc">No energy</div>';
  const key = input.touchMode ? '' : `<div class="tt-desc">Key: ${keysOf(i)}</div>`;
  const html = `<div class="tt-card" style="--c:${color}"><div class="tt-name" style="color:${color}">${m.name}</div>`
    + `<div class="tt-desc">${m.about}</div>${costLine}<div class="tt-desc">Cooldown ${every.toFixed(1)} s</div>`
    + `${key}</div>`;
  return { html, color };
}

/** `value` written to `el`'s `what` (a style's property, or its words), only as it changes. */
function write(el: HTMLElement, what: string, value: string): void {
  const key = `${what}:${value}`;
  if (barWritten.get(el) === key) return;
  barWritten.set(el, key);
  if (what === 'text') el.textContent = value;
  else el.style.setProperty(what, value);
}
const share = (k: number): string => `${(Math.max(0, Math.min(1, k)) * 100).toFixed(1)}%`;

/** The slots' cooldowns and costs, and the bottom bar's orbs: the foe's health and its energy. */
function updateSlots(foe: Enemy | null): void {
  const touchRow = part('vs-moves').children;
  const barRow = lent ? cachedId('hotbar')!.children : null;
  const energy = energyHere();
  for (let i = 0; i < moves.length; i++) {
    const left = moveReadyIn(i);
    const every = foe ? moves[i].every(foe) : 0;
    const short = !!foe && energy < moveCost(foe, moves[i], i);
    const words = cooldownText(left, 1);
    const sweep = every > 0 ? share(left / every) : '0%';
    const now = `${words}|${sweep}|${short}`;
    if (now === cooling[i]) continue;
    cooling[i] = now;
    const touch = touchRow[i] as HTMLElement;
    touch.classList.toggle('cooling', left > 0 || short);
    touch.querySelector('.vs-cd')!.textContent = words || '\u00a0';
    const slot = barRow?.[i] as HTMLElement | undefined;
    if (!slot) continue;
    slot.classList.toggle('nomana', short);
    slot.querySelector<HTMLElement>('.cd')!.style.setProperty('--p', sweep);
    slot.querySelector('.cdt')!.textContent = words;
  }
  if (!lent || !foe) return;
  const life = Math.max(0, foe.life / foe.maxLife);
  write(ofBar('.bar.life .fill'), 'width', share(life));
  write(ofBar('.bar.life .lag'), 'width', share(life));
  write(ofBar('.bar.life .txt'), 'text', barReading(Math.max(0, foe.life), foe.maxLife, 'up'));
  const low = life < 0.3;
  if (ofBar('.bar.life').classList.contains('low') !== low) ofBar('.bar.life').classList.toggle('low', low);
  write(ofBar('.bar.energy .fill'), 'width', share(energy / FOE_ENERGY.pool));
  write(ofBar('.bar.energy .txt'), 'text', barReading(energy, FOE_ENERGY.pool, 'down'));
}

/** Whether foe `foe`'s moves now are the ones its slots show. */
function sameMoves(foe: Enemy | null): boolean {
  if (!foe) return moves.length === 0;
  const now = movesOf(foe);
  const count = Math.min(now.length, MOVE_KEYS.length);
  return count === moves.length && moves.every((m, i) => m === now[i]);
}

/** The bottom bar taken from the hero for a foe played on a desktop (`on`), or given back. */
function lend(on: boolean): void {
  if (lent === on) return;
  lent = on;
  barWritten.clear();
  // (the hero's slots made again by hud.ts as it's given back, and the foe's here as it's taken)
  if (!on) ofBar('.bar.life').classList.remove('low');
  lendBottomBar(on);
  slotsOf = null;
}

function render(): void {
  const foe = possessedHere();
  lend(!!foe && !input.touchMode);
  // (made again as the foe changes, or its moves do: a twin left alone takes on its brother's)
  if (foe !== slotsOf || !sameMoves(foe)) buildSlots(foe);
  updateSlots(foe);
  // (nobody played: a plain line of ink under the warband's strip)
  bar!.classList.toggle('bare', !foe);
  const s = saying();
  const key = `${s.what}|${s.take}|${s.go}|${!foe}`;
  if (key === said) return;
  said = key;
  part('vs-what').innerHTML = lineHtml(s.what);
  part('vs-take').classList.toggle('hidden', !s.take);
  part('vs-go').classList.toggle('hidden', !s.go);
  bar!.classList.toggle('silent', !s.what && !(s.take && input.touchMode));
  bar!.classList.toggle('corner', !foe && s.take && !s.what);
}

screen({
  init() {
    bar = document.getElementById('versus-bar');
    if (!bar) return;
    drawVersusBar(bar);
    // (a press on the bar is its own, never the world's beneath it)
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    part('vs-take').addEventListener('click', (e) => { e.stopPropagation(); sfx.click(); possessPointed(); });
    part('vs-go').addEventListener('click', (e) => { e.stopPropagation(); sfx.click(); letGoOfFoe(); });
  },
  frame() {
    if (!bar) return;
    const want = playsMobs() && G.mode === 'run';
    if (want !== shown) {
      shown = want;
      bar.classList.toggle('hidden', !want);
      said = '';
      if (!want) {
        lend(false);
        buildSlots(null);
      }
    }
    if (want) render();
    if (want) followVersusFoot();
    // (a foe played: the crosshair the watching HUD hides is its aim in the close views, and its bar shows)
    followClass(cachedId('hud')!, 'plays-foe', want && !!possessedHere());
  },
});
