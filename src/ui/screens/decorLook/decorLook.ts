// Inspect the actual piece on Odo's stand. Only Talk to Odo sends the hero to the counter.
import { sfx } from '../../../core/audio';
import { isDown, wasPressed } from '../../../core/input';
import { stageCamera } from '../../../core/renderer';
import { DECOR, SHOP_SPOTS, type DecorId } from '../../../data/decor';
import type { VillageObject } from '../../../data/village';
import { boundsOf, Vec3, type Node } from '../../../engine/api/index.ts';
import { askAbout, curiosLeft } from '../../../game/decorShop';
import { lookingAt } from '../../../audio/odo';
import { closedFrom, goUse, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { G } from '../../../state';
import { clamp, smooth } from '../../../util';
import { shopDecor } from '../../../world/shopDecor';
import { CameraAxis } from '../../cameraAxis';
import { dialog } from '../../dialogs';
import { reducedMotion } from '../../kit/motion';
import { openPanels } from '../../menus';
import { screen } from '../../screenKit';
import { showVillageCard } from '../../villageCard';
import { priceTag } from '../decor/decor';
import { bindInspection } from './decorLookInput';
import { cardSpace, drawDecorLook } from './decorLookSheet';

const $ = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
const RETURN_TIME = 0.5;
// Follow the perimeter: across the two front displays, then back along the wall behind Odo.
const ROUND = [0, 1, 3, 2];

interface Selection {
  spot: number; id: DecorId; piece: Node;
  centre: Vec3; size: Vec3; original: number;
  logZoom: CameraAxis; zooming: boolean; arrival?: { pos: Vec3; fov: number };
}
interface Inspection extends Selection {
  from: VillageObject; unbind: () => void;
  visible: boolean; idle: boolean;
}
let looking: Inspection | null = null;
const returning = new Map<Node, { original: number; size: Vec3; offset: number; elapsed: number }>();

/** Look across upright pieces, a little further down into shallow trays. At the opening zoom leave
 *  room below the foot for the stand's paper tag. Zooming in brings the turn axis back to centre. */
function frame(view: Inspection, cut = false, browsing = false): void {
  const { piece, centre, size } = view;
  const zoom = Math.exp(view.logZoom.value);
  const breadth = Math.max(size.x, size.z);
  const span = Math.max(breadth, size.y);
  const distance = 0.78 + span;
  const { side, foot } = cardSpace();
  const aspect = innerWidth / innerHeight;
  const shallow = clamp(1 - size.y / breadth, 0, 1);
  const back = new Vec3(.24, .2 + .45 * shallow, 1).transformDirection(piece.parent!.matrixWorld);
  const pos = centre.clone().addScaledVector(back, distance);
  const right = new Vec3(back.z, 0, -back.x).normalize();
  const up = new Vec3().crossVectors(back, right);
  // Project the nearer tag back to the piece's depth. Keep it out of the model's measured bounds.
  const tag = shopDecor()!.tagAt(view.spot).getWorldPosition(new Vec3()).sub(centre);
  const below = (.03 - tag.dot(up)) * distance / (distance - tag.dot(back));
  const above = span * .68;
  const drop = Math.max(0, (below - above) / 2) * clamp((1.6 - zoom) / .6, 0, 1);
  const half = Math.max(span / (1.05 * aspect * (1 - side)), (above + drop) / (.86 * (1 - foot))) / zoom;
  const look = centre.clone().addScaledVector(right, half * aspect * side).addScaledVector(up, -half * foot - drop);
  const fov = 360 / Math.PI * Math.atan(half / distance);
  view.arrival = cut || reducedMotion() ? undefined : { pos, fov };
  // Lift over the counter on the way between stands. The opening view still starts beside the hero.
  const arc = browsing ? { out: 0.35, outMost: 1.25, up: 0.25, upMost: 1.05 } : undefined;
  const ease = browsing ? Math.min(1.35, 0.7 + 0.1 * G.camera.position.distanceTo(pos)) : 0.8;
  stageCamera({ pos, look, fov, ease, arc, leave: 0.65 }, !view.arrival);
}

function zoomBy(factor: number): void {
  if (!looking) return;
  const lens = looking.logZoom;
  lens.goal = clamp(lens.goal + Math.log(factor), Math.log(0.65), Math.log(1.6));
  looking.zooming = true;
}

/** Accumulate input during the opening flight. Then ease the scale and the off-centre aim together. */
function stepZoom(view: Inspection): void {
  if (!view.zooming) return;
  const { arrival } = view;
  if (arrival && !reducedMotion() && (G.camera.position.distanceToSquared(arrival.pos) > 1e-10
    || Math.abs(G.camera.fov - arrival.fov) > 0.001)) return;
  view.zooming = view.logZoom.step(reducedMotion() ? 1 : G.dt, 22);
  frame(view, true);
}

function orient(piece: Node, angle: number): void {
  piece.rotation.y = angle;
  piece.updateMatrixWorld(true);
}

function turnBy(radians: number): void {
  if (!looking) return;
  const { piece } = looking;
  orient(piece, piece.rotation.y + radians);
}

/** The stand keeps turning after the card closes. A sale or restock can remove its piece mid-turn. */
function stepReturns(): void {
  for (const [piece, turn] of returning) {
    turn.elapsed += G.dt;
    const t = reducedMotion() ? 1 : Math.min(1, turn.elapsed / RETURN_TIME);
    if (piece.parent) orient(piece, turn.original + turn.offset * (1 - smooth(t)));
    if (t === 1 || !piece.parent) returning.delete(piece);
  }
}

function turnHome({ piece, original, size }: Selection): void {
  const angle = piece.rotation.y - original;
  if (angle && piece.parent) {
    if (reducedMotion()) orient(piece, original);
    else returning.set(piece, { original, size, offset: Math.atan2(Math.sin(angle), Math.cos(angle)), elapsed: 0 });
  }
}

function close(): void {
  if (!looking) return;
  const { from, visible, idle } = looking;
  looking.unbind();
  turnHome(looking);
  looking = null;
  lookingAt(null);
  $('#decor-look').classList.add('hidden');
  document.body.classList.remove('spot-shown');
  stageCamera(null, reducedMotion());
  G.player.show(visible);
  G.player.idle = idle;
  closedFrom(from);
}

function selection(spot: number): Selection | null {
  const shop = shopDecor();
  if (!shop || !(spot >= 0 && spot < SHOP_SPOTS)) return null;
  const id = shop.shownAt(spot);
  if (!id) return null;
  const piece = shop.holderAt(spot).children.find(child => child.userData.curio === id);
  if (!piece) return null;
  // Keep the lens on the turn axis and reuse the original bounds if we catch a piece turning home.
  const bounds = boundsOf(piece);
  const centre = piece.getWorldPosition(new Vec3());
  centre.y = (bounds.min.y + bounds.max.y) / 2;
  const pending = returning.get(piece);
  returning.delete(piece);
  return { spot, id, piece, centre, size: pending?.size ?? bounds.getSize(new Vec3()),
    original: pending?.original ?? piece.rotation.y, logZoom: new CameraAxis(), zooming: false };
}

function show(view: Inspection, browsing: boolean): void {
  lookingAt('browse');
  $('#dl-name').textContent = DECOR[view.id].name;
  $('#dl-story').textContent = DECOR[view.id].line;
  priceTag($('#decor-look .db-tag'), view.id);
  const alone = curiosLeft() < 2;
  for (const arrow of document.querySelectorAll<HTMLButtonElement>('.dl-step')) {
    arrow.disabled = alone;
    arrow.classList.toggle('hidden', alone);
  }
  frame(view, false, browsing);
}

/** Keep the village interaction anchored at the stand where browsing began. Only the selection moves. */
function browse(direction: -1 | 1): void {
  if (!looking) return;
  const start = ROUND.indexOf(looking.spot);
  for (let i = 1; i < ROUND.length; i++) {
    const next = selection(ROUND[(start + direction * i + ROUND.length) % ROUND.length]);
    if (!next) continue;
    sfx.click();
    turnHome(looking);
    looking = { ...looking, ...next };
    show(looking, true);
    return;
  }
}

dialog({
  open: () => !!looking, close,
  keys() {
    if (wasPressed('a') || wasPressed('arrowleft')) browse(-1);
    else if (wasPressed('d') || wasPressed('arrowright')) browse(1);
  },
});
villageUse('decor', {
  use(from) {
    if (looking) return;
    const first = selection(Number(from.id.replace('shopDecor', '')));
    if (!first) return;
    showVillageCard(null);
    openPanels(null);
    const hero = G.player;
    looking = { ...first, from, visible: hero.obj.visible, idle: hero.idle, unbind: bindInspection(turnBy, zoomBy) };
    hero.idle = true;
    hero.vel.set(0, 0, 0);
    hero.walkTo = null;
    hero.show(false);
    $('#decor-look').classList.remove('hidden');
    document.body.classList.add('spot-shown');
    show(looking, false);
  },
  leave: close,
  shows: (o) => looking?.from === o,
});

screen({
  init() {
    drawDecorLook();
    $('.dl-prev').onclick = () => browse(-1);
    $('.dl-next').onclick = () => browse(1);
    $('.dl-out').onclick = () => zoomBy(1 / 1.2);
    $('.dl-in').onclick = () => zoomBy(1.2);
    $('.dl-back').onclick = () => { sfx.click(); close(); };
    $('.dl-talk').onclick = () => {
      if (!looking) return;
      const { spot, id } = looking;
      close();
      const counter = villageObject('shopCounter');
      if (!counter || shopDecor()?.shownAt(spot) !== id) return;
      askAbout(spot);
      goUse(counter);
    };
    addEventListener('resize', () => { if (looking) frame(looking, true); });
  },
  frame() {
    if (returning.size) stepReturns();
    if (looking && shopDecor()?.shownAt(looking.spot) !== looking.id) close();
    if (looking) stepZoom(looking);
    if (looking && !G.menuOpen && isDown('r')) {
      const way = isDown('shiftleft') || isDown('shiftright') ? -1 : 1;
      turnBy(way * Math.PI / 2 * G.dt);
    }
  },
});
