// A display spot in the player's house used (`#curio-spot`; its objects data/decor.ts `displaySpotObjects`; from
// Victor's review of #1076: "also where is (E) inspect" and "and dialog to place something new there"): E (the touch
// Use button, a click or a tap on it) at a curio on display opens its card, its picture large, its name in its
// rarity's colour and its story, and at an empty spot says it's empty. Under it the curios the slot owns, a card each
// (its picture, name, and where it stands now: Here, a spot's place, In storage, or how many of its copies are out);
// one chosen, the main button says what it will do (Place here on an empty spot; Swap where the one chosen stands on
// another spot, the one here going there; Replace where it comes from storage, the one here going to storage) and the
// line under the cards says it in words before anything moves, so a curio is never put away unasked (the menu's
// replace warning, from the same review). Put away sends the one here to storage. Every change is kept at once
// (loot/decor.ts `keepArrangement`) and the room shows it (world/homeDecor.ts), and the spot's object is named by
// what stands on it ("(E) Inspect the Glazed Urn" at a curio, "(E) Place a curio" at an empty spot); spots one over
// another (the open shelf's boards) are one object, which opens the highest with a curio on it, else the highest.
// The arrows beside the spot's name step through every spot in the room, round it as seen from above (`ROUND`): ▶
// clockwise, so the camera, in front of the spot facing it, moves the way the arrow points; spots one over another
// from the top down (from Victor's review of #1076: "left/right should cycle through ALL places in the living room",
// "and left/right should logically go clockwise or counter clockwise around the room"; before, they stepped through
// the piece of furniture's spots alone, and ◀ went right on the mantel), by A and D too, said on the arrows as keys, and
// each curio owned is numbered on its card, its number's key placing it here at once as its card and Place here would
// (`placeByKey`; Victor's review of #1076: "for placing curios A and D should scroll left/right respectively", "and
// should be indicated as key hints", "curios should be labeled with numbers and allow placement with number hotkey").
// The hero stands still meanwhile (`idle`): unseen, he walked off with A, D and the arrows, which are his walk too. The box keeps
// its size whatever it shows: the card's lines and the cards' area are kept their height, so nothing moves as curios
// are chosen or moved (from Victor's review rules: aligned, no layout shift). Leave, Esc or walking off puts it away.
// It's a panel down the screen's right side (a sheet at an upright phone's foot) with the room seen beside it, and the
// camera flies to the spot as it opens, as the arrows step and back to the hero's view as it closes (a cut with reduced
// motion), the hero out of the shot meanwhile; a curio chosen stands on the spot in the room at once, the rest as they
// would be, and only Place here keeps it (from Victor's review: "show dialog on side, and have camera animate/fly to
// that location", "item should be visible in real room"; the shot: ./spotShot.ts). The curio on the spot is turned
// to any angle by dragging it in the room, held R too (./spotTurn.ts; from Victor's review of #1321: "Awkward
// controls. Can we make it a smooth turn using a mouse hold and drag?"), as far as it fits its spot's share, kept with
// the arrangement as it's let go; a curio put on the spot in its place starts its own way (from play, Kenneth's: "If
// new item is swapped for old one, rotation resets to default"). Nothing turns while a curio chosen is shown there.
import { closedFrom, villageObject } from '../../../game/village';
import { idHas, setIdClass } from '../../domCache';
import { villageUse } from '../../../game/villageUses';
import {
  curioColour, curioNamed, DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, SPOT_IDS, SPOT_ROOM, spotOfObject,
  spotStack, type DecorId, type SpotId,
} from '../../../data/decor';
import {
  angleApart, arrangementOf, carriedTurns, facingOf, keepArrangement, placed, shownCopies, slotCopies, turnedTo, turnOn,
  turnsOf,
  type Arrangement, type Turns,
} from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { picture, pictureOf } from '../../curioPicture';
import { decorShownRevision, showHomeDecor } from '../../../world/homeDecor';
import { spotAvailable } from '../../../furniture/world/furniture';
import { stageCamera, type Shot } from '../../../core/renderer';
import { Vec3 } from '../../../engine/api/index.ts';
import { spotShot, type Covered } from './spotShot';
import { markSpots, pickSpots } from './spotMarks';
import { turnSpots, updateSpotTurn, type Turnable } from './spotTurn';
import { dialog } from '../../dialogs';
import { openPanels } from '../../menus';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';
import { PLACE } from '../curios/curios';
import { shownBox } from '../../kit/press';
import { SPOT_EASE, curioSpotBox, drawCurioSpot } from './curioSpotSheet';
import type { VillageObject } from '../../../data/village';

declare module '../../../data/village' {
  interface VillageUses { curioSpot: true }
}

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** how near round the room two spots stand to be one column, stepped from the top down (rad: a bookcase's top shelf
 *  and the cupboard under it, 9 cm apart along the wall, stepped down the cupboard and back up to the shelf) */
const COLUMN = 0.026;
/** Every spot in the order the arrows step them: clockwise round the room's middle as seen from above (its x to the
 *  right and z toward the foot of the top view's screen: the angle `atan2(z, x)` grows clockwise there), spots in a
 *  column (`COLUMN`) from the top down. */
const ROUND: readonly SpotId[] = (() => {
  const turn = (s: SpotId): number => Math.atan2(DISPLAY_SPOTS[s].at[2], DISPLAY_SPOTS[s].at[0]);
  const columns: SpotId[][] = [];
  for (const s of [...SPOT_IDS].sort((a, b) => turn(a) - turn(b))) {
    const last = columns[columns.length - 1];
    if (last && turn(s) - turn(last[0]) < COLUMN) last.push(s);
    else columns.push([s]);
  }
  return columns.flatMap((column) => column.sort((a, b) => DISPLAY_SPOTS[b].at[1] - DISPLAY_SPOTS[a].at[1]));
})();

/** the spot shown, its object (to say it's closed), and the curio chosen to go there */
let spot: SpotId | null = null;
let from: VillageObject | null = null;
let chosen: DecorId | null = null;
/** whether the hero showed as the dialog opened, and stood still (both put back as it closes) */
let heroShown = true;
let heroIdle = false;
/** the keys that place the curios owned, in their cards' order: 1 to 9, then 0 for the tenth */
const NUMBER_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;

const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Whether the camera, the card and the hero go at once, not eased (reduced motion, or a harness's canary). */
const snapped = (): boolean => reduced() || SPOT_EASE.snaps;

/** Where the dialog covers the screen: an upright screen's sheet at the foot, else the panel down the right side (as
 *  the engine draws it, or as its sheet lays it out before its first frame). */
function covered(): Covered {
  const drawn = shownBox($('#curio-spot .cs-box'));
  const box = drawn.width ? drawn : curioSpotBox();
  const sheet = matchMedia('(orientation: portrait)').matches;
  return sheet
    ? { side: 0, foot: Math.min(0.8, (innerHeight - box.top) / innerHeight) }
    : { side: Math.min(0.8, (innerWidth - box.left) / innerWidth), foot: 0 };
}

/** How long the camera flies to `shot` from where it is (s: `SPOT_EASE.flight`): by its way, and by how far it turns. */
function flightTime(shot: Shot): number {
  const time = SPOT_EASE.flight;
  const camera = G.camera;
  const byWay = Math.min(time.most, time.least + time.perMetre * camera.position.distanceTo(shot.pos));
  const turn = camera.getWorldDirection(new Vec3()).angleTo(shot.look.clone().sub(shot.pos).normalize());
  return Math.max(byWay, Math.min(time.turnMost, (turn * 180) / Math.PI / time.turnPerSecond));
}

/** The camera on the spot shown, `id` standing on it (`cut`: at once): flown there by its way, bowed back into the
 *  room, and glided back to the hero by a crane's move as the card closes. */
function frame(id: DecorId | null, cut = false): void {
  if (!spot) return;
  const shot = spotShot(spot, id, G.camera.aspect, covered());
  const straight = !!framed && sameRow(framed, spot);
  const flown = SPOT_EASE.plain
    ? { ease: 0.5, leave: 0.55 }
    : { ease: flightTime(shot), arc: SPOT_EASE.arc, leave: SPOT_EASE.leave, straight };
  stageCamera({ ...shot, ...flown }, cut || snapped());
  framed = spot;
}
/** the spot the camera was last framed on while the card shows (none as it opens) */
let framed: SpotId | null = null;

/** Whether spots `a` and `b` stand in one row of one piece of furniture (their ids' piece, `mantel-`, `shelf-`..., and
 *  facing one way): the camera steps between them straight, as a dolly along it, its swing out into the room and in
 *  again kept for a step to another piece (from the owner: "when moving between slots in a line, dont need to go back
 *  and forth with camera", "only move back and forth when moving between locations"). */
function sameRow(a: SpotId, b: SpotId): boolean {
  const piece = (id: SpotId): string => id.replace(/-\d+$/, '');
  return piece(a) === piece(b) && DISPLAY_SPOTS[a].turn === DISPLAY_SPOTS[b].turn;
}

/** Whether the dialog is up. */
export const curioSpotOpen = (): boolean => {
  // (kept by its writes here, `setIdClass`: asked each frame by the dialogs and the village, #1568)
  return !idHas('curio-spot', 'hidden') && !idHas('curio-spot', 'leaving');
};

/** The card faded out as it closes (`.leaving`: drawn fading, taking no pointer), then hidden; opened again
 *  meanwhile, it stays. At once under reduced motion. */
function cardAway(): void {
  if (snapped()) {
    setIdClass('curio-spot', 'hidden', true);
    return;
  }
  setIdClass('curio-spot', 'leaving', true);
  setTimeout(() => {
    if (!idHas('curio-spot', 'leaving')) return;
    setIdClass('curio-spot', 'leaving', false);
    setIdClass('curio-spot', 'hidden', true);
  }, SPOT_EASE.cardOut * 1000);
}

/** The spot the dialog shows, or null (tools/lab `decor`). */
export const curioSpotShown = (): SpotId | null => (curioSpotOpen() ? spot : null);

/** The slot's arrangement as it stands, made once a frame and again as the hero's own arrangement or curios change:
 *  the spots' names read it some 20 times a frame, and made each time from every hero's save it was a fifth of the
 *  card's frames (`lab decor --frames --profile`; the owner's review of #1321). */
let arrangedNow: { key: string; profile: object; shown: ReturnType<typeof arrangementOf> } | null = null;
function arrangementNow(): ReturnType<typeof arrangementOf> {
  const p = G.profile;
  const key = `${decorShownRevision()} ${p.decorShown?.at ?? 0} ${p.decor?.length ?? 0} ${!!p.questHollis?.done}`;
  if (arrangedNow && arrangedNow.profile === p && arrangedNow.key === key) return arrangedNow.shown;
  arrangedNow = { key, profile: p, shown: arrangementOf(p) };
  return arrangedNow.shown;
}

/** What stands on `at` in the slot's arrangement, or null. */
const standingOn = (at: SpotId): DecorId | null => arrangementNow().get(at) ?? null;

/** The spot an object at `at` shows: the highest of its stack with a curio on it, else the highest. */
const shownOf = (at: SpotId): SpotId => spotStack(at).find((other) => standingOn(other)) ?? spotStack(at)[0];

/** `after` kept as the slot's arrangement and shown in the room (`turns`: how its curios are turned; none given,
 *  each spot keeps its turn while its curio stays). */
function keep(after: Arrangement, turns?: Turns): void {
  keepArrangement(G.profile, after, turns);
  arrangedNow = null;
  showHomeDecor(after, true, turnsOf(G.profile));
}

/** Which way a turn (degrees) leaves a curio facing, as seen from in front of its spot: a drag to the right swings its
 *  front to the right. */
function facesSaid(angle: number): string {
  const off = Math.round(angleApart(angle, 0));
  if (off === 0) return 'faces the room';
  if (Math.abs(off) === 180) return 'faces away';
  const side = off > 0 ? 'right' : 'left';
  return Math.abs(off) === 90 ? `faces ${side}` : `faces ${Math.abs(off)}\u00b0 to the ${side}`;
}

/** Where a spot is, lower case, as said in a line ("the mantel, far left"). */
const spotSaid = (at: SpotId): string => `the ${DISPLAY_SPOTS[at].name.toLowerCase()}`;

/** The spot a curio stands on, other than this one (its first copy out elsewhere), or null. */
function elsewhere(id: DecorId, shown: Arrangement, here: SpotId): SpotId | null {
  return [...shown].find(([at, there]) => there === id && at !== here)?.[0] ?? null;
}

/** The card at the top: the curio on the spot (its picture, its name in its rarity's colour, its rarity and story),
 *  or the spot shown empty. */
function showCard(here: SpotId, id: DecorId | null): void {
  const box = $('#curio-spot');
  $('.cs-spot-name', box).textContent = DISPLAY_SPOTS[here].name;
  // (the arrows kept in their places, out of sight, where the room has this spot alone)
  for (const arrow of box.querySelectorAll<HTMLButtonElement>('.cs-step')) {
    arrow.classList.toggle('off', ROUND.length < 2);
    arrow.disabled = ROUND.length < 2;
  }
  const pic = $('.cs-pic', box);
  pic.classList.toggle('bare', !id);
  box.style.setProperty('--c', id ? curioColour(id, (r) => rarityOf(r).color) : 'var(--ink-dim)');
  box.classList.toggle('special', !!id && !!DECOR[id].special);
  if (id) picture(pic, id);
  else {
    pic.replaceChildren();
    pic.classList.remove('making');
  }
  $('.cs-name', box).textContent = id ? DECOR[id].name : 'Nothing here yet';
  $('.cs-rarity', box).textContent = !id ? 'An empty spot'
    : DECOR[id].special ? 'Hollis\u2019s gift, on display' : `${rarityOf(DECOR[id].cost[1]).name} curio, on display`;
  $('.cs-line', box).textContent = id ? DECOR[id].line : 'Choose one of your curios below to set it out here.';
}

/** The curios the slot owns, in their cards' order. */
const ownedNow = (): DecorId[] => {
  const copies = slotCopies(G.profile);
  return DECOR_IDS.filter((id) => copies.has(id));
};

/** A curio's card in the list: its picture in its rarity's edge, its name, where it stands now, and the key that
 *  places it (`key`, none past the tenth). */
function card(id: DecorId, here: SpotId, shown: Arrangement, copies: number, key: string | undefined): HTMLElement {
  const b = document.createElement('button');
  const on = shown.get(here) === id;
  b.className = 'cs-item' + (id === chosen ? ' picked' : '') + (on ? ' here' : '') + (DECOR[id].special ? ' special' : '');
  b.setAttribute('role', 'listitem');
  b.dataset.curio = id;
  b.style.setProperty('--rc', curioColour(id, (r) => rarityOf(r).color));
  b.innerHTML = '<span class="cs-ipic"></span><span class="cs-iname"></span><span class="cs-where"></span>';
  if (key) {
    const cap = document.createElement('kbd');
    cap.className = 'cs-key cs-num';
    cap.textContent = key;
    b.append(cap);
    b.title = `Place here (${key})`;
  }
  picture($('.cs-ipic', b), id);
  $('.cs-iname', b).textContent = DECOR[id].name;
  const out = shownCopies(shown, id);
  const at = elsewhere(id, shown, here);
  const where = on ? 'Here' : copies > 1 ? `${out} of ${copies} out` : at ? PLACE[DISPLAY_SPOTS[at].on] : 'In storage';
  $('.cs-where', b).textContent = where;
  b.setAttribute('aria-label', `${DECOR[id].name}: ${where}`);
  // (the one standing here stays where it is: choosing it would move nothing)
  b.disabled = on && copies <= 1;
  b.addEventListener('click', () => {
    sfx.click();
    chosen = chosen === id ? null : id;
    render(false);
  });
  return b;
}

/** What the main button will do with the curio chosen on `here`: its word, the line saying it first, and the line
 *  saying it's done. */
function plan(here: SpotId, id: DecorId, shown: Arrangement): { word: string; line: string; done: string } {
  const there = shown.get(here) ?? null;
  const Name = curioNamed(id, true);
  const at = (slotCopies(G.profile).get(id) ?? 1) > shownCopies(shown, id) ? null : elsewhere(id, shown, here);
  if (!there && at) {
    return { word: 'Place here', line: `${Name} moves here from ${spotSaid(at)}.`, done: `${Name} moved here.` };
  }
  if (!there) {
    return { word: 'Place here', line: `${Name} comes out of storage to stand here.`, done: `${Name} is set out here.` };
  }
  const other = curioNamed(there);
  if (at) {
    return { word: 'Swap', line: `${Name} comes here from ${spotSaid(at)}, and ${other} goes there.`,
      done: `${Name} and ${other} swapped places.` };
  }
  return { word: 'Replace', line: `${Name} comes out of storage, and ${other} goes to storage.`,
    done: `${Name} stands here; ${other} is in storage.` };
}

/** The arrangement after curio `id` is put on `here`: a copy from storage while the slot has one there, else the one
 *  out moved, and what stood here sent where it came from (a swap) or to storage; null past the cap. */
function arranged(here: SpotId, id: DecorId, shown: Arrangement): Arrangement | null {
  const there = shown.get(here) ?? null;
  const copies = slotCopies(G.profile).get(id) ?? 1;
  const at = copies > shownCopies(shown, id) ? null : elsewhere(id, shown, here);
  const after = placed(shown, id, here, copies, at);
  if (after && there && at) after.set(at, there);
  return after;
}

/** The dialog drawn as the slot's curios stand (`clear`: what was said last cleared). */
function render(clear = true): void {
  if (!spot) return;
  const here = spot;
  const shown = arrangementOf(G.profile);
  const copies = slotCopies(G.profile);
  if (chosen && (!copies.has(chosen) || (shown.get(here) === chosen && (copies.get(chosen) ?? 1) <= 1))) chosen = null;
  const there = shown.get(here) ?? null;
  showCard(here, there);
  $('#curio-spot .cs-count').textContent = `On display ${shown.size} of ${DISPLAY_MOST}`;
  const owned = ownedNow();
  const list = $('#curio-spot .cs-pieces');
  list.replaceChildren(...owned.map((id, k) => card(id, here, shown, copies.get(id) ?? 1, NUMBER_KEYS[k])));
  if (!owned.length) {
    const none = document.createElement('p');
    none.className = 'cs-none';
    none.textContent = 'You own no curios yet: Odo sells them in his shop.';
    list.append(none);
  }
  const place = $<HTMLButtonElement>('#curio-spot .cs-place');
  const said = $('#curio-spot .cs-said');
  if (chosen) {
    const next = plan(here, chosen, shown);
    place.textContent = next.word;
    said.textContent = next.line;
  } else {
    place.textContent = there ? 'Swap' : 'Place here';
    const another = there ? 'Drag the curio to turn it, or choose another to stand here.'
      : 'Choose a curio to stand here.';
    if (clear) said.textContent = owned.length ? another : there ? 'Drag the curio to turn it.' : '';
  }
  place.disabled = !chosen;
  $<HTMLButtonElement>('#curio-spot .cs-store').disabled = !there;
  $('#curio-spot .cs-store').classList.toggle('bare', !there);
  // (the curio chosen shown standing here in the room, the rest as they'd be once placed; nothing kept till Place here)
  const preview = chosen ? arranged(here, chosen, shown) : null;
  const turns = turnsOf(G.profile);
  showHomeDecor(preview ?? shown, !preview, preview ? carriedTurns(turns, shown, preview) : turns);
  frame(preview ? chosen : there);
}

/** The dialog shown for `at` (used from `o`), or put away. */
function showSpot(at: SpotId | null, o: VillageObject | null = null): void {
  const was = spot;
  spot = at;
  from = o;
  chosen = null;
  if (at) {
    setIdClass('curio-spot', 'hidden', false);
    setIdClass('curio-spot', 'leaving', false);
  }
  else if (was) cardAway();
  // (the touch row's Use, Bag and Map out of sight meanwhile, as the backdrop covered them: Use named the curio on the
  // spot while another stood there in the preview)
  document.body.classList.toggle('spot-shown', !!at);
  if (!at) {
    if (!was) return;
    markSpots(null);
    // (back to the hero's view, the room as kept, the hero shown and let walk as he was)
    stageCamera(null, snapped());
    framed = null;
    showHomeDecor(arrangementOf(G.profile), true, turnsOf(G.profile));
    // (shown as he is, where he stood, as the camera glides back to him: brought in by his dissolve, as a blink brings
    // him, he read as teleported back in; from Victor's review of #1321, "Lets not teleport them. Just show them
    // normally")
    G.player.show(heroShown);
    G.player.idle = heroIdle;
    return;
  }
  if (!was) {
    heroShown = G.player.obj.visible;
    heroIdle = G.player.idle;
    G.player.show(false);
    G.player.idle = true;
    // (stopped dead where he stands: a hidden hero isn't posed, and the last of his walk to the spot slid him on some
    // 46 cm unseen, so shown again he leapt there in a frame; Victor's review of #1321, "character teleports back in")
    G.player.vel.set(0, 0, 0);
    G.player.walkTo = null;
  }
  render();
  // (the pictures of the curios owned made behind the lobby as it opens)
  for (const id of DECOR_IDS) if (slotCopies(G.profile).has(id)) pictureOf(id);
}

/** The next spot round the room clockwise (`by` 1, ▶) or counter-clockwise (-1, ◀); the curio chosen kept. */
function step(by: 1 | -1): void {
  const available = ROUND.filter(spotAvailable);
  if (!spot || available.length < 2) return;
  sfx.click();
  spot = available[(available.indexOf(spot) + by + available.length) % available.length];
  render();
}

/** The spot `at` shown, as the arrows would step there (a spot in the room clicked while the dialog shows). */
export function showSpotAt(at: SpotId): void {
  if (!spot || at === spot) return;
  sfx.click();
  spot = at;
  render();
}

/** The chosen curio put on the spot (refused past the cap, said in words). */
function placeChosen(): void {
  if (!spot || !chosen) return;
  const here = spot, id = chosen;
  const shown = arrangementOf(G.profile);
  const done = plan(here, id, shown).done;
  const after = arranged(here, id, shown);
  if (!after) {
    $('#curio-spot .cs-said').textContent = `${DISPLAY_MOST} curios are on display, the most at once: put one away first.`;
    return;
  }
  sfx.click();
  keep(after);
  chosen = null;
  render(false);
  $('#curio-spot .cs-said').textContent = done;
}

/** The curio numbered `key` on its card placed here at once, as choosing it and Place here would (none where it
 *  stands here already, its only copy). */
function placeByKey(key: string): void {
  const id = ownedNow()[NUMBER_KEYS.indexOf(key as (typeof NUMBER_KEYS)[number])];
  if (!spot || !id) return;
  const copies = slotCopies(G.profile).get(id) ?? 1;
  if (standingOn(spot) === id && copies <= 1) return;
  chosen = id;
  placeChosen();
}

/** The curios that may be turned: every one standing in the room as kept, while the card shows and no curio chosen
 *  is shown in a spot's place (Victor's review of #1321: "Cannot rotate curios anymore", the piece he pointed at
 *  standing on a spot beside the one the card had opened on). */
function turnables(): Turnable[] {
  if (!spot || chosen || !curioSpotOpen()) return [];
  const turns = turnsOf(G.profile);
  return [...arrangementNow()].map(([at, id]) => ({ spot: at, id, angle: turnOn(turns, at, id) }));
}

/** Curio `id` on `here` kept turned `angle` (degrees), as a drag or R let it go, and said (`stopped`: it was turned on
 *  past what fits its spot). */
function keepTurn(here: SpotId, id: DecorId, angle: number, stopped: boolean): void {
  if (standingOn(here) !== id) return;
  sfx.click();
  keep(arrangementOf(G.profile), turnedTo(turnsOf(G.profile), here, id, angle));
  render(false);
  const own = Math.abs(angleApart(angle, facingOf(id))) < 0.05 ? ', its own way' : '';
  const edge = stopped ? ' Turned further, it would reach past its spot.' : '';
  $('#curio-spot .cs-said').textContent = `${curioNamed(id, true)} ${facesSaid(angle)}${own}.${edge}`;
}

/** The curio on the spot put away in storage. */
function storeHere(): void {
  if (!spot) return;
  const there = standingOn(spot);
  if (!there) return;
  sfx.click();
  keep(placed(arrangementOf(G.profile), there, null, 1, spot)!);
  chosen = null;
  render(false);
  $('#curio-spot .cs-said').textContent = `${curioNamed(there, true)} is in storage.`;
}

/** Each spot's object named by what stands on the spot it shows as the arrangement is: a curio's name and Inspect
 *  the curio, or the spot's own name and Place a curio (read as the name shows, so a slot's switch or a change in the
 *  menu names it at once). */
function nameSpots(): void {
  for (const at of SPOT_IDS) {
    const o = villageObject(`curioSpot-${at}`);
    if (!o) continue;
    Object.defineProperty(o, 'name', {
      get: () => {
        const shown = shownOf(at);
        const id = standingOn(shown);
        return id ? DECOR[id].name : DISPLAY_SPOTS[shown].name;
      },
      configurable: true,
    });
    Object.defineProperty(o, 'verb', {
      get: () => {
        const id = standingOn(shownOf(at));
        return id ? `Inspect ${curioNamed(id)}` : 'Place a curio';
      },
      configurable: true,
    });
  }
}
nameSpots();

// (Esc puts it away; A and D or the arrow keys step round the room's spots; a curio's number places it)
dialog({
  open: curioSpotOpen,
  close: () => showSpot(null),
  keys: () => {
    markSpots(spot);
    if (wasPressed('a') || wasPressed('arrowleft')) step(-1);
    else if (wasPressed('d') || wasPressed('arrowright')) step(1);
    updateSpotTurn();
    const key = NUMBER_KEYS.find((k) => wasPressed(k));
    if (key) placeByKey(key);
  },
});
// (a display spot used, in the player's house: game/villageUses.ts)
villageUse('curioSpot', {
  use(o) {
    const at = spotOfObject(o.id);
    if (!at) return;
    showVillageCard(null);
    openPanels(null);
    showSpot(shownOf(at), o);
  },
  leave() { showSpot(null); },
  shows: (o) => curioSpotOpen() && from === o,
  tallNow(o) {
    const at = spotOfObject(o.id);
    return at && !standingOn(shownOf(at)) ? o.tall - SPOT_ROOM : o.tall;
  },
});

screen({
  init() {
    drawCurioSpot();
    $('#curio-spot .cs-place').onclick = placeChosen;
    $('#curio-spot .cs-store').onclick = storeHere;
    $('#curio-spot .cs-x').onclick = () => $<HTMLButtonElement>('#curio-spot .cs-close').click();
    $('#curio-spot .cs-prev').onclick = () => step(-1);
    $('#curio-spot .cs-next').onclick = () => step(1);
    // (the drag's press first: on the piece it's the turn's, never a pick of the spot beside it)
    turnSpots({ turnables, shown: () => spot, keep: keepTurn, pick: showSpotAt });
    pickSpots(curioSpotOpen, showSpotAt);
    // (the spot framed again in what the panel leaves as the window changes its size or turns)
    addEventListener('resize', () => { if (spot) render(false); });
    $('#curio-spot .cs-close').onclick = () => {
      sfx.click();
      const o = from;
      showSpot(null);
      closedFrom(o ?? undefined);
    };
  },
});
