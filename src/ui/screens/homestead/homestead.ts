// Every player may invite, independently of who hosts the game. The owner
// manages keys in Play together. At the door a guest chooses where to go.
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { COOP } from '../../../data/balance';
import { guests, invitations } from '../../../game/home';
import { enterRoom, roomHere } from '../../../game/rooms';
import { followHome, inviteHome } from '../../../net/homeVisits';
import { session } from '../../../net/session';
import { G } from '../../../state';
import { dialog } from '../../dialogs';
import { screen } from '../../screenKit';
import { drawModal } from '../../modalSheet';
import { faceHtml, steelTitle } from '../../coopArt';
import { HOME_SHEET } from './homesteadSheet';

const el = (id: string) => document.getElementById(id)!;
type Mode = 'door' | 'guests';
let mode: Mode | null = null;
let entries: string[] = [];
let last = '';
let waiting: typeof G.player | null = null;

export const homesteadOpen = (): boolean => !!mode;

export function closeHomestead(): void {
  if (!mode) return;
  mode = null;
  entries = [];
  if (waiting && G.mode === 'menu') waiting.idle = false;
  waiting = null;
  el('homestead').classList.add('hidden');
}

function pick(index: number): void {
  const id = entries[index];
  if (!mode || id === undefined) return;
  if (mode === 'door') {
    if (id && !invitations.has(id)) return;
    sfx.click();
    closeHomestead();
    enterRoom('records', id);
  } else if (session.peers.has(id)) {
    sfx.click();
    inviteHome(id, !guests.has(id));
    updateRow(el('home-rows').children[index] as HTMLButtonElement, id);
  }
}

function updateRow(row: HTMLButtonElement, id: string): void {
  const door = mode === 'door';
  const peer = session.peers.get(id);
  const name = door ? invitations.get(id)?.name : peer?.tag;
  const invited = !door && guests.has(id);
  row.classList.toggle('invited', invited);
  row.disabled = !!id && !name;
  row.querySelector('.home-name')!.textContent = !id ? 'My Homestead' : name || 'Invitation ended';
  const hero = id ? peer?.player : G.player;
  const detail = hero?.cls.name || 'Homestead';
  row.querySelector('.home-class')!.textContent = !id ? session.tag || detail : invited ? detail + ' · Invited' : detail;
  row.querySelector('.home-action')!.textContent = row.disabled ? '—' : door ? (id ? 'Visit' : 'Enter') : invited ? 'Revoke' : 'Invite';
}

function redraw(): void {
  const list = el('home-rows');
  list.replaceChildren();
  entries.forEach((id, i) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = id ? 'home-row' : 'home-row mine';
    const hero = id ? session.peers.get(id)?.player : G.player;
    row.innerHTML = `<span class="home-key kb-key">${i + 1}</span>${faceHtml(hero)}
      <span class="home-who"><span class="home-name"></span><span class="home-class"></span></span>
      <span class="home-action"></span>`;
    updateRow(row, id);
    row.onclick = () => pick(i);
    list.append(row);
  });
}

function destinations(): string[] {
  const order = (id: string) => session.peers.get(id)?.slot ?? 4;
  const ids = mode === 'door' ? [...invitations.keys()] : [...session.peers.keys()];
  const sorted = ids.sort((a, b) => order(a) - order(b)).slice(0, COOP.villagePlayers - 1);
  return mode === 'door' ? ['', ...sorted] : sorted;
}

export function showHomestead(which: Mode): void {
  mode = which;
  entries = destinations();
  if (!entries.length) { closeHomestead(); return; }
  const door = mode === 'door';
  if (door && !G.player.idle) {
    waiting = G.player;
    waiting.idle = true;
  }
  const title = door ? 'Choose a home' : 'Invite guests';
  el('home-title').setAttribute('aria-label', title);
  el('home-title').innerHTML = steelTitle(title);
  el('home-help').textContent = door
    ? 'Press a number or choose a name.'
    : 'Invitations expire if either of you leaves the party.';
  el('homestead').querySelector('button.home-close')!.textContent = door ? 'Cancel' : 'Done';
  last = entries.join('|');
  redraw();
  el('homestead').classList.remove('hidden');
}

dialog({
  open: homesteadOpen, close: closeHomestead,
  keys() {
    for (let i = 0; i < entries.length; i++) if (wasPressed(String(i + 1)) || wasPressed('numpad' + (i + 1))) {
      pick(i);
      break;
    }
  },
});

screen({
  init() {
    drawModal('homestead', HOME_SHEET);
    const box = el('homestead');
    box.addEventListener('pointerdown', e => e.stopPropagation());
    box.querySelector<HTMLButtonElement>('.home-close')!.onclick = () => { sfx.click(); closeHomestead(); };
  },
  frame() {
    followHome();
    if (!mode) return;
    if (G.mode !== 'menu' || (mode === 'door' && roomHere())) { closeHomestead(); return; }
    const next = destinations();
    if (last === next.join('|')) return;
    last = next.join('|');
    // Never move a different house under a key already on screen.
    if (mode === 'door') {
      for (const id of next) if (!entries.includes(id) && entries.length < COOP.villagePlayers) entries.push(id);
    } else {
      if (!next.length) { closeHomestead(); return; }
      entries = next;
    }
    redraw();
  },
});
