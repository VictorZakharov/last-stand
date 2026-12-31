// `lab ui`'s in-room Play together states (`coopRoom` and `coopRoomTouch`): the party list as a guest sees it
// alongside the host (Host badge + Trade button) and a second partner with a long name tag. Verifies that every
// card stays one height, Host + Trade never overlap Gear level / Best wave, Trade never pokes out of its card
// (especially on landscape touch phones where touch buttons are 36 css px tall), and stats align across cards.
import { boxOf, type Lab } from './lab';
import { plantInCoop } from './coopPlant';
import { rendersStill } from './uiCoopStill';
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes/index';
import { session } from '../../../src/net/session';
import { openCoop, renderCoop } from '../../../src/ui/coop';
import type { Player } from '../../../src/entities/player';
import type { Found } from './uiKit';

/** `element`'s box where the engine draws it, none where there's no element. */
const drawnBox = (element: Element | null): DOMRect | undefined => (element ? boxOf(element) : undefined);

const TAP_AT = { x: 0.5, y: 0.4 };
const TOUCH_FRAMES = 2;
/** minimum tappable height for the Trade button on touch (actual css px) */
const MIN_TOUCH_PX = 32;

/** Fault used to verify the room layout checks. */
export const COOP_ROOM_CANARY = {
  name: 'overlaps',
  what: 'Host/Trade column narrowed to 48 px overlapping stats',
};

let saved: {
  status: typeof session.status;
  hostId: string;
  code: string;
  tag: string;
  slot: number;
  max: number;
} | null = null;

function mockPartner(
  slot: number,
  tag: string,
  clsId: string,
  colour: string,
  best: number
): { id: string; peer: unknown } {
  const cls = CLASSES[clsId] ?? G.player.cls;
  const player = {
    local: false,
    slot,
    tag,
    cls,
    colour,
    portrait: null,
    // Changing a Homestead invitation refreshes each partner's visibility.
    show() {},
  } as unknown as Player;
  const id = `lab-peer-${slot}`;
  return {
    id,
    peer: {
      id,
      slot,
      tag,
      colour,
      player,
      look: { cls: cls.id, eq: G.profile.equipped, av: null, best },
      inRun: false,
      room: 0,
      readying: false,
      readyShare: 0,
      placed: true,
    },
  };
}

/** A room bigger than the village's steady eight: how many are in it, and how many it holds. */
export interface BigRoom {
  /** the players in it, this game's own among them */
  players: number;
  /** how many it holds */
  max: number;
}

/** The ranger partners past the first three, each named by its slot. */
function addGuests(from: number, to: number): void {
  for (let slot = from; slot < to; slot++) {
    const guest = mockPartner(slot, `Guest${slot}`, 'ranger', 'green', 14);
    (session.peers as Map<string, unknown>).set(guest.id, guest.peer);
  }
}

/** Set up the Play together dialog for a player in a room. */
export async function openCoopRoom(lab: Lab, touch = false, fullVillage = false, big?: BigRoom): Promise<void> {
  if (touch && !document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(TOUCH_FRAMES);
  }
  saved = {
    status: session.status,
    hostId: session.hostId,
    code: session.code,
    tag: session.tag,
    slot: G.player.slot,
    max: session.max,
  };
  session.status = 'joined';
  session.code = 'ZCGMS';
  session.tag = 'Test';
  session.max = big?.max ?? (fullVillage ? 8 : 4);
  G.player.slot = 1;
  session.peers.clear();
  const host = mockPartner(0, 'Neolisk', 'mage', 'purple', 12);
  session.hostId = host.id;
  const third = mockPartner(2, 'LongPartnerTag16', 'warrior', 'gold', 24);
  (session.peers as Map<string, unknown>).set(host.id, host.peer);
  (session.peers as Map<string, unknown>).set(third.id, third.peer);
  if (fullVillage) for (const [i, name] of ['Rowan', 'Yew', 'Birch', 'Pine', 'Fir'].entries()) {
    const guest = mockPartner(i + 3, name, 'ranger', 'green', 14);
    (session.peers as Map<string, unknown>).set(guest.id, guest.peer);
  }
  if (big) addGuests(3, big.players);
  openCoop(true);
  renderCoop();
  await lab.step(1);
}

/** Leave the room fixture and dismiss its controls. */
export function closeCoopRoom(): void {
  session.peers.clear();
  if (saved) {
    session.status = saved.status;
    session.hostId = saved.hostId;
    session.code = saved.code;
    session.tag = saved.tag;
    session.max = saved.max;
    G.player.slot = saved.slot;
    saved = null;
  }
  openCoop(false);
  renderCoop(); // Restore the lobby's room bar as well as the dialog.
}

function overlaps(a: DOMRect, b: DOMRect, slop = 0.5): boolean {
  return a.left < b.right - slop && a.right > b.left + slop && a.top < b.bottom - slop && a.bottom > b.top + slop;
}

function measureRoom(state: string, touch: boolean): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  const modal = document.querySelector<HTMLElement>('#coop .modal-box');
  if (!modal || document.getElementById('coop')!.classList.contains('hidden')) {
    return { lines, problems: [`${state}: the dialog isn't shown`] };
  }
  const box = boxOf(modal);
  lines.push(`  room dialog: ${box.width.toFixed(0)}x${box.height.toFixed(0)} px`);
  if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
    problems.push(`${state}: the dialog reaches past the window`);
  }
  const cards = [...modal.querySelectorAll<HTMLElement>('.coop-list > .coop-card')];
  if (cards.length < 3) problems.push(`${state}: expected at least 3 party cards, got ${cards.length}`);
  const heights = cards.map((card) => boxOf(card).height);
  if (heights.length && Math.max(...heights) - Math.min(...heights) > 1.5) {
    problems.push(`${state}: party cards differ in height (${heights.map((h) => h.toFixed(1)).join(', ')} px)`);
  }
  /** each card's stats by the column of cards it stands in, the cards' lefts rounded to the px */
  const statColumns = new Map<number, DOMRect[]>();
  cards.forEach((card, index) => {
    const cr = boxOf(card);
    const label = `card ${index + 1}`;
    const face = drawnBox(card.querySelector<HTMLElement>('.coop-card-face'));
    const who = drawnBox(card.querySelector<HTMLElement>('.coop-card-who'));
    const stats = drawnBox(card.querySelector<HTMLElement>('.coop-card-stats'));
    const mark = card.querySelector<HTMLElement>('.coop-card-mark');
    const host = drawnBox(card.querySelector<HTMLElement>('.coop-card-host'));
    const trade = drawnBox(card.querySelector<HTMLElement>('.coop-trade'));
    const guests = drawnBox(card.querySelector<HTMLElement>('.coop-guests'));
    if (
      card.classList.contains('own') &&
      (!guests || guests.width <= 0 || guests.height < (touch ? MIN_TOUCH_PX : 1))
    ) {
      problems.push(`${state}: Guests is missing or too small`);
    }
    if (stats && stats.width > 0) {
      const column = Math.round(cr.left);
      statColumns.set(column, [...(statColumns.get(column) ?? []), stats]);
    }
    const cols: [string, DOMRect][] = [];
    if (face) cols.push(['face', face]);
    if (who) cols.push(['who', who]);
    if (stats && stats.width > 0) cols.push(['stats', stats]);
    if (mark) {
      for (const child of [...mark.children] as HTMLElement[]) {
        const rect = boxOf(child);
        if (rect.width > 0) cols.push([child.className.split(' ')[0] || 'mark', rect]);
      }
    }
    for (let i = 0; i < cols.length; i++) {
      const [nameA, rectA] = cols[i];
      if (
        rectA.top < cr.top - 1 ||
        rectA.bottom > cr.bottom + 1 ||
        rectA.left < cr.left - 1 ||
        rectA.right > cr.right + 1
      ) {
        problems.push(`${state}: ${label} ${nameA} overflows its card`);
      }
      for (let j = i + 1; j < cols.length; j++) {
        const [nameB, rectB] = cols[j];
        if (overlaps(rectA, rectB)) {
          problems.push(`${state}: ${label} ${nameA} overlaps ${nameB}`);
        }
      }
    }
    if (host && trade && overlaps(host, trade)) {
      problems.push(`${state}: ${label} Host badge overlaps Trade button`);
    }
    if (touch && trade && trade.height < MIN_TOUCH_PX - 0.5) {
      problems.push(`${state}: ${label} Trade button too short on touch (${trade.height.toFixed(1)} px)`);
    }
  });
  for (const statBoxes of statColumns.values()) {
    if (statBoxes.length < 2) continue;
    const lefts = statBoxes.map((r) => r.left);
    if (Math.max(...lefts) - Math.min(...lefts) > 1.5) {
      problems.push(`${state}: stats columns misaligned across cards (${lefts.map((l) => l.toFixed(1)).join(', ')})`);
    }
  }
  lines.push(
    `  party cards: ${cards.length} cards (${heights[0]?.toFixed(1) ?? 0} px tall), ${problems.length} layout problems`
  );
  return { lines, problems };
}

/** the frames the engine takes to lay out a fault planted in the dialog, and to put it back */
const PLANT_FRAMES = 3;

/** Check the room controls at the selected screen size. */
export async function coopRoomShown(state: 'coopRoom' | 'coopRoomTouch' | 'coopRoomMany', canary: boolean,
  lab: Lab): Promise<Found> {
  const touch = state === 'coopRoomTouch';
  const measured = measureRoom(state, touch);
  const still = await rendersStill(state, canary, lab);
  const found = { lines: [...measured.lines, ...still.lines], problems: [...measured.problems, ...still.problems] };
  if (!canary) return found;
  const hostCard = document.querySelector<HTMLElement>('#coop .coop-card:has(.coop-card-host)');
  if (!hostCard) return { lines: found.lines, problems: [...found.problems, `${state}: canary: no host card`] };
  // (drawn by the engine, its column narrowed by a rule laid over the dialog's: the page's style reaches nothing there)
  const unplant = plantInCoop([{ at: '.coop-card:has(.coop-card-host) .coop-card-mark', box: { width: 48 } }]);
  const prev = hostCard.style.gridTemplateColumns;
  if (!unplant) hostCard.style.gridTemplateColumns = '36px minmax(0, 1fr) auto 48px';
  await lab.step(PLANT_FRAMES);
  const planted = measureRoom(state, touch);
  if (unplant) unplant();
  else hostCard.style.gridTemplateColumns = prev;
  await lab.step(PLANT_FRAMES);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
