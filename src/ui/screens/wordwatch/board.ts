// The cloth sits directly on the bare oak table. A single retained set of 25 prints, repainted only on a change.
import { Color, LitMaterial, Mesh, Node, UnlitMaterial, Vec3 } from '../../../engine/api/index.ts';
import { box, plane } from '../../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { lettered } from '../../../core/lettered';
import { holdAdaptation, stageCamera } from '../../../core/renderer';
import { loadCardSounds, watchSounds } from '../../../core/sounds/wordwatch';
import { tap, TAP_MS } from './tap';
import { cardBack, frame } from './frame';
import { on } from '../../../events';
import { mergeChildren } from '../../../world/stillMerge';
import { TABLES } from '../../../data/tavern';
import { showHomeBacks, tableSeat, watchRoom, watchTable } from '../../../world/wordwatchSeats';
import { myPlace } from './table';
import { SEALS, SIDE } from '../../../data/wordwatch';
import { G } from '../../../state';
import { actor, type Card, type View } from './rules';
import { W, H, grid } from './layout';

const high = 1.34;
// Fit the far diagonal within a seated reader's reach. Match the camera to
// the physical print so the overhead layout and all 25 hit cells stay put.
const printScale = .82;
const pitch = W / SIDE, depth = H / SIDE;
const width = pitch * .957, height = depth * .909;
const x = (i: number) => (i % SIDE - 2) * pitch, z = (i: number) => (Math.floor(i / SIDE) - 2) * depth;
const tones = { sun: '#a53c13', moon: '#0c527e', fog: '#484039', crow: '#50205e' };

// A served mug may be set down by any player. Keep the playing surface clear
// without touching Bertram's shared ledger or hiding the mug while held.
const stowed = new Set<Node>();
export function clearTable(active: boolean): void {
  if (watchRoom() === 'home') return showHomeBacks(!active);
  if (!active) {
    for (const mesh of stowed) mesh.visible = true;
    stowed.clear();
    return;
  }
  const keep = G.arena.rooms.tavern?.tavern?.();
  if (!keep) return;
  const t = watchTable();
  for (const m of keep.mugs.mugs) {
    const mesh = keep.mugMesh(m.id), p = m.place;
    if (!orbit && p.at === 'table' && Math.hypot(p.x - t.x, p.z - t.z) < 0.8) {
      if (mesh.visible) stowed.add(mesh);
      mesh.visible = false;
    } else if (stowed.delete(mesh)) mesh.visible = true;
  }
}

// Draw a heraldic device instead of relying on glyphs absent on some phones.
export function device(c: CanvasRenderingContext2D, seal: Card['seal']): void {
  c.save();
  c.translate(160, 40);
  c.beginPath();
  const star = (n: number, outer: number, inner: number) => {
    for (let i = 0; i < n * 2; i++) {
      const a = i * Math.PI / n, r = i % 2 ? inner : outer;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  };
  if (seal === 'moon') {
    c.arc(0, 0, 21, -1.2, 1.2, true);
    c.bezierCurveTo(-13, 9, -13, -9, 8, -20);
  } else if (seal === 'crow') {
    for (const [x, y] of [[-30,-16],[-8,-8],[1,-15],[13,-11],[30,-17],[14,4],[1,18],[-14,4]]) c.lineTo(x, y);
  } else if (seal === 'fog') {
    for (const y of [-10, 0, 10]) c.roundRect(y ? -16 : -23, y, y ? 32 : 46, 5, 3);
  } else star(seal ? 12 : 4, seal ? 23 : 14, seal ? 14 : 5);
  c.fill();
  c.restore();
}

const wordFont = (size: number) => 'bold ' + size + 'px Georgia, "Times New Roman", serif';

// Match the print to the aspect of the physical paper. Only the ornament
// stretches to the new edges. Typeset both lines at their natural width.
const printWidth = 432, printHeight = 188;
function ink(c: CanvasRenderingContext2D, card: Card, ratio: number) {
  const { word, shown, seal } = card;
  c.save();
  c.scale(printWidth / 320, printHeight / 190);
  const color = seal ? tones[seal] : '#936433';
  const paper = c.createLinearGradient(0, 0, 0, 190);
  const edge = seal === 'moon' ? '#9dc2e1' : seal === 'sun' ? '#ffbd79' : '#d9ae6f';
  const ivory = seal === 'moon' ? '#eff9ff' : '#f1dba9';
  paper.addColorStop(0, shown ? color : edge);
  paper.addColorStop(.27, shown ? color : ivory);
  paper.addColorStop(.68, shown ? color : ivory);
  paper.addColorStop(1, shown ? '#201722' : edge);
  c.fillStyle = paper;
  c.fillRect(0, 0, 320, 190);
  // Keep the seal's colour at the edges but give the pale word a dark ground.
  if (shown) {
    const shade = c.createLinearGradient(0, 40, 0, 152);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(.3, 'rgba(24, 9, 12, .6)');
    shade.addColorStop(.7, 'rgba(24, 9, 12, .6)');
    shade.addColorStop(1, 'transparent');
    c.fillStyle = shade;
    c.fillRect(0, 40, 320, 112);
  }
  const line = shown ? '#ffe2a3' : color;
  c.strokeStyle = line;
  c.lineWidth = 3;
  c.strokeRect(7, 7, 306, 176);
  c.lineWidth = 1.4;
  c.strokeRect(13, 13, 294, 164);
  for (const x of [0, 320]) for (const y of [0, 190]) {
    c.save();
    c.translate(x, y);
    c.scale(x ? -1 : 1, y ? -1 : 1);
    c.beginPath();
    c.moveTo(12, 51); c.quadraticCurveTo(21, 20, 51, 12);
    c.lineTo(12, 12); c.fillStyle = line; c.fill();
    c.moveTo(19, 49); c.quadraticCurveTo(26, 25, 49, 19); c.stroke();
    c.restore();
  }
  c.fillStyle = line;
  for (const y of [40, 152]) {
    for (const sign of [-1, 1]) {
      c.save();
      c.translate(160, y); c.scale(sign, 1);
      const inset = seal && y > 100 ? 79 : 32;
      c.beginPath(); c.moveTo(inset, -1.8); c.lineTo(114, 0); c.lineTo(inset, 1.8); c.fill();
      c.translate(inset, 0); c.rotate(Math.PI / 4); c.fillRect(-3, -3, 6, 6);
      c.restore();
    }
  }
  c.restore();
  c.save();
  c.translate(printWidth / 2, 0);
  c.scale(printWidth / (ratio * printHeight), 1);
  c.translate(-160, 0);
  c.fillStyle = line;
  device(c, seal);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (seal) {
    c.fillStyle = shown ? '#21171c' : color;
    c.beginPath(); c.roundRect(88, 132, 144, 41, 9); c.fill();
    c.fillStyle = '#fff0ca';
    c.font = 'bold 31px Arial';
    c.fillText(SEALS[seal].toUpperCase(), 160, 154);
  } else {
    c.beginPath(); c.moveTo(143, 153); c.lineTo(160, 146); c.lineTo(177, 153); c.lineTo(160, 160); c.fill();
  }
  c.fillStyle = shown ? '#fff9de' : '#170c08';
  // Leave a clear margin inside the frame. Canvas maxWidth can squash long
  // words horizontally, so fit the font itself and draw the ink just once.
  const name = word.toUpperCase();
  const size = seal ? 61 : 67, maxWidth = .865 * ratio * printHeight;
  c.font = wordFont(size);
  const width = c.measureText(name).width;
  if (width > maxWidth) c.font = wordFont(size * maxWidth / width);
  c.textBaseline = 'alphabetic';
  const metrics = c.measureText(name);
  c.fillText(name, 160, Math.round(95 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2));
  c.restore();
}

function makeCard(i: number) {
  const c = canvasOf(printWidth, printHeight), texture = textureFromCanvas(c);
  const face = new UnlitMaterial({ map: texture, color: new Color(0xffffff).multiplyScalar(.80) });
  const paper = new Mesh(plane(width, height), lettered(face));
  paper.rotation.x = -Math.PI / 2;
  const body = new Node();
  body.name = 'Wordwatch card ' + i;
  const edge = new Mesh(box(width + .001, .003, height + .001), new LitMaterial({ color: 0x734322 }));
  edge.position.y = -0.0016;
  body.add(edge, paper);
  body.position.set(x(i), 0, z(i));
  let last: Card | undefined, ratio = 0;
  const paint = (card: Card) => {
    last = card;
    ink(ctx2d(c), card, ratio);
    texture.needsUpdate = true;
  };
  return {
    paper: body,
    light(level: number) {
      if (face.color.r !== level) face.color.setRGB(level, level, level);
    },
    fit(scale: number) {
      const aspect = width / (height * scale);
      if (aspect === ratio) return;
      ratio = aspect;
      // Resize the visible face, even if a reveal is still in flight.
      if (last) paint(last);
    },
    write(card: Card) {
      if (last?.word !== card.word || last.shown !== card.shown || last.seal !== card.seal) paint(card);
    },
  };
}

// All backs share one print. Batch the 25 sheets and their edges into two
// meshes so walking into the tavern costs no private card canvases.
function faceDown() {
  const pile = new Node(), back = cardBack(), edge = new LitMaterial({ color: 0x734322 });
  const top = plane(width, height), stock = box(width + .001, .003, height + .001);
  for (let i = 0; i < SIDE ** 2; i++) {
    const paper = new Mesh(top, back), base = new Mesh(stock, edge);
    paper.name = 'Wordwatch backs';
    paper.rotation.x = -Math.PI / 2;
    paper.position.set(x(i), .004, z(i));
    base.position.set(x(i), .0024, z(i));
    pile.add(base, paper);
  }
  mergeChildren(pile);
  return pile;
}

function makeBoard() {
  const group = new Node(), backs = faceDown(), deal = new Node();
  const cards: ReturnType<typeof makeCard>[] = [];
  group.name = 'Wordwatch board';
  group.add(backs);
  const rails = new Map<string, Node>();
  function setFrame(venue: 'home' | 'tavern') {
    if (!rails.has(venue)) {
      const rail = frame(W, H, venue === 'home');
      rails.set(venue, rail);
      group.add(rail);
    }
    for (const [key, rail] of rails) rail.visible = key === venue;
  }
  group.scale.setScalar(printScale);
  const fit = (scale: number) => {
    group.scale.z = printScale * scale;
    for (const card of cards) card.fit(scale);
  };
  return {
    group, cards, fit, setFrame,
    rest() {
      deal.removeFromParent();
      group.scale.z = printScale;
      backs.visible = true;
    },
    play() {
      if (deal.parent) return;
      for (let i = cards.length; i < SIDE ** 2; i++) {
        const card = makeCard(i);
        cards.push(card);
        deal.add(card.paper);
      }
      backs.visible = false;
      group.add(deal);
      fit(grid().depthScale);
    },
  };
}

let board: ReturnType<typeof makeBoard> | undefined, reach: ReturnType<typeof tap>;
// A visit can rebuild the tavern. Detach before the room releases its geometry.
on('roomShown', room => {
  if (room !== 'tavern') {
    board?.group.removeFromParent();
    return;
  }
  board ??= makeBoard();
  const t = TABLES.partyTable;
  board.setFrame('tavern');
  board.group.position.set(t.x, t.top + .019, t.z);
  G.arena.roomOf('tavern').group.add(board.group);
});
let landed = 0;
// A miss can switch the turn in the incoming view. Remember who picked until contact.
let pickingSide: View['turn'] | undefined;
let dealtAt = -Infinity, orbit = false, yaw = 0, tilt = 0.78, distance = 2.7;
export const looking = () => orbit;
export const dealing = () => !still() && (G.time * 1000 - dealtAt < 2360 ||
  tapping >= 0 && G.time * 1000 - began < TAP_MS);
export type Perspective = 'board' | 'angle' | 'room';
/** Keep the exact orbit for the return from a temporary Room preview. */
let portrait = false;
export function cameraOrbit() { return { yaw, tilt, distance, portrait }; }

export function reactionOrbit() {
  const me = myPlace(), facing = me && tableSeat(me.chair)?.faces;
  if (!facing) return;
  return { yaw: Math.atan2(facing.x, facing.z) - .28, tilt: .19, distance: 1.35, portrait: true };
}

export function setLook(view: Perspective, saved?: ReturnType<typeof cameraOrbit>): void {
  orbit = view !== 'board';
  portrait = !!saved?.portrait;
  yaw = saved?.yaw ?? 0;
  tilt = saved?.tilt ?? (view === 'angle' ? 1.03 : 0.75);
  distance = saved?.distance ?? (view === 'angle' ? 1.43 : 3.2);
  focusTable();
}

export function turnView(dx: number, dy: number, wheel = 0): void {
  yaw -= dx * 0.008;
  tilt = Math.max(0.24, Math.min(1.52, tilt + dy * 0.006));
  distance = Math.max(1.1, Math.min(3.2, distance + wheel * 0.002));
  focusTable(true);
}
let current: View | undefined, began = 0, tapping = -1, over = -1;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function hoverCard(i: number): void {
  if (i >= 0 && (dealing() || orbit || !current || current.cards[i].shown)) return;
  if (i >= 0 && i !== over) watchSounds.hover();
  over = i;
}
export function showCards(v?: View): void {
  if (v && v.round === current?.round && v.revision === current.revision) return;
  reach?.release();
  reach = undefined;
  over = -1;
  pickingSide = undefined;
  if (!v) {
    holdAdaptation(false);
    current = undefined;
    dealtAt = -Infinity;
    tapping = over = -1;
    board?.rest();
    // The home table has its own idle cards. Only the tavern keeps this board out.
    if (watchRoom() === 'home') board?.group.removeFromParent();
    return;
  }
  board ??= makeBoard();
  if (!current) board.setFrame(watchRoom());
  board.play();
  const room = G.arena.roomOf(watchRoom()).group, t = watchTable();
  board.group.position.set(t.x, t.top + .019, t.z);
  if (!board.group.parent) room.add(board.group);
  const fresh = v.round !== current?.round;
  began = G.time * 1000;
  if (!fresh && current && v.cards[v.last]?.shown && !current.cards[v.last].shown) pickingSide = current.turn;
  tapping = !still() && pickingSide ? v.last : -1;
  if (tapping >= 0 && current) {
    // The accepted pick can switch turns. The previous actor is still the one doing the tapping.
    reach = tap(current.seats[actor(current)].id, board.group, new Vec3(x(tapping), .004, z(tapping)), began);
  }
  if (fresh) {
    void loadCardSounds();
    dealtAt = still() ? -Infinity : began;
    landed = still() ? SIDE ** 2 : 0;
    watchSounds.shuffle();
  }
  else if (v.last < 0 && v.clue && v.calls !== current?.calls) watchSounds.clue();
  board.cards.forEach((c, i) => c.write(i === tapping ? current!.cards[i] : v.cards[i]));
  current = v;
  animateCards();
}

/** Allow time for the turn as well as the distance, as in the Homestead.
 *  Keep the bow small enough to stay on this side of the tavern walls. */
function frameTable(pos: Vec3, look: Vec3, fov: number, cut: boolean): void {
  const camera = G.camera;
  const turn = camera.getWorldDirection(new Vec3()).angleTo(look.clone().sub(pos));
  const travel = Math.min(1.4, .8 + .15 * camera.position.distanceTo(pos));
  const ease = Math.max(travel, Math.min(1.8, turn * 180 / Math.PI / 70));
  const arc = { out: .15, outMost: .38, up: .08, upMost: .16 };
  stageCamera({ pos, look, fov, ease, arc, leave: 1.05 }, cut || still());
}

export function focusTable(cut = false): void {
  // A full screen of pale paper trips the tavern's local exposure control.
  // Keep ink equally dark in every row, and release it on orbit or exit.
  holdAdaptation(!!current && !orbit);
  const room = G.arena.roomOf(watchRoom()).group, table = watchTable();
  const layout = grid();
  const center = table.z + (current && !orbit ? layout.offset * printScale : 0);
  const look = room.localToWorld(new Vec3(table.x, table.top + 0.019, center));
  if (orbit) {
    const r = distance * Math.cos(tilt);
    const me = portrait && myPlace(), facing = me && tableSeat(me.chair)?.faces;
    const cx = table.x - (facing ? facing.x * .91 : 0), cz = table.z - (facing ? facing.z * .91 : 0);
    const height = table.top + (facing ? .39 : 0);
    if (facing) look.copy(room.localToWorld(new Vec3(cx, height, cz)));
    const pos = room.localToWorld(new Vec3(cx + r * Math.sin(yaw), height + distance * Math.sin(tilt),
      cz + r * Math.cos(yaw)));
    frameTable(pos, look, Math.min(97, Math.max(53, 52 / G.camera.aspect)), cut);
    return;
  }
  if (current) board?.fit(layout.depthScale);
  const pos = room.localToWorld(new Vec3(table.x, table.top + 0.019 + high,
    center + (current ? .001 : .58)));
  const distanceToPrint = current ? high - .004 * printScale : high;
  const fov = 360 / Math.PI * Math.atan((current ? W * printScale : 1.38) * innerHeight / layout.w / (2 * distanceToPrint));
  frameTable(pos, look, fov, cut);
}

export function animateCards(): void {
  if (!board || !current) return;
  const now = G.time * 1000;
  const t = Math.min(1, (now - began) / TAP_MS);
  const elapsed = now - dealtAt;
  const count = Math.min(SIDE ** 2, Math.floor((elapsed - 680) / 70) + 1);
  if (count > landed) {
    landed = count;
    watchSounds.deal();
  }
  if (pickingSide && (tapping < 0 || t >= .5)) {
    const card = current.cards[current.last];
    if (card.shown && card.seal) {
      board.cards[current.last].write(card);
      watchSounds.reveal(card.seal === pickingSide, card.seal === 'crow');
      if (current.result) watchSounds.finish();
    }
    pickingSide = undefined;
  }
  for (const [i, c] of board.cards.entries()) {
    const hit = i === tapping;
    const hover = i === over && !hit && !current.cards[i].shown;
    // A neutral press before the seal is public, then a brief glint as it lands.
    const pulse = hit && t >= .5 ? Math.sin((t - .5) * 2 * Math.PI) : 0;
    c.light(hover ? .97 : hit && t < .5 ? .73 : .8 + .19 * pulse);
    const bend = hit && t > .57 ? Math.sin((t - .57) / .43 * Math.PI) : 0;
    // Deal from one visible stack. Lift the top card, arc across the felt and ease onto the pile.
    const u = Math.min(1, Math.max(0, (elapsed - 230 - i * 70) / 450));
    const k = u * u * (3 - 2 * u), lift = Math.sin(Math.PI * u);
    const raised = hover && !still() ? .012 : 0;
    c.paper.position.set(0.31 * (1 - k) + x(i) * k, 0.004 + (24 - i) * 0.0033 * (1 - k)
      + lift * 0.105 + bend * 0.012 + raised, 0.169 * (1 - k) + z(i) * k);
    // A tap stays in its deal slot. Keep the lift small enough that perspective
    // cannot push a corner across the gap into the next row.
    c.paper.rotation.set(-0.22 * lift + bend * 0.16, (1 - k) * 0.24 + Math.sin(i) * lift * 0.25, 0.09 * lift);
  }
  if (t >= 1 && tapping >= 0) {
    reach?.release();
    reach = undefined;
    tapping = -1;
  }
}
