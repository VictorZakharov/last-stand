import { sfx } from '../core/audio';
import { AI_LEVEL_ORDER, type AiLevelId } from '../data/aiHeroes';
import { CLASSES, CLASS_IDS } from '../data/classes';
import { DUEL_WINS } from '../game/duel';
import { warMode } from '../game/warTable';
import { isCoop } from '../net/role';

const el = (id: string) => document.getElementById('war-' + id)!;
let heroes = false, side: 1 | 2 = 1, wins = 3, level: AiLevelId = 'medium';
const picks = [0, 0, 0];

export function duelOrders() {
  if (!heroes || isCoop() || warMode() !== 'custom') return null;
  return { level, aSide: side, wins, classes: picks.slice(0, side * 2 - 1).map(i => CLASS_IDS[i - 1] ?? '') };
}

export function wireDuelOrders(refresh: () => void): void {
  function bind(id: string, change: () => void) {
    el(id).onclick = () => { sfx.click(); change(); refresh(); };
  }
  bind('monsters', () => { heroes = false; });
  bind('heroes', () => { heroes = !isCoop(); });
  bind('1v1', () => { side = 1; });
  bind('2v2', () => { side = 2; });
  for (const n of DUEL_WINS) bind('wins-' + n, () => { wins = n; });
  for (const l of AI_LEVEL_ORDER) bind(l, () => { level = l; });
  for (let i = 0; i < 3; i++) {
    const row = document.createElement('div'), id = 'hero-' + i;
    row.className = 'biome-row';
    row.id = 'war-' + id;
    row.innerHTML = '<span class="br-label"></span><div class="seg war-step">' +
      '<button id="war-' + id + '-prev" aria-label="Previous class">‹</button><span class="wv-val"></span>' +
      '<button id="war-' + id + '-next" aria-label="Next class">›</button></div>';
    el('lineup').append(row);
    const count = CLASS_IDS.length + 1;
    bind(id + '-prev', () => { picks[i] = (picks[i] + count - 1) % count; });
    bind(id + '-next', () => { picks[i] = (picks[i] + 1) % count; });
  }
}

export function drawDuelOrders(card: HTMLElement): boolean {
  if (isCoop()) heroes = false;
  el('contest').classList.toggle('hidden', isCoop() || warMode() !== 'custom');
  const on = !!duelOrders();
  card.querySelectorAll('.war-match').forEach(row => row.classList.toggle('hidden', !on));
  function mark(id: string, selected: boolean) {
    el(id).classList.toggle('active', selected);
    el(id).setAttribute('aria-pressed', String(selected));
  }
  mark('monsters', !heroes);
  mark('heroes', heroes);
  if (!on) return false;
  card.querySelectorAll('.war-custom, .vc-wave').forEach(row => row.classList.add('hidden'));
  mark('1v1', side === 1);
  mark('2v2', side === 2);
  for (const n of DUEL_WINS) mark('wins-' + n, wins === n);
  for (const l of AI_LEVEL_ORDER) mark(l, level === l);
  for (let i = 0; i < 3; i++) {
    const row = el('hero-' + i);
    row.classList.toggle('hidden', side === 1 && i > 0);
    row.querySelector('.br-label')!.textContent = side === 1 ? 'Opponent' : i === 0 ? 'Ally' : 'Rival ' + i;
    row.querySelector('.wv-val')!.textContent = picks[i] ? CLASSES[CLASS_IDS[picks[i] - 1]].name : 'Random';
  }
  el('sum').textContent = 'Practice duel · Equal gear · No loot or score';
  return true;
}
