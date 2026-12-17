// Public information only. Seat choices describe the two jobs before anyone receives a key.
import { GOAL, DAWN } from '../../../data/wordwatch';
import { actor, roleAt, score, rivals, type View } from './rules';
import { capacity, host, resizeTable, claim, myPlace, ready, type Table } from './table';
import { watchSounds } from '../../../core/sounds/wordwatch';
import { scrollToTop } from '../../kit/drawn';
import { watchRoom } from '../../../world/wordwatchSeats';

export const jobs = (n: number) => n >= 4 ? ['Sun keeper', 'Sun reader', 'Moon keeper', 'Moon reader']
  : ['Sun keeper', 'Sun reader', 'Second reader'];
const root = (name: string) => document.querySelector<HTMLElement>('#wordwatch .ww-' + name)!;
function line(cls: string, text = ''): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'ww-' + cls;
  d.textContent = text;
  return d;
}
function badge(mark: string) {
  const icon = line('badge');
  icon.dataset.mark = mark;
  return icon;
}

export function seatChoices({ seats }: Table): void {
  const n = seats.length, teams = root('roles'), me = myPlace();
  teams.replaceChildren();
  teams.classList.toggle('together', n < 4);
  const limits = root('limits');
  limits.classList.toggle('hidden', !host());
  limits.replaceChildren(line('claim', 'Seat limit'), ...[4, 5, 6, 7, 8].map(max => {
    const b = document.createElement('button');
    b.className = 'ww-button ww-limit' + (capacity() === max ? ' active' : '');
    b.textContent = String(max);
    b.disabled = max < n;
    b.onclick = () => {
      if (!resizeTable(max)) root('ready').textContent = 'Choose a larger room at the campfire. Extra seats need the updated relay.';
    };
    return b;
  }));
  root('seats').querySelector('.ww-heading')!.textContent = n < 2 ? 'Gather your party' : 'Choose your role';
  if (n < 2) {
    teams.append(line('copy', n ? 'Invite your party to use this table. Two or three players work together. Four or more play in two teams.'
      : 'Waiting for your host to open the table.'));
  } else for (const side of n >= 4 ? ['sun', 'moon'] : ['sun']) {
    const team = line('team ' + side);
    const title = line('team-head');
    title.append(badge(side), line('team-name', side === 'sun' ? 'Sun' : 'Moon'));
    team.append(title);
    for (const i of n >= 4 ? (side === 'sun' ? [0, 1] : [2, 3]) : seats.map((_, i) => i)) {
      const gives = i === 0 || n >= 4 && i === 2;
      const taken = seats.filter(s => s.role === i), mine = taken.some(s => s.id === me?.id);
      const full = taken.length >= (n > 4 ? 2 : 1);
      const button = document.createElement('button');
      button.className = 'ww-role' + (mine ? ' mine' : full ? ' occupied' : '');
      button.disabled = full && !mine;
      const names = taken.map(s => s.id === me?.id ? 'You' : Array.from(s.name).slice(0, 10).join('')).join(' + ');
      const action = mine ? 'Release' : full ? 'Full' : names ? 'Join' : 'Choose';
      const job = gives ? 'Keeper' : n === 3 ? 'Reader ' + i : 'Reader';
      button.setAttribute('aria-label', jobs(n)[i] + ' · ' + names + ' · ' + action);
      button.setAttribute('aria-pressed', String(mine));
      const head = line('job-row'), icon = line('glyph');
      icon.dataset.icon = gives ? 'keeper' : 'reader';
      const titleRow = line('job-title');
      titleRow.append(icon, line('job', job));
      head.append(titleRow, line('choice', action));
      button.append(head, line('task', gives ? 'Read the key and give clues' : 'Follow clues and pick cards'),
        line('claim' + (names ? '' : ' empty'), names || 'Open seat'));
      button.onclick = () => { watchSounds.seat(); claim(i); };
      team.append(button);
    }
    teams.append(team);
  }
  root('ready').textContent = ready(seats) ? 'Everyone has a role. The host can deal.'
    : n < 2 ? 'Seats fill as players arrive' : n === 3 ? 'Readers take turns with each new clue.'
    : 'Choose an open role to switch. Tap yours to release it.';
}

export function standings(v: View): void {
  const race = rivals(v);
  root('rival').textContent = race ? 'MOON' : 'CLUES';
  for (const [i, panel] of [root('sun-team'), root('moon-team')].entries()) {
    const roster = panel.querySelector('.ww-pair')!;
    roster.replaceChildren();
    if (!race) roster.append(line('player', i ? 'Before dawn' : 'Seals found'));
    else for (const role of [i * 2, i * 2 + 1]) {
      roster.append(line('position', role % 2 ? 'READER' : 'KEEPER'));
      const names = line('names');
      roster.append(names);
      v.seats.forEach((s, seat) => {
        if (roleAt(v.seats, seat) !== role) return;
        const active = !v.result && seat === actor(v);
        names.append(line(active ? 'player current' : 'player', s.id === myPlace()?.id ? 'You' : Array.from(s.name).slice(0, 10).join('')));
      });
    }
    const count = i ? race ? score(v, 'moon') : DAWN - v.calls : score(v, 'sun');
    const total = i && !race ? DAWN : GOAL;
    panel.querySelector('.ww-total')!.textContent = count + ' / ' + total;
    panel.classList.toggle('lit', race && !v.result && v.turn === (i ? 'moon' : 'sun'));
  }
}

/** The history is newest first. Keep guesses in play order within their
 * clue, even where the twelve-entry history cuts off the oldest clue. */
export function playLog({ seats, game }: Table, short: (name: string) => string): void {
  const history = game?.history ?? [];
  const info = root('info');
  info.replaceChildren(line('ink', 'Recent turns'));
  if (!history.length) info.append(line('copy', 'The first clue will appear here.'));
  const picks: HTMLElement[] = [];
  function turn(side: string, clue: string) {
    const group = line('record'), head = line('record-head ' + side.toLowerCase());
    if (side) head.append(badge(side.toLowerCase()));
    head.append(line('record-title', clue), line('record-kind', side ? side + ' clue' : ''));
    group.append(head, ...picks.splice(0));
    info.append(group);
  }
  for (const entry of history) {
    const clue = /^(Sun|Moon) · (.+ × \d+)$/.exec(entry);
    const pick = /^([A-Z]+) · (Sun|Moon|Fog|Crow)$/.exec(entry);
    if (clue) turn(clue[1], clue[2]);
    else if (pick) {
      const row = line('record-pick ' + pick[2].toLowerCase());
      row.append(badge(pick[2].toLowerCase()), line('record-title', pick[1]), line('record-kind', pick[2]));
      picks.unshift(row);
    } else info.append(line('copy', entry));
  }
  if (picks.length) turn('', 'Earlier picks');
  info.append(line('ink', 'At the table'));
  const players = line('record');
  const names = seats.length === 1 && game ? [{ role: 'Keeper', name: 'Wisp' }, { role: 'Reader', name: 'You' }]
    : seats.map(s => ({ role: jobs(seats.length)[s.role] ?? 'Choosing', name: s.id === myPlace()?.id ? 'You' : short(s.name) }));
  for (const { role, name } of names) {
    const row = line('record-pick ' + (role.startsWith('Moon') ? 'moon' : 'sun'));
    const icon = line('glyph');
    icon.dataset.icon = role === 'Choosing' ? 'board' : /keeper/i.test(role) ? 'keeper' : 'reader';
    row.append(icon, line('record-title', name), line('record-kind', role));
    players.append(row);
  }
  if (names.length) info.append(players);
  scrollToTop(root('paper'));
}

const chapters = [
  ['How to play',
    ['Choose a role', 'Each side needs a Keeper and a Reader. Sun goes first. The host deals and can play either role. Playing alone? The Wisp gives you clues.'],
    ['Keeper · Give the clue', 'Only Keepers see all the seals. Find words with your team’s seal. Give your Reader one word and a number from 1 to 4 to say how many cards it connects. Never use a word on the board.'],
    ['Reader · Pick the cards', 'You see the words, but the seals stay hidden until you tap a card. After a hit, keep guessing up to the clue number or stop. A miss ends your turn immediately.'],
    ['Try this clue', 'The Sun Keeper sees Suns under APPLE and PEAR and gives ORCHARD × 2. The Sun Reader picks APPLE, then tries PEAR. Two hits earn two points.']],
  ['Seals',
    ['Sun', 'A Sun scores for Sun, whoever picks it. Finding the eighth wins immediately.'],
    ['Moon', 'Only in a team race. Picking a rival seal gives them a point and ends your turn.'],
    ['Fog', 'No points. You lose any guesses left. The other team goes next. In co-op, your Keeper gives a new clue if time remains.'],
    ['Crow', 'The first Crow ends the turn. The side that reveals the second loses the game, even if the other side found the first.']],
  ['Seats & views',
    ['Solo and co-op', 'Find eight Suns in six clues. Alone, you are the Reader. With two players, one gives clues and one guesses. With three, the two Readers take turns guessing.'],
    ['Four to eight players', 'Sun and Moon race to find their eight seals. Pick Keeper or Reader on your team. Two players can share a role and alternate on their team’s turns. Leaving ends the deal.'],
    ['Board, Tilt and Room', 'Pick words in Board. In Tilt or Room, drag to orbit and scroll to zoom. Return to Board to make a pick.'],
    ['At the table', 'Log lists the players and recent turns. Order a free brew from Bertram. Press X or tap Emotes to wave, cheer, clap, think, nod or shake your head. Room shows the gesture and returns you to your view.']],
] as const;

export function instructions(index = 0): void {
  const tabs = root('tabs'), info = root('info');
  tabs.replaceChildren(...chapters.map(([name], n) => {
    const b = document.createElement('button');
    b.className = 'ww-button' + (n === index ? ' active' : '');
    b.textContent = name;
    b.setAttribute('aria-pressed', String(n === index));
    b.onclick = () => { watchSounds.turn(); instructions(n); };
    return b;
  }));
  info.replaceChildren(...chapters[index].slice(1).map((entry, infoIndex) => {
    const [title, copy] = entry;
    const row = line('lesson' + (title === 'Try this clue' ? ' example' : ''));
    const body = line('lesson-text');
    const home = title === 'At the table' && watchRoom() === 'home';
    body.append(line('ink', title), line('copy', home
      ? 'The homeowner sets the seat limit. Log shows the turns. Use Emotes to react. Press Esc to open the pause menu during play.'
      : copy));
    if (index === 1) row.append(badge(title.toLowerCase()));
    else {
      const icon = line('glyph');
      icon.dataset.icon = home ? 'look' : (index === 0 ? ['board', 'keeper', 'reader', 'rules'] : ['reader', 'keeper', 'angle', 'drinks'])[infoIndex];
      row.append(icon);
    }
    row.append(body);
    return row;
  }));
  scrollToTop(root('paper'));
}
