// Shared by the hearth table and the Homestead's table.
import { fillStools, selectWatch, tableSeat, watchRoom, watchTable } from '../../../world/wordwatchSeats';
import { inOwnHouseRoom } from '../../../game/home';
import { input, wasPressed } from '../../../core/input';
import { EMOTE } from '../../../data/emotes';
import { emotePlaying, stopEmote } from '../../../game/emotes';
import { handsFree, tableEmotes } from '../../tableEmotes';
import { aleBoost } from '../../../game/aleBoost';
import { seatSpot, seatTaken } from '../../../world/seats';
import { goUse, villageObject } from '../../../game/village';
import { BREW_IDS, BREWS, TABLES, type BrewId } from '../../../data/tavern';
import { drinkChoice } from '../../../game/drinkChoice';
import { G } from '../../../state';
import { stageCamera } from '../../../core/renderer';
import { villageUse } from '../../../game/villageUses';
import { isGuest, isHost } from '../../../net/role';
import { DAWN, GOAL, SEALS, SIDE } from '../../../data/wordwatch';
import { dialog, dialogOpen } from '../../dialogs';
import { aboveKeyboard } from '../../aboveKeyboard';
import { drawModal } from '../../modalSheet';
import { screen } from '../../screenKit';
import { scrollToTop } from '../../kit/drawn';
import { WORDWATCH } from './sheet';
import { wideBar } from './layout';
import { actor, keeper, roleAt, legalClue, MAX_CLUE, rivals, score, winningSide, type View } from './rules';
import { capacity, host, locked, myPlace, ready, connected, leave, move, mySeat, seated, sit, start, type Table } from './table';
import { watchSounds } from '../../../core/sounds/wordwatch';
import { instructions, jobs, playLog, seatChoices, standings } from './panels';
import { cameraOrbit, reactionOrbit, clearTable, type Perspective, looking, setLook, turnView, dealing, animateCards, focusTable, hoverCard, showCards } from './board';

const el = <T extends HTMLElement = HTMLElement>(name: string) => document.querySelector<T>('#wordwatch .ww-' + name)!;
const toggle = (name: string, on: boolean) => el(name).classList.toggle('hidden', !on);
const label = (name: string, value: string) => { el(name).textContent = value; };
const word = () => el<HTMLInputElement>('word');
const short = (name: string) => Array.from(name).slice(0, 12).join('');
let shown: Table = { seats: [] }, count = 1, panel = '';
const myTurn = (v: View) => !v.result && actor(v) === mySeat();

let order: BrewId | undefined, orderedAt = 0, collectedAt = 0;
function sitOnStool(): void {
  const sitting = G.player.sitting;
  const index = myPlace()?.chair ?? sitting.seat?.wordwatch;
  if (index === undefined || (sitting.guided && sitting.seat === tableSeat(index))) return;
  const t = atHome() ? watchTable() : TABLES.partyTable;
  const chair = tableSeat(index);
  const spot = chair && seatSpot(chair, t.x, t.z, G.player.radius);
  if (spot) {
    G.player.walkTo = null;
    G.player.sitting.takeSeat(G.player, spot);
  }
}

function drinks(): void {
  if (order) return;
  el('orders').replaceChildren(...BREW_IDS.map(brew => {
    const b = document.createElement('button');
    const active = aleBoost.waiting && aleBoost.brew === brew;
    b.className = 'ww-order ' + brew;
    const { def, gives, waves } = BREWS[brew];
    b.disabled = active;
    b.setAttribute('aria-label', def.name + ' · ' + gives + (active ? ' · Active' : ' · Order'));
    b.innerHTML = '<div class="ww-mug" data-brew="' + brew + '"></div>'
      + '<div class="ww-brew"><div class="ww-ink">' + def.name + '</div>'
      + '<div class="ww-copy">' + gives + ' · ' + waves + ' waves</div></div>'
      + '<div class="ww-buy">' + (active ? 'Active' : 'Order') + '</div>';
    b.onclick = () => {
      if (order || !G.arena.rooms.tavern?.serveAle?.(G.player, brew)) {
        label('panel-title', 'Bertram is away');
        return;
      }
      order = brew;
      orderedAt = performance.now();
      collectedAt = 0;
      label('drinks-label', 'Pouring…');
      details('');
    };
    return b;
  }));
}
function service(): void {
  if (!order) return;
  const now = performance.now();
  if (drinkChoice.shown) {
    drinkChoice.choose('drink');
    label('drinks-label', 'Drinking');
  } else if (collectedAt && !G.player.casting && aleBoost.waiting && aleBoost.brew === order) {
    clearOrder();
    const v = shown.game;
    if (v?.left && myTurn(v)) label('hint', 'Pick a word  ·  ' + v.left + ' left');
    if (panel === 'Drinks') details(panel);
  } else if (now - orderedAt > 90000) clearOrder();
  else if (!G.player.chessPose && now - collectedAt > 1500 && G.arena.rooms.tavern?.tavern?.().collectOrder(order)) {
    collectedAt = now;
    label('drinks-label', 'Served');
  }
}
function clearOrder(): void { order = undefined; label('drinks-label', 'Drinks'); }
function exitSeat(): void {
  if (locked() && (isHost() || isGuest())) details('End this deal?');
  else close();
}

const views = { board: 'board', angle: 'angle', look: 'room' } as const;
let camera: Perspective = 'board';
let returnTo: { view: Perspective; orbit: ReturnType<typeof cameraOrbit> } | undefined;

function syncView(): void {
  const playing = !!shown.game, free = looking();
  const compact = innerHeight < 530;
  for (const [selector, hide] of [
    ['.ww-tools .ww-glyph', !wideBar()],
    ['.ww-job-row .ww-glyph', innerWidth < 470],
    ['.ww-task', compact],
  ] as const) {
    for (const item of document.querySelectorAll('#wordwatch ' + selector)) item.classList.toggle('hidden', hide);
  }
  toggle('brand', wideBar());
  // The count belongs with the seat limit. Only a deal needs a second toolbar row.
  const status = el('score'), bar = el('top');
  bar.classList.toggle('setup', !playing);
  const anchor = wideBar() ? el('nameplate') : bar;
  if (playing && status.parentElement !== anchor) anchor.append(status);
  if (!playing && status.parentElement !== el('setup')) el('setup').prepend(status);
  toggle('react-label', wideBar() || innerWidth >= 740 && !compact);
  const teams = playing && !free && wideBar();
  el('bottom').classList.toggle('teams', teams);
  toggle('sun-team', teams);
  toggle('moon-team', teams);
  toggle('seal', innerWidth >= 520 && !(el('console').classList.contains('giving') && (teams || innerWidth < 740))
    && !(teams && innerWidth < 1280 && shown.game && myTurn(shown.game)));
  toggle('deck', !playing && !compact && innerWidth >= 620);
  toggle('grid', playing && !free);
  toggle('seats', !playing && !free && !locked());
  toggle('tally', playing && !teams);
  toggle('danger', playing);
  toggle('resume', free);
  const waiting = el('go').classList.contains('hidden');
  toggle('play', !free && !waiting);
  el('console').classList.toggle('waiting', !free && waiting);
  el('console').classList.toggle('viewing', free);
}
function chooseView(view: Perspective, orbit?: ReturnType<typeof cameraOrbit>): void {
  returnTo = undefined;
  camera = view;
  hoverCard(-1);
  setLook(view, orbit);
  for (const [name, mode] of Object.entries(views)) {
    el(name).classList.toggle('active', mode === view);
    el(name).setAttribute('aria-pressed', String(mode === view));
  }
  syncView();
}
function cameraControls(): void {
  for (const [name, mode] of Object.entries(views)) el(name).onclick = () => chooseView(mode);
  el('resume').onclick = () => chooseView('board');
  let drag: { x: number; y: number } | undefined;
  addEventListener('pointerdown', e => {
    if (G.menuOpen || !seated() || panel || !looking() || e.clientY < innerHeight * 0.16 || e.clientY > innerHeight * 0.84) return;
    drag = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointermove', e => {
    if (G.menuOpen || !drag || !seated() || panel || !looking()) return;
    returnTo = undefined;
    turnView(e.clientX - drag.x, e.clientY - drag.y);
    drag = { x: e.clientX, y: e.clientY };
  }, true);
  for (const event of ['pointerup', 'pointercancel', 'blur']) addEventListener(event, () => { drag = undefined; }, true);
  addEventListener('wheel', e => {
    if (G.menuOpen || !seated() || panel || !looking()) return;
    e.preventDefault();
    e.stopPropagation();
    returnTo = undefined;
    turnView(0, 0, e.deltaY);
  }, { capture: true, passive: false });
}

function previewReaction(): void {
  details('');
  if (returnTo) return;
  const previous = { view: camera, orbit: cameraOrbit() };
  chooseView('room', reactionOrbit());
  returnTo = previous;
}

function toggleReactions(): void {
  if (panel === 'Emotes') details('');
  else if (!panel && handsFree()) details('Emotes');
}

function updateReactions(): void {
  const button = el<HTMLButtonElement>('react');
  const busy = !handsFree();
  if (button.disabled !== busy) {
    button.disabled = busy;
    button.classList.toggle('off', busy);
    button.title = busy ? 'Wait until your hands are free' : 'Emotes (X)';
  }
  if (busy && panel === 'Emotes') details('');
  const focus = document.activeElement;
  if (wasPressed(EMOTE.key) && !G.menuOpen && !(focus instanceof HTMLInputElement || focus instanceof HTMLTextAreaElement
      || (focus instanceof HTMLElement && focus.isContentEditable))) toggleReactions();
  if (returnTo && !emotePlaying()) chooseView(returnTo.view, returnTo.orbit);
}

function showResult(v: View): void {
  const race = rivals(v), suns = score(v, 'sun'), moons = score(v, 'moon');
  const last = v.cards[v.last], crow = last?.seal === 'crow';
  const winner = winningSide(v);
  const box = el('finale');
  box.classList.toggle('sun', winner === 'sun');
  box.classList.toggle('moon', winner === 'moon');
  el('medal').dataset.mark = winner ?? (crow ? 'crow' : 'fog');
  label('outcome', winner ? SEALS[winner] + ' wins' : 'Watch lost');
  const champions = v.seats.filter((_, i) => !race || (roleAt(v.seats, i) < 2) === (winner === 'sun'));
  toggle('winners', !!winner);
  label('winners', v.seats.length === 1 ? 'You & the Wisp' :
    champions.map(s => s.id === myPlace()?.id ? 'You' : short(s.name)).join('  ·  '));
  label('final-score', 'Sun  ' + suns + ' / ' + GOAL + '     ·     ' +
    (race ? 'Moon  ' + moons + ' / ' + GOAL : 'Clues used  ' + v.calls + ' / ' + DAWN));
  const reader = v.seats[actor(v)];
  const who = reader.id === myPlace()?.id ? 'You' : short(reader.name);
  label('reason', crow ? who + ' revealed the Crow on ' + last.word.toUpperCase() + '.'
    : winner ? who + ' uncovered the final ' + SEALS[winner] + ' seal on ' + last.word.toUpperCase() + '.'
    : 'Dawn broke before all eight Suns were found.');
  toggle('rematch', host());
  label('rematch', v.seats.length === 1 ? 'Play again' : 'Choose roles');
}

function details(name: string): void {
  if (name === 'Drinks' && watchRoom() === 'home') return;
  if (name && panel !== name) watchSounds.turn();
  panel = name;
  el('info').removeAttribute('aria-label');
  el('react').setAttribute('aria-expanded', String(name === 'Emotes'));
  toggle('cover', !!panel);
  if (!panel) return;
  toggle('sheet', name !== 'Result');
  toggle('finale', name === 'Result');
  if (name === 'Result' && shown.game) return showResult(shown.game);
  label('panel-title', name === 'Drinks' ? 'Ember & Oak' : name);
  toggle('end', name === 'End this deal?');
  toggle('orders', name === 'Drinks' && !order);
  toggle('tabs', name === 'Rules');
  toggle('gestures', name === 'Emotes');
  if (name === 'Rules') return instructions();
  if (name === 'Emotes') {
    label('info', '');
    const hint = document.createElement('div');
    hint.className = 'ww-copy';
    hint.textContent = 'Choose a gesture to show the table.';
    el('info').append(hint);
    tableEmotes(el('gestures'), previewReaction,
      () => { hint.textContent = 'Wait for your hero to finish first.'; });
    return;
  }
  if (name === 'Drinks') drinks();
  const v = shown.game;
  const players = shown.seats.length === 1 && v ? [{ role: 'Keeper', name: 'Wisp' }, { role: 'Reader', name: 'You' }]
    : shown.seats.map(s => ({ role: jobs(shown.seats.length)[s.role] ?? 'Choosing', name: s.id === myPlace()?.id ? 'You' : short(s.name) }));
  const names = players.map(p => p.role + ' · ' + p.name);
  const lines = name === 'End this deal?' ? ['Leaving ends this round for everyone. You can stay and finish the watch.']
    : name === 'Drinks' ? [order ? BREWS[order].def.name + ' · ' + el('drinks').textContent + ' · Watch in Room view.'
      : 'On the house  ·  Bertram serves you at your seat. Choose one bonus for your next run. A new drink replaces the last.']
    : ['At the table', ...names, 'Recent plays', ...(v?.history.length ? v.history : ['No cards played yet.'])];
  if (name === 'Log') {
    el('info').setAttribute('aria-label', lines.join('. '));
    return playLog(players, v?.history ?? []);
  }
  el('info').replaceChildren(...lines.map(line => {
    const row = document.createElement('div');
    row.className = 'ww-copy';
    row.textContent = line;
    return row;
  }));
  scrollToTop(el('paper'));
}

let flashUntil = 0, resultPending = false;
function dismissNotice(): void {
  flashUntil = 0;
  toggle('flash', false);
}
function announceTurn(game: View | undefined, before: View | undefined): void {
  if (!game || game.result) return dismissNotice();
  const same = game.round === before?.round && game.calls === before.calls && game.clue === before.clue;
  const last = game.cards[game.last];
  const close = same && last?.seal === game.turn && score(game, game.turn) === GOAL - 1;
  if (same && !close) return;
  const mine = myTurn(game);
  if (mine && !same) watchSounds.yourTurn();
  const flash = el('flash');
  flash.classList.toggle('sun', game.turn === 'sun');
  flash.classList.toggle('moon', game.turn === 'moon');
  el('symbol').dataset.mark = game.turn;
  const side = SEALS[game.turn];
  const cause = last?.seal === 'fog' ? 'Fog' : last?.seal === game.turn && !same ? side + ' point' : '';
  const action = game.clue ? 'Pick a card' : 'Give a clue';
  const status = mine ? 'Your turn · ' + (game.clue ? action : side + ' Keeper')
    : game.clue ? side + ' clue' : short(game.seats[actor(game)].name) + ' gives the clue';
  label('giver', close ? side + ' · ' + (GOAL - 1) + ' / ' + GOAL : (cause ? cause + ' · ' : '') + status);
  label('clue', close ? 'One seal left' : game.clue.toUpperCase() || (mine ? action : side + ' turn'));
  toggle('amount', !!game.clue && !close);
  if (game.clue) label('amount', '× ' + game.count);
  flashUntil = performance.now() + (game.round !== before?.round ? 4200 : 2300);
  toggle('flash', true);
}

function update(t: Table): void {
  const v = t.game, before = shown.game;
  shown = t;
  if (!v?.result && panel === 'Result') details('');
  if (!v?.result || !before?.result) resultPending = !!v?.result;
  announceTurn(v, before);
  fillStools(t.seats);
  showCards(v);
  if (!v || !before) focusTable();
  sitOnStool();
  if (v) standings(v);
  if (!v) {
    for (const card of el('grid').querySelectorAll('button')) card.removeAttribute('aria-label');
    seatChoices(t);
  }
  const clue = !!v && myTurn(v) && !v.clue;
  document.getElementById('wordwatch')!.classList.remove('typing');
  toggle('pause', locked());
  toggle('word', clue);
  toggle('number', clue);
  toggle('hint', !clue);
  word().value = '';
  count = 1;
  label('number', '× 1');
  const deal = host() && (!(isHost() || isGuest()) || ready(t.seats)) && !locked();
  toggle('go', !v || v.result ? deal : myTurn(v));
  label('go-label', !v ? 'Deal' : v.result ? isHost() || isGuest() ? 'Roles' : 'Again' : clue ? 'Give clue' : 'End turn');
  const prompt = el('console'), side = v?.result ? winningSide(v) : v?.turn;
  prompt.classList.toggle('giving', clue);
  prompt.classList.toggle('sun', side === 'sun');
  prompt.classList.toggle('moon', side === 'moon');
  el('seal').dataset.mark = side ?? (v?.result ? score(v, 'crow') ? 'crow' : 'fog' : 'star');
  syncView();
  if (!v) {
    label('tally', '');
    label('danger', '');
    el('turn').classList.remove('sun', 'moon');
    label('place', !t.seats.length && G.player.sitting.sat ? 'Seated · Waiting for host' : t.seats.length + ' / ' + capacity() + ' seated');
    label('turn', !t.seats.length ? 'Waiting for the host at this table' :
      locked() ? 'Shuffling the deck…' : t.seats.length >= 4 ? 'Sun vs Moon' : 'Co-operative watch');
    label('hint', deal ? 'Ready to deal' : !host() ? 'Waiting for the host' : 'Waiting for players');
  } else {
    el('turn').classList.toggle('moon', side === 'moon');
    el('turn').classList.toggle('sun', side === 'sun');
    const who = myTurn(v) ? 'You' : short(v.seats[actor(v)].name);
    const sun = 'Sun ' + score(v, 'sun') + '/' + GOAL;
    const other = rivals(v) ? 'Moon ' + score(v, 'moon') + '/' + GOAL : 'Clue ' + v.calls + '/' + DAWN;
    const role = t.seats.length > 1 ? jobs(t.seats.length)[roleAt(v.seats, mySeat())] : 'Reader';
    label('place', role);
    label('tally', sun + '   ·   ' + other);
    label('danger', score(v, 'crow') ? 'Crow revealed' : '1 Crow');
    el('danger').classList.toggle('warning', score(v, 'crow') > 0);
    label('turn', v.result || (v.clue ? SEALS[v.turn] + '    ·    ' + v.clue.toUpperCase() + '  ×  ' + v.count :
      SEALS[v.turn] + '    ·    ' + (clue ? 'Give a clue' : who + ' is thinking')));
    label('hint', v.result ? 'Watch ended' : v.clue ? (myTurn(v) ? 'Your turn · Pick a card' : who + ' is guessing') :
      keeper(v, mySeat()) ? 'Keep your key secret' : 'Wait for the clue');
    document.querySelectorAll<HTMLButtonElement>('#wordwatch .ww-card').forEach((button, i) => {
      const c = v.cards[i];
      button.setAttribute('aria-label', c.word + (c.seal ? ', ' + SEALS[c.seal] : '') + (c.shown ? ', revealed' : ''));
      button.disabled = !myTurn(v) || !v.clue || c.shown;
    });
  }
  if (panel === 'Log') details(panel);
}

function submit(): void {
  const v = shown.game;
  if (!v || v.result) return start();
  if (!myTurn(v)) return;
  if (v.clue) return move({ kind: 'pass' });
  const value = word().value.trim();
  if (!legalClue(v, value)) {
    label('turn', 'Use one new word · A–Z only');
    return;
  }
  word().blur();
  move({ kind: 'clue', word: value, count });
}

const atHome = () => !!G.arena.room && inOwnHouseRoom(G.arena.room);
function open(): void {
  if (seated() || !selectWatch(atHome())) return;
  toggle('drinks', watchRoom() === 'tavern');
  document.getElementById('wordwatch')!.classList.remove('hidden');
  const p = G.player;
  const chair = p.sitting.seat?.wordwatch ?? [0, 1, 2, 3].find(i => {
    const seat = tableSeat(i);
    const spot = seat && seatSpot(seat, p.pos.x, p.pos.z, p.radius);
    return spot && !seatTaken(spot, p);
  });
  sit(update, chair);
}

function close(): void {
  if (!seated()) return;
  returnTo = undefined;
  stopEmote();
  leave();
  fillStools([]);
  if (G.player.sitting.guided) G.player.sitting.stand();
  clearOrder();
  if (looking()) chooseView('board');
  clearTable(false);
  details('');
  showCards();
  shown = { seats: [] };
  resultPending = false;
  dismissNotice();
  word().blur();
  document.getElementById('wordwatch')!.classList.add('hidden');
  for (const card of el('grid').querySelectorAll('button')) card.removeAttribute('aria-label');
  el('info').replaceChildren();
  stageCamera(null);
}

function init(): void {
  for (let row = 0; row < SIDE; row++) {
    const line = document.createElement('div');
    line.className = 'ww-line';
    for (let col = 0; col < SIDE; col++) {
      const index = row * SIDE + col;
      const b = document.createElement('button');
      b.className = 'ww-card';
      b.addEventListener('click', () => {
        if (G.player.casting?.skill.def.ale) {
          label('hint', 'Finish your drink, then pick');
          return;
        }
        if (!b.disabled && !panel && !dealing() && !looking()) {
          watchSounds.pick();
          move({ kind: 'pick', index });
        }
      });
      b.addEventListener('pointerenter', e => {
        if (!b.disabled && !panel && e.pointerType !== 'touch') hoverCard(index);
      });
      b.addEventListener('pointerleave', () => hoverCard(-1));
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) hoverCard(index); });
      b.addEventListener('blur', () => hoverCard(-1));
      line.append(b);
    }
    el('grid').append(line);
  }
  el('react').onclick = toggleReactions;
  el('rules').onclick = () => details('Rules');
  el('book').onclick = () => details('Log');
  el('review').onclick = () => details('');
  el('rematch').onclick = () => { details(''); start(); };
  el('flash').onclick = dismissNotice;
  el('back').onclick = () => details('');
  el('go').onclick = submit;
  el('number').onclick = () => { count = count % MAX_CLUE + 1; label('number', '× ' + count); };
  word().onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    if (e.key === 'Escape' && !e.repeat && !e.isComposing) input.pressed.add('escape');
    e.stopPropagation();
  };
  el('pause').onclick = () => input.pressed.add('escape');
  el('leave').onclick = exitSeat;
  el('end').onclick = close;
  el('drinks').onclick = () => details('Drinks');
  cameraControls();
  aboveKeyboard(document.getElementById('wordwatch')!, word());
  window.addEventListener('resize', () => { if (seated()) { focusTable(); syncView(); } });
  drawModal('wordwatch', WORDWATCH);
}

villageUse('wordwatch', { use: open, shows: seated, leave: close });
dialog({ open: seated, table: { id: 'wordwatch', playing: () => !panel && locked() },
  close: () => panel ? details('') : exitSeat() });
screen({ init, frame() {
  if (!seated()) {
    const sitting = G.player?.sitting;
    if (G.mode === 'menu' && !G.menuOpen && sitting?.sat && sitting.seat?.wordwatch !== undefined
      && !dialogOpen() && (atHome() || G.arena.room === 'tavern')) {
      const table = villageObject(atHome() ? 'homeWordwatch' : 'wordwatch');
      if (table && !table.away?.()) goUse(table);
    }
    return;
  }
  const here = watchRoom() === 'home' ? atHome() : G.arena.room === 'tavern';
  if (G.mode !== 'menu' || !here || !connected()) close();
  else {
    sitOnStool();
    if (watchRoom() === 'tavern') service();
    updateReactions();
    if (flashUntil && performance.now() >= flashUntil) dismissNotice();
    clearTable(true);
    animateCards();
    if (resultPending && !dealing() && !G.menuOpen && !panel) {
      resultPending = false;
      details('Result');
    }
  }
} });
