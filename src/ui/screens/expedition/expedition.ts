// Both portals share a party picker. Only stable link IDs survive a roster refresh.
import { G } from '../../../state';
import { BIOMES, type BiomeId } from '../../../data/biomes';
import { COOP } from '../../../data/balance';
import { isCoop } from '../../../net/role';
import { selfId, session, occupied, unavailable as busyElsewhere, onExpedition } from '../../../net/session';
import { onMobSide, sideOf, versusOn } from '../../../net/versus';
import { sfx } from '../../../core/audio';
import { faceHtml, PARTY_FRAME } from '../../coopArt';
import { elementUnder } from '../../kit/drawn';
import { drawModal, windowShare } from '../../modalSheet';
import { dialog } from '../../dialogs';
import { screen } from '../../screenKit';
import type { Sheet } from '../../kit/sheet';

const compact = () => innerWidth < 640 || innerHeight < 540;
const gold = '#ffda92';
const sheet: Sheet = [
  ...PARTY_FRAME,
  { at: '.modal-box', box: () => ({ width: Math.min(836, windowShare(.96).w), padding: compact() ? [15, 12] : [30, 34],
    gap: compact() ? 8 : 15 }) },
  { at: '.trail-title', text: () => ({ face: 'display', weight: 700, size: compact() ? 24 : 32, color: '#fff0cc' }) },
  { at: '.trail-label', text: () => ({ size: compact() ? 13 : 15, weight: 700, upper: true, spacing: 1.3, color: gold }) },
  { at: '.trail-note', text: { size: 16, color: '#ddd0bc', whole: false } },
  { at: '.trail-columns, .trail-actions', flex: true, box: () => ({ direction: 'row', gap: compact() ? 6 : 15 }) },
  { at: '.trail-side', flex: true, hits: true, box: () => ({ direction: 'column', grow: 1, basis: 0, minWidth: 0,
    border: 1, padding: compact() ? 6 : 12, gap: 10 }), look: { fill: '#130e0b', border: '#594331', radius: 8 } },
  { at: '.party-side', look: { fill: ['#1a2926', '#0a1314'], border: '#57766d' } },
  { at: '.party-count', text: { color: '#a7e0c8' } },
  { at: '.trail-list', flex: true, scrolls: true, box: () => ({ direction: 'column', gap: compact() ? 3 : 5,
    grow: 1, overflow: 'scroll', maxHeight: Math.max(130, windowShare(.94).h - (compact() ? 202 : 304)) }) },
  { at: '.trail-member', flex: true, hits: true, box: () => ({ direction: 'row', alignItems: 'center',
    height: compact() ? 46 : 58, gap: compact() ? 5 : 10, padding: [0, compact() ? 5 : 10], border: 1, shrink: 0 }),
    look: { fill: ['#392a1c', '#211810'], border: '#755633', radius: 5 } },
  { at: '.trail-member.chosen', look: { fill: ['#28403b', '#182824'], border: '#537366' } },
  { at: '.trail-member.busy, .trail-member.empty', look: { fill: '#181514', border: '#392e27' } },
  { at: '.trail-id', flex: true, box: { direction: 'column', grow: 1, basis: 0, minWidth: 0, gap: 2 } },
  { at: '.trail-name', text: () => ({ size: compact() ? 15 : 18, weight: 700, align: 'start', color: '#fff3dc', whole: false }) },
  { at: '.trail-state', text: () => ({ size: compact() ? 12 : 14, color: '#c8bba9', align: 'start', whole: false }) },
  { at: '.busy .trail-state', text: { color: '#ffad86' } },
  { at: '.chosen .trail-state', text: { color: '#a7e0c8' } },
  { at: '.trail-sign', text: { size: 21, weight: 700, color: gold } },
  { at: '.trail-member .party-face', when: () => innerWidth < 560, box: { display: 'none' } },
  { at: '.trail-actions', box: { justify: 'end', wrap: true } },
  { at: '.trail-actions .btn', box: () => ({ padding: compact() ? [8, 10] : [11, 17] }) },
  { at: '.trail-back', box: { margin: [0, 'auto', 0, 0] } },
  { at: '.trail-member.dragging, .trail-side.target', ring: gold, look: { border: gold } },
];

const root = () => document.getElementById('expedition')!;
/** a partner no party can take: in another's fight, or on a Versus room's mob side (he goes along as the foes) */
const unavailable = (id: string) => busyElsewhere(id) || onMobSide(id);
const part = (name: string) => root().querySelector<HTMLButtonElement>('.' + name)!;
const picked = new Set<string>();
type Launch = (party: string[]) => void;
let launch: Launch | undefined, stamp = '';
let drag: { id: string; x: number; y: number; held: boolean } | undefined;
let suppress = 0;
const shown = () => !!launch;
function close() {
  launch = undefined;
  drag = undefined;
  root().classList.add('hidden');
}

export function chooseParty(biome: BiomeId, wave: number, begin: Launch): void {
  picked.clear();
  launch = begin;
  root().classList.remove('hidden');
  part('destination').textContent = BIOMES[biome].title + '   ·   Wave ' + wave;
  render();
}

function change(id: string, add: boolean) {
  if (!session.peers.has(id) || unavailable(id) || (add && picked.size >= COOP.maxPlayers - 1)) return;
  if (add) picked.add(id);
  else picked.delete(id);
  sfx.click();
  render();
}
const roster = () => [...session.peers.keys()].map(id => [id, unavailable(id), occupied(id)]).join('|');
function render() {
  stamp = roster();
  for (const id of picked) if (!session.peers.has(id) || unavailable(id)) picked.delete(id);
  const going = part('departing'), staying = part('remaining');
  going.replaceChildren();
  staying.replaceChildren();
  const full = picked.size + 1 === COOP.maxPlayers;
  function add(id: string, me = false) {
    const peer = session.peers.get(id);
    const p = me ? G.player : peer?.player;
    const busy = !me && unavailable(id), chosen = me || picked.has(id);
    const row = document.createElement('button');
    row.className = 'trail-member' + (chosen ? ' chosen' : busy ? ' busy' : '');
    row.dataset.peer = id;
    row.disabled = me || busy || (!chosen && full);
    const name = me ? session.tag : peer?.tag;
    const where = occupied(id);
    const status = onMobSide(me ? '' : id) || (me && sideOf() === 'mob' && versusOn()) ? 'Plays the foes' : busy ? 'In battle' + (where ? ' · ' + BIOMES[where].title : '') : me ? 'You · Leader' : p?.cls.name ?? 'In village';
    row.innerHTML = faceHtml(p) + '<span class="trail-id"><span class="trail-name"></span><span class="trail-state"></span></span><span class="trail-sign"></span>';
    row.querySelector('.trail-name')!.textContent = Array.from(name || 'Hero').slice(0, innerWidth < 560 ? 10 : 18).join('');
    row.querySelector('.trail-state')!.textContent = status;
    row.querySelector('.trail-sign')!.textContent = me || busy ? '' : chosen ? '−' : full ? '' : '+';
    row.onclick = () => { if (performance.now() >= suppress) change(id, !chosen); };
    (chosen ? going : staying).append(row);
  }
  add(selfId(), true);
  for (const id of picked) add(id);
  for (const id of session.peers.keys()) if (!picked.has(id)) add(id);
  for (let i = picked.size + 1; i < COOP.maxPlayers; ++i) {
    const slot = document.createElement('div');
    slot.className = 'trail-member empty';
    slot.innerHTML = '<span class="trail-state">+   Open place</span>';
    going.append(slot);
  }
  part('party-count').textContent = 'Party   ' + (picked.size + 1) + ' / 4';
  part('village-count').textContent = 'Others   ' + staying.childElementCount;
  part('trail-go').textContent = picked.size ? 'Enter together' : 'Enter solo';
  part('trail-all').disabled = full || ![...session.peers.keys()].some(id => !picked.has(id) && !unavailable(id));
  part('trail-solo').disabled = !picked.size;
}

function init() {
  drawModal('expedition', sheet);
  part('trail-back').onclick = close;
  part('trail-solo').onclick = () => { picked.clear(); render(); };
  part('trail-all').onclick = () => {
    for (const id of session.peers.keys()) if (!unavailable(id) && picked.size < 3) picked.add(id);
    render();
  };
  part('trail-go').onclick = () => {
    const begin = launch;
    if (!begin || roster() !== stamp) return render();
    close();
    begin([selfId(), ...picked]);
  };
  addEventListener('pointerdown', e => {
    if (!launch) return;
    const row = elementUnder(e.clientX, e.clientY)?.closest<HTMLButtonElement>('.trail-member[data-peer]');
    if (row && !row.disabled) drag = { id: row.dataset.peer!, x: e.clientX, y: e.clientY, held: false };
  }, true);
  addEventListener('pointermove', e => {
    if (!drag || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
    drag.held = true;
    const target = elementUnder(e.clientX, e.clientY)?.closest('.trail-side');
    for (const side of root().querySelectorAll('.trail-side')) side.classList.toggle('target', side === target);
    for (const row of root().querySelectorAll<HTMLElement>('[data-peer]')) row.classList.toggle('dragging', row.dataset.peer === drag.id);
  }, true);
  function drop(e: PointerEvent) {
    const source = drag;
    drag = undefined;
    if (!source?.held) return;
    suppress = performance.now() + 150;
    const side = e.type === 'pointerup' && elementUnder(e.clientX, e.clientY)?.closest('.trail-side');
    for (const panel of root().querySelectorAll('.target')) panel.classList.remove('target');
    if (side) change(source.id, side.classList.contains('party-side'));
    else render();
  }
  addEventListener('pointerup', drop, true);
  addEventListener('pointercancel', drop, true);
}

dialog({ open: shown, close });
screen({ init, frame() {
  if (!launch) return;
  if (!isCoop() || G.mode !== 'menu' || onExpedition()) close();
  else if (stamp !== roster()) render();
} });
