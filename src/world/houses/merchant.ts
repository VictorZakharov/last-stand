// The village's merchant's shop, Odo's Wares (data/houses/merchant.ts, its room found by world/houses.ts with
// every other house's in this folder; its trade is loot/merchant.ts and ui/merchant.ts): Odo behind a long counter across the back, a brass
// scale, his ledger and a candle on it, shelves of jars, bottles and boxes behind him under his sign; swords, axes and
// a spear in a rack down one wall, shields and an armour stand by the hearth on the other; a display table of helms and
// rings, a strongbox, crates and barrels by the door, a rug. Behind the counter, what Odo handles as he works
// (entities/models/odoLife.ts): jars on a crate for the lowest shelf's bare end, a duster in a pot, a dagger. Its goods
// round the walls and its two showpieces are merchantWares.ts; its counter and display tops an oiled wood apart from the
// floor's planks (`oiledWood`). As every
// room: 10 point lights, two casting (the hearth and the chandelier).
import {
  Box3, Color, DoubleSide, Geometry, LitMaterial, Mat4, Material, Maths, Mesh, Node, Outline, Quat, Vec2, Vec3,
  floats, mergeGeometries,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import {
  BODY, CANDLE, CROSS_UNDER, DISPLAY, LANTERN, barrel, begin, box, candle, chandelier, drum, finish, framed, hearth, lantern, onWall, rug,
  writing, keepApart, type Build, type Mats, type Room,
} from '../rooms';
import { G } from '../../state';
import { blockGeometry, bookShape, pageHeight, printGeometry } from '../../entities/models/book';
import { odoSteps, coinGeometry, odoTrading, ODO_FAR, type Odo } from '../../entities/models/merchant';
import { gripOf, handTurn, type Ledger, type OdoShop, type ScaleParts, type Thing } from '../../entities/models/odoLife';
import { particles, col } from '../../fx/particles';
import { mulberry, rand } from '../../util';
import { lathe } from '../../entities/models/shapes';
import { pbrMaterialMaps, wood } from '../../core/textures';
import { GemMaterials, gemGeometry, type GemCut } from '../cutGems';
import { gemTray, TRAY_FLOOR, TRAY_R } from '../gemTray';
import { dressWares } from '../merchantWares';
import { dressJar, jarGeo, waresShelf } from '../shopShelves';
import {
  armour, armsMats, armsRack, bracketLantern, hangRecord, helmOnStand, restRecord, settle, shieldOnPegs, strongbox,
  type ArmsMats, type ShieldLook,
} from '../shopArms';

/** how much of the lowest left shelf is left bare for Odo to stock (m) */
const STOCK_GAP = 0.4;

/** The counter's and the display table's tops: oiled, planed oak, a dark stain worn matt, its grain finer and laid
 *  along the boards, against the floor's paler planks (from play: "different texture for table vs floor"): the oak's
 *  maps and program, another colour and repeat. At 0.32 rough (its map's own 0.8 on it: some 0.26) it was near a
 *  mirror, and each ridge of the grain's normal map caught a light as a long streak along the planks, magenta and gold
 *  round Odo's gems and the crown's stand (from Kenneth's play). */
const oiledWood = (): LitMaterial =>
  new LitMaterial({ ...pbrMaterialMaps(wood(), [2.4, 1], 0.45), color: 0x4a2612, roughness: 0.85, envMapIntensity: 1 });

/** bright steel for what's for sale (the rooms' iron is dark, for brackets and hoops) */
const steelMat = (): LitMaterial => new LitMaterial({ color: 0xb8bcc4, metalness: 0.85, roughness: 0.35 });

/** Round shields hung in a row on the east wall (its frame) over its wainscot, each painted planks under an iron rim
 *  and a boss, resting on two pegs (shopArms.ts), settled into a group of their own there. The lowest stood with its
 *  foot behind the wainscot's rail, sunk into the wall (from review). */
function eastShields(room: Node, frame: Node, M: Mats, A: ArmsMats): void {
  const hung = new Node();
  hung.name = 'east shields';
  frame.add(hung);
  const looks: [number, number, ShieldLook][] = [
    [-0.82, 1.78, { r: 0.3, paint: 'halves', colours: [0x6a1e16, 0x1e1a16], brassBoss: true }],
    [-1.52, 1.82, { r: 0.32, paint: 'stripes', colours: [0x23304e, 0xc8b890] }],
    [-2.22, 1.76, { r: 0.28, paint: 'quarters', colours: [0x2a4a2a, 0xb89a5a] }],
  ];
  looks.forEach(([x, y, look], i) => {
    const shield = shieldOnPegs(hung, A, M, look, 17 + i, x, y, 0.2 * i);
    const name = `a shield over the hearth's side (${i + 1})`;
    hangRecord(room, HOUSES.merchant.half, shield, name, 'east');
    restRecord(room, shield, `${name} on its pegs`, [M.oak]);
  });
  settle(hung);
}

/** An armour stand at (x, z), turned `turn`: a harness of plate on its stand (shopArms.ts), settled into a group of
 *  its own. */
function armourStand(g: Node, M: Mats, A: ArmsMats, x: number, z: number, turn: number): void {
  const a = armour(M, A);
  a.name = 'armour stand';
  a.position.set(x, 0, z);
  a.rotation.y = turn;
  g.add(a);
  settle(a);
}

/** A brass balance scale at (x, y, z), as a merchant's stands: a stepped, weighted base on four feet; a turned post
 *  ringed twice, a fork at its top; the beam on its pivot in the fork, tapering to its ends, its pointer up past a
 *  plate; and at each end a dished pan with a rolled rim, hung from a hook on three chains of links. The near pan (+x)
 *  holds a few coins and hangs lower, as the heavier side does. Its chains hang with their open side toward the desk
 *  (-z): his hand reaches the coins between two of them, never through one. Returns where the top coin lies (on the
 *  pan's floor, toward the desk) and its parts as the lab and Odo read them. (Cords of a single strand read as thread,
 *  and a pan hung with a cord toward him had his hand through it: from play, "His hand goes through the scale".) */
function scale(g: Node, M: Mats, x: number, y: number, z: number): { coin: Vec3; parts: ScaleParts } {
  const parts: ScaleParts = { drums: [], rods: [], pans: [] };
  const v = (a: number, b: number, c: number) => new Vec3(a, b, c);
  const drumPart = (rTop: number, rFoot: number, h: number, at: number, sides: number) => {
    drum(g, rTop, rFoot, h, x, at, z, M.brass, sides);
    parts.drums.push({ at: v(x, at, z), r: Math.max(rTop, rFoot), h });
  };
  // (the base: three steps, four ball feet under its rim)
  drumPart(0.1, 0.11, 0.02, y, 18);
  drumPart(0.072, 0.09, 0.025, y + 0.02, 18);
  drumPart(0.03, 0.045, 0.02, y + 0.045, 12);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const foot = new Mesh(shapes.sphere(0.012, 6, 5), M.brass);
    foot.position.set(x + Math.cos(a) * 0.095, y + 0.004, z + Math.sin(a) * 0.095);
    g.add(foot);
  }
  // (the post, ringed twice, up to a fork the beam's pivot rests in)
  const beamY = y + 0.36, postTop = beamY - 0.025;
  drum(g, 0.011, 0.014, postTop - (y + 0.065), x, y + 0.065, z, M.brass, 10);
  parts.rods.push({ a: v(x, y + 0.065, z), b: v(x, postTop, z), r: 0.014, what: 'its post' });
  for (const ry of [0.13, 0.25]) {
    const band = new Mesh(shapes.torus(0.015, 0.004, 5, 10).rotateX(Math.PI / 2), M.brass);
    band.position.set(x, y + ry, z);
    g.add(band);
  }
  for (const sz of [-1, 1]) {
    box(g, 0.026, 0.05, 0.005, x, postTop - 0.005, z + sz * 0.011, M.brass);
    parts.rods.push({ a: v(x, postTop, z + sz * 0.011), b: v(x, postTop + 0.045, z + sz * 0.011), r: 0.013, what: 'its fork' });
  }
  // (the beam, tilted down to the near pan's side: a bar tapering from the pivot to each end, a knob at each end)
  const tilt = -0.05, reach = 0.235;
  const beam = new Node();
  beam.position.set(x, beamY, z);
  beam.rotation.z = tilt;
  g.add(beam);
  const bar = shapes.cylinder(0.004, 0.008, reach, 8).rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const half = new Mesh(sx > 0 ? bar.clone().rotateZ(Math.PI) : bar, M.brass);
    half.position.set(sx * reach / 2, 0, 0);
    beam.add(half);
    const knob = new Mesh(shapes.sphere(0.008, 6, 5), M.brass);
    knob.position.set(sx * reach, 0, 0);
    beam.add(knob);
  }
  const pivot = new Mesh(shapes.cylinder(0.012, 0.012, 0.016, 10).rotateX(Math.PI / 2), M.brass);
  beam.add(pivot);
  const ends = [-1, 1].map((sx) => v(x + sx * reach * Math.cos(tilt), beamY + sx * reach * Math.sin(tilt), z));
  parts.rods.push({ a: ends[0], b: ends[1], r: 0.009, what: 'its beam' });
  // (its pointer up from the pivot past a plate on the fork, its tip a small cone)
  box(beam, 0.004, 0.09, 0.003, 0, 0.008, 0.012, M.brass);
  box(g, 0.06, 0.05, 0.004, x, beamY + 0.035, z + 0.018, M.brass);
  parts.rods.push({ a: v(x, beamY, z + 0.014), b: v(x, beamY + 0.1, z + 0.014), r: 0.03, what: "its pointer's plate" });
  const finial = new Mesh(shapes.cone(0.008, 0.025, 8), M.brass);
  finial.position.set(x, beamY + 0.11, z + 0.018);
  g.add(finial);
  // (each pan a shallow dish with a rolled rim, three chains of links from a hook at the beam's end to its rim)
  const pans = new LitMaterial({ color: 0xd0a850, metalness: 0.85, roughness: 0.35, side: DoubleSide });
  const dish = shapes.lathe([[0, 0], [0.045, 0.002], [0.062, 0.012], [0.07, 0.024]]
    .map(([r, yy]) => new Vec2(r, yy)), 20);
  const DROP = 0.19, RIM = 0.07, LIP = 0.024;
  let nearFloor = new Vec3();
  ends.forEach((end, i) => {
    const hook = new Mesh(shapes.torus(0.007, 0.0018, 4, 8), M.brass);
    hook.position.copy(end).add(v(0, -0.012, 0));
    g.add(hook);
    const floor = v(end.x, end.y - DROP, z);
    const pan = new Mesh(dish, pans);
    pan.position.copy(floor);
    pan.castShadow = true;
    g.add(pan);
    const rim = new Mesh(shapes.torus(RIM, 0.003, 5, 20).rotateX(Math.PI / 2), M.brass);
    rim.position.copy(floor).add(v(0, LIP, 0));
    g.add(rim);
    parts.pans.push({ at: floor.clone(), r: RIM + 0.003, h: LIP + 0.003 });
    const links: Geometry[] = [];
    for (const a of SCALE_CHAINS) {
      const from = hook.position.clone().add(v(0, -0.006, 0));
      const to = floor.clone().add(v(Math.cos(a) * (RIM - 0.004), LIP, Math.sin(a) * (RIM - 0.004)));
      links.push(...chainLinks(from, to));
      parts.rods.push({ a: from, b: to, r: 0.004, what: `pan ${i + 1}'s chain` });
    }
    const chains = new Mesh(mergeGeometries(links)!, M.brass);
    links.forEach((link) => link.dispose());
    g.add(chains);
    if (i === 1) nearFloor = floor;
  });
  // (a few struck coins on the near pan's floor, toward the desk: the one he weighs on top)
  const pile = nearFloor.clone().add(v(0, 0, -0.025));
  for (let k = 0; k < 4; k++) {
    const c = new Mesh(coinGeometry(), M.brass);
    c.position.set(pile.x + Math.sin(k * 2.1) * 0.008, pile.y + 0.004 + k * 0.0031, pile.z + Math.cos(k * 2.1) * 0.006);
    c.rotation.set(Math.sin(k) * 0.08, k, Math.cos(k) * 0.08);
    g.add(c);
  }
  return { coin: pile.add(v(0, 0.004 + 4 * 0.0031, 0)), parts };
}

/** where each pan's three chains meet its rim, round from +x: one away from the desk (+z) and one at each side a little
 *  toward it, so the open side between those two, 144 degrees, faces him (at 120 his fingers brushed a chain) */
const SCALE_CHAINS = [Math.PI / 2, Math.PI / 2 + 0.6 * Math.PI, Math.PI / 2 - 0.6 * Math.PI];

/** A chain of oval links from `from` to `to`, each turned a quarter round from the last, as links hang. */
function chainLinks(from: Vec3, to: Vec3): Geometry[] {
  const PITCH = 0.013, along = to.clone().sub(from), length = along.length();
  const turn = new Quat().setFromUnitVectors(new Vec3(0, 1, 0), along.normalize());
  const links: Geometry[] = [];
  const m = new Mat4(), q = new Quat(), quarter = new Quat();
  for (let k = 0; k * PITCH < length; k++) {
    quarter.setFromAxisAngle(new Vec3(0, 1, 0), (k % 2) * Math.PI / 2);
    q.copy(turn).multiply(quarter);
    const at = from.clone().addScaledVector(along, Math.min(length, (k + 0.5) * PITCH));
    m.compose(at, q, new Vec3(1, 1, 1));
    // (a link: a torus stood up along the chain and drawn out to an oval, sized to stay within the shop's budget)
    links.push(shapes.torus(0.0052, 0.0012, 3, 4).scale(1, 1.55, 1).applyMatrix4(m));
  }
  return links;
}

/** How Odo holds a jar round its belly: its widest `belly` over its foot, laid across his palm `cy` down his hand from
 *  the wrist and `gap` off the palm's plane (the hand's own units: models/hands.ts `wrapRound`, which wraps his fingers
 *  round it; merchant.ts seats the jar where they wrap). At the handles' gap, 1.1 cm, his palm's heel went 2 cm into
 *  the jar (the lab). */
const JAR_HOLD = { belly: 0.06, cy: -0.06, gap: 0.032 };
/** the shop's stones' colours, deep and saturated as cut stones are (bright and pale, they read as sweets) */
const GEM = { amethyst: 0x6a1fc8, sapphire: 0x1840c8, emerald: 0x0c8a3c, topaz: 0xe09a12, ruby: 0xb0102c,
  diamond: 0xdce6f0 };
/** The tray's stones, each its cut, colour, size (its girdle's radius, m), its place on the velvet (its angle round
 *  the tray from the counter's front, toward the hero, at 0, and its distance from the middle, m) and its turn about the
 *  vertical: laid out as a merchant shows them, one in the middle and six round it, their tables up, each its own size
 *  (at half these sizes, heaped in a bowl, from play: "they are a little small"). The first is the one Odo takes up to
 *  weigh, at the ring's front: taken from his side, his hand hid it from the hero's. */
const TRAY_STONES: [GemCut, number, number, number, number, number][] = [
  ['brilliant', GEM.amethyst, 0.015, 0, 0.052, 0.3],
  ['emerald', GEM.emerald, 0.02, 0, 0, 0.4],
  ['emerald', GEM.sapphire, 0.016, (2 * Math.PI) / 3, 0.052, -0.5],
  ['cabochon', GEM.topaz, 0.015, Math.PI / 3, 0.052, 0.9],
  ['oval', GEM.ruby, 0.014, Math.PI, 0.052, 1.57],
  ['brilliant', GEM.diamond, 0.012, -Math.PI / 3, 0.052, 0.2],
  ['brilliant', GEM.sapphire, 0.013, (-2 * Math.PI) / 3, 0.052, -0.3],
];
/** how far below its girdle a cut's lowest point lies, a share of its radius (`cutGems.ts`'s culet and keel), and how
 *  far a pointed stone sinks into the velvet's pile (m) */
const UNDER_GIRDLE: Record<GemCut, number> = { brilliant: 0.86, oval: 0.86, emerald: 0.58, cabochon: 0 };
const INTO_PILE = 0.003;

/** A crate of slats on four corner posts at (x, y, z), `w` by `h` by `d`, turned `turn`: three slats a side with gaps
 *  between them, its lid of boards. */
function crate(g: Node, M: Mats, x: number, y: number, z: number, w: number, h: number, d: number, turn: number): Node {
  const c = new Node();
  c.position.set(x, y, z);
  c.rotation.y = turn;
  g.add(c);
  const post = 0.045, slat = 0.016, lid = 0.02;
  // (each post up to under the lid: as tall as the crate, its top lay in the lid's top at every corner, two faces in
  // one plane, which flicker from above; `lab houses` found the stack by the door once it ran again)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(c, post, h - lid, post, sx * (w / 2 - post / 2), 0, sz * (d / 2 - post / 2), M.timber);
  const rows = 3, tall = (h - 0.02) / rows - 0.025;
  for (let k = 0; k < rows; k++) {
    const yy = 0.01 + k * (tall + 0.025);
    for (const sz of [-1, 1]) box(c, w - 0.01, tall, slat, 0, yy, sz * (d / 2 - slat / 2), M.oak);
    for (const sx of [-1, 1]) box(c, slat, tall, d - 0.01, sx * (w / 2 - slat / 2), yy, 0, M.oak);
  }
  for (let k = 0; k < 4; k++) box(c, w, lid, d / 4 - 0.006, 0, h - lid, -d / 2 + d / 8 + (k * d) / 4, M.oak);
  return c;
}

/** The ledger: an open book at (x, y, z) turned `turn`, `size` across, its pages written in his hand (dates, wares
 *  in and out, what was given for them, ruled off). Returns the middle of the page on his left, where he writes, and
 *  the book as it lies (`Ledger`: what his hands rest on, odoLife.ts `ledgerFloor`). */
function ledgerBook(g: Node, M: Mats, x: number, y: number, z: number, turn: number, size: number): { page: Vec3; book: Ledger } {
  const b = new Node();
  b.position.set(x, y, z);
  b.rotation.y = turn;
  g.add(b);
  const COVER = 0.012;
  box(b, size * 1.04, COVER, size * 0.72, 0, 0, 0, M.leather);
  const shape = bookShape(size), block = blockGeometry(shape), print = printGeometry(shape);
  const entries = [
    ['iron helm, dented', 'two commons'], ['3 daggers', 'a rare'], ['ring of the fen', 'four magic'],
    ['boots, worn', 'one common'], ['bow, yew', 'three commons'], ['amulet', 'a rare, two magic'],
    ['shield, oak', 'two commons'], ['axe, bearded', 'a magic'],
  ];
  for (const sx of [1, -1]) {
    const half = new Mesh(block, M.paper);
    half.position.y = COVER;
    half.rotation.y = sx > 0 ? 0 : Math.PI;
    half.castShadow = half.receiveShadow = true;
    b.add(half);
    const page = writing(M, 192, 256, 1, 1);
    page.write((cx, w, h) => {
      cx.fillStyle = '#ead9b2'; cx.fillRect(0, 0, w, h);
      cx.strokeStyle = 'rgba(120, 90, 60, 0.35)'; cx.lineWidth = 1;
      for (let yy = 34; yy < h - 8; yy += 20) { cx.beginPath(); cx.moveTo(10, yy); cx.lineTo(w - 10, yy); cx.stroke(); }
      cx.strokeStyle = 'rgba(140, 40, 30, 0.45)';
      cx.beginPath(); cx.moveTo(w * 0.62, 18); cx.lineTo(w * 0.62, h - 8); cx.stroke();
      cx.fillStyle = 'rgba(38, 24, 12, 0.88)';
      cx.font = `italic 600 13px ${BODY}`;
      cx.fillText(sx > 0 ? 'Thornwood road' : 'at the campfire', 12, 22);
      cx.font = `italic 500 11px ${BODY}`;
      entries.slice(sx > 0 ? 0 : 4, sx > 0 ? 6 : 8).forEach(([what, given], i) => {
        const yy = 50 + i * 40;
        cx.fillText(what, 12, yy, w * 0.58);
        cx.fillText(given, w * 0.65, yy, w * 0.33);
        cx.fillText('—', 12, yy + 20);
      });
    });
    const geo = sx > 0 ? print : print.clone();
    if (sx < 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i)); }
    page.mesh.geometry.dispose();
    page.mesh.geometry = geo;
    half.add(page.mesh);
  }
  // (the page on his left: the book is turned to read from behind the counter, so it's the book's -x half)
  b.updateMatrixWorld(true);
  const page = new Vec3(-shape.half / 2, COVER + pageHeight(shape, 0.5) + shape.printed, 0)
    .applyAxisAngle(new Vec3(0, 1, 0), turn).add(b.position);
  return { page, book: { at: b.position.clone(), turn, size, cover: COVER } };
}

/** The shop's sign over the shelves behind the counter. */
function shopSign(frame: Node, M: Mats, y: number): void {
  const sign = writing(M, 768, 192, 2.2, 0.55);
  sign.write((cx, w, h) => {
    const wood = cx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#3a2414'); wood.addColorStop(1, '#22140a');
    cx.fillStyle = wood; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#e8c070'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.42)}px ${DISPLAY}`;
    cx.fillText("ODO'S WARES", w / 2, h * 0.42, w - 60);
    cx.font = `italic 500 ${Math.round(h * 0.17)}px ${BODY}`;
    cx.fillStyle = '#c8a060';
    // (what a village trader paints under his name: what he has. "Fine gear, fairly traded · No coin, gear for gear"
    // read as a slogan, from play)
    cx.fillText('Arms, Armour & Oddments', w / 2, h * 0.78, w - 60);
  });
  framed(frame, M, sign, 0, y, 2.2, 0.55);
}

/** A thing Odo handles (entities/models/odoLife.ts): `obj` lying at `pos` turned `turn` in the shop's frame, held in
 *  his hand as `grip` has it, set down on the counter turned `laid`. */
function thing(g: Node, obj: Node, pos: Vec3, turn: Quat, grip: Thing['grip'],
  laid = new Quat(), curl = 0.85): Thing {
  obj.position.copy(pos);
  obj.quaternion.copy(turn);
  g.add(obj);
  // (it moves in his hands)
  keepApart(obj);
  return { obj, home: { pos: pos.clone(), turn: turn.clone() }, at: { pos: pos.clone(), turn: turn.clone() }, grip, laid, curl, held: null };
}

const V3 = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a turn about the vertical, and one laying a thing's length (+y) along his left (+x) */
const yawQ = (a: number): Quat => new Quat().setFromAxisAngle(V3(0, 1, 0), a);
const LAID = new Quat().setFromAxisAngle(V3(0, 0, 1), -Math.PI / 2);

/** how many feathers a duster's plume has in each ring, from its rim to its middle, how far each ring leans out from
 *  upright at its foot and bends on out by its tip (rad): a dense dome of them, as a duster's is (fewer, broader and
 *  drooping, they read as a potted plant's leaves) */
const PLUME = [
  { count: 22, lean: 0.72, bend: 0.65 }, { count: 18, lean: 0.48, bend: 0.4 }, { count: 14, lean: 0.26, bend: 0.25 },
  { count: 8, lean: 0.08, bend: 0.1 },
];

/** A feather's vane `long` and `wide`, its foot at the origin, up along +y: its edge ragged with barbs, a quill down
 *  its middle; bent out along +z as it rises (`bend` rad over its length), leant `lean` at its foot. */
function feather(long: number, wide: number, lean: number, bend: number, rng: () => number): Geometry {
  // (narrow at its quill's foot, full from a third of the way up, its tip round and soft: a pointed vane read as a
  // palm's leaf)
  const outline = new Outline(), steps = 16;
  const half = (t: number) => wide / 2 * Math.sqrt(Math.max(0, 1 - ((t - 0.58) / 0.6) ** 2)) * (0.75 + 0.25 * rng());
  outline.moveTo(0, 0);
  for (let i = 1; i <= steps; i++) outline.lineTo(half(i / steps) * (i % 2 ? 1 : 0.55), (i / steps) * long);
  outline.lineTo(0, long * 1.03);
  for (let i = steps; i >= 1; i--) outline.lineTo(-half(i / steps) * (i % 2 ? 0.55 : 1), (i / steps) * long);
  outline.lineTo(0, 0);
  const vane = shapes.flat(outline, 1);
  // (bent along an arc: its own way up turned `lean` at its foot and `bend` more by its tip)
  const p = vane.attributes.position, curve = bend / long;
  for (let i = 0; i < p.count; i++) {
    const along = p.getY(i), angle = lean + curve * along;
    const y = curve > 0 ? (Math.sin(angle) - Math.sin(lean)) / curve : along * Math.cos(lean);
    const z = curve > 0 ? (Math.cos(lean) - Math.cos(angle)) / curve : along * Math.sin(lean);
    p.setXYZ(i, p.getX(i), y, z);
  }
  vane.deleteAttribute('uv');
  vane.computeVertexNormals();
  return vane;
}

/**
 * A feather duster (its foot at its origin, along +y): a turned handle with a knob at its foot, a brass ferrule bound
 * with cord at its top, and a full plume of soft feathers in three rings round it, the outer ones curling out and over,
 * each a little its own shade of brown and grey; its feathers one mesh (it's a thing Odo carries, a draw of its own).
 */
function duster(M: Mats): Node {
  const d = new Node();
  const handle = lathe([[0.001, 0], [0.014, 0.004], [0.016, 0.018], [0.011, 0.03], [0.0105, 0.22], [0.012, 0.25], [0.012, 0.262]], 10);
  const mesh = new Mesh(handle, M.oak);
  mesh.castShadow = false;
  d.add(mesh);
  d.add(new Mesh(lathe([[0.0125, 0.255], [0.0145, 0.258], [0.0145, 0.29], [0.013, 0.294]], 12), M.brass));
  for (const y of [0.262, 0.27, 0.278]) {
    d.add(new Mesh(shapes.torus(0.0148, 0.0018, 4, 12).rotateX(Math.PI / 2).translate(0, y, 0), M.leather));
  }
  const rng = mulberry(41), vanes: Geometry[] = [];
  const shades = [0x9a7a58, 0x7a6a5a, 0xb8946a, 0x6a5444, 0xa89a88].map((c) => new Color(c));
  PLUME.forEach(({ count, lean, bend }, ring) => {
    for (let k = 0; k < count; k++) {
      const turn = (k / count) * Math.PI * 2 + ring * 0.37 + rng() * 0.2;
      const long = 0.15 + rng() * 0.04 + ring * 0.01;
      const vane = feather(long, 0.04 + rng() * 0.015, lean + rng() * 0.12, bend, rng);
      // (each twisted a little about its own length, so the plume reads as soft feathers and not a fan of flat blades)
      vane.rotateY((rng() - 0.5) * 0.9).rotateY(turn).translate(0, 0.285, 0);
      const shade = shades[Math.floor(rng() * shades.length)].clone().multiplyScalar(0.85 + rng() * 0.3);
      const colours = new Float32Array(vane.attributes.position.count * 3);
      for (let i = 0; i < colours.length; i += 3) colours.set([shade.r, shade.g, shade.b], i);
      vane.setAttribute('color', floats(colours, 3));
      vanes.push(vane);
    }
  });
  const plume = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, side: DoubleSide });
  d.add(new Mesh(mergeGeometries(vanes), plume));
  return d;
}

/** The glazed crock the duster stands in at (x, y, z): a turned foot, a full belly, a rolled rim, its glaze dark
 *  brown and running pale over its shoulder. */
function crock(g: Node, x: number, y: number, z: number): void {
  const profile: [number, number][] = [[0.001, 0], [0.038, 0], [0.042, 0.008], [0.04, 0.014], [0.05, 0.045], [0.052, 0.07],
    [0.046, 0.1], [0.038, 0.115], [0.04, 0.122], [0.044, 0.127], [0.04, 0.132], [0.034, 0.128], [0.034, 0.02], [0.001, 0.02]];
  const geometry = lathe(profile, 20);
  const p = geometry.attributes.position, colours = new Float32Array(p.count * 3);
  const dark = new Color(0x3a2214), pale = new Color(0x8a6a40), colour = new Color();
  for (let i = 0; i < p.count; i++) {
    colour.copy(dark).lerp(pale, Maths.smoothstep(p.getY(i), 0.085, 0.115) * 0.7);
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute('color', floats(colours, 3));
  const glaze = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.3, envMapIntensity: 1.2 });
  const pot = new Mesh(geometry, glaze);
  pot.position.set(x, y, z);
  pot.castShadow = pot.receiveShadow = true;
  g.add(pot);
}

/** A dagger (its pommel at its origin, the blade along +y, its flat facing ±x): pommel, wrapped grip, guard, blade. */
function dagger(M: Mats, steel: Material): Node {
  const d = new Node();
  drum(d, 0.013, 0.013, 0.02, 0, -0.01, 0, M.brass, 10);
  drum(d, 0.011, 0.011, 0.09, 0, 0.01, 0, M.leather, 8);
  box(d, 0.016, 0.014, 0.085, 0, 0.1, 0, M.brass);
  const blade = new Mesh(shapes.box(0.005, 0.17, 0.03), steel);
  blade.position.y = 0.199;
  d.add(blade);
  const tip = new Mesh(shapes.cone(0.015, 0.05, 4).rotateY(Math.PI / 4), steel);
  tip.scale.x = 0.25;
  tip.position.y = 0.309;
  d.add(tip);
  return d;
}

/**
 * The display table by the door (from play: "We need more detail on this table", a plain table with a flat runner, a
 * steel dome, flat rings and a candle): turned legs joined by an apron with a moulding and low stretchers, an oak top
 * with a rounded edge; an embroidered runner draped over its ends to a fringe; a helm on a stand, a glass cloche over an
 * amulet on a cushion, rings with their stones set, cut gems on a velvet tray, a few struck coins, two price tags, and
 * the candle in a brass holder, run with drips of wax. All of it still: a few dozen meshes, none moving, on materials
 * the room already has (and the glass's and the velvet's, warmed with the room).
 */
function displayTable(g: Node, M: Mats, A: ArmsMats, steel: Material, gems: GemMaterials, tx: number, tz: number,
): void {
  const t = new Node();
  t.position.set(tx, 0, tz);
  g.add(t);
  const W = 1.0, D = 0.6, TOP = 0.74;
  // --- the table: turned legs, an apron with a moulding under the top, stretchers low between the legs ---
  const leg = shapes.lathe([[0, 0], [0.026, 0], [0.03, 0.02], [0.022, 0.06], [0.026, 0.14], [0.036, 0.24],
    [0.024, 0.34], [0.02, 0.45], [0.03, 0.52], [0.022, 0.56], [0.03, 0.6], [0.03, TOP - 0.1], [0.032, TOP - 0.1], [0, TOP - 0.1]]
    .map(([r, y]) => new Vec2(r, y)), 12);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m = new Mesh(leg, M.timber);
      m.position.set(sx * (W / 2 - 0.08), 0, sz * (D / 2 - 0.08));
      m.castShadow = true;
      t.add(m);
      box(t, 0.064, 0.1, 0.064, sx * (W / 2 - 0.08), TOP - 0.1, sz * (D / 2 - 0.08), M.timber);
    }
  }
  for (const sz of [-1, 1]) {
    box(t, W - 0.16, 0.08, 0.024, 0, TOP - 0.09, sz * (D / 2 - 0.08), M.panel);
    box(t, W - 0.16, 0.014, 0.034, 0, TOP - 0.1, sz * (D / 2 - 0.08), M.oak);
    box(t, W - 0.16, 0.03, 0.03, 0, 0.12, sz * (D / 2 - 0.08), M.timber);
  }
  for (const sx of [-1, 1]) {
    box(t, 0.024, 0.08, D - 0.16, sx * (W / 2 - 0.08), TOP - 0.09, 0, M.panel);
    box(t, 0.034, 0.014, D - 0.16, sx * (W / 2 - 0.08), TOP - 0.1, 0, M.oak);
  }
  box(t, 0.03, 0.03, D - 0.16, 0, 0.12, 0, M.timber);
  // (the top: a slab with its edge rounded and worn, a darker band under it)
  const edge = new Outline();
  edge.moveTo(-W / 2, -D / 2); edge.lineTo(W / 2, -D / 2); edge.lineTo(W / 2, D / 2); edge.lineTo(-W / 2, D / 2); edge.lineTo(-W / 2, -D / 2);
  const slab = shapes.extrude(edge, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012,
    bevelSegments: 3, curveSegments: 1 }).rotateX(-Math.PI / 2);
  const topMesh = new Mesh(slab, oiledWood());
  topMesh.position.y = TOP + 0.01;
  topMesh.castShadow = topMesh.receiveShadow = true;
  t.add(topMesh);
  // (the top's face: its slab and bevel from TOP to TOP + 0.055)
  const ON = TOP + 0.057;
  // --- the runner: red wool, a gold border embroidered with a running vine, its ends draped over to a fringe ---
  const RL = 0.92, RW = 0.36, DROP = 0.16;
  const cloth = writing(M, 512, 192, RL, RW);
  const embroider = (cx: CanvasRenderingContext2D, w: number, h: number) => {
    cx.fillStyle = '#6a1c1c'; cx.fillRect(0, 0, w, h);
    cx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < w; x += 3) cx.fillRect(x, 0, 1, h);
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 5;
    cx.strokeRect(10, 10, w - 20, h - 20);
    cx.lineWidth = 2;
    cx.strokeRect(20, 20, w - 40, h - 40);
    // (a vine running round inside the border, its leaves in pairs)
    cx.beginPath();
    for (let x = 30; x < w - 30; x += 2) cx.lineTo(x, 32 + 5 * Math.sin(x * 0.08));
    cx.stroke();
    cx.beginPath();
    for (let x = 30; x < w - 30; x += 2) cx.lineTo(x, h - 32 + 5 * Math.sin(x * 0.08 + Math.PI));
    cx.stroke();
    cx.fillStyle = '#d8ac58';
    for (let x = 40; x < w - 40; x += 24) {
      for (const y of [32, h - 32]) { cx.beginPath(); cx.ellipse(x, y + 7 * Math.sin(x * 0.08), 4, 2, 0.6, 0, Math.PI * 2); cx.fill(); }
    }
    // (a diamond in its middle)
    cx.save(); cx.translate(w / 2, h / 2); cx.rotate(Math.PI / 4);
    cx.strokeRect(-20, -20, 40, 40); cx.fillRect(-6, -6, 12, 12);
    cx.restore();
  };
  cloth.write(embroider);
  cloth.mesh.rotation.x = -Math.PI / 2;
  cloth.mesh.position.set(0, ON - 0.0005, 0);
  cloth.mesh.receiveShadow = true;
  t.add(cloth.mesh);
  for (const sx of [-1, 1]) {
    // (the drape over each end, curving from the top's edge down, and a fringe of gold threads under it)
    const drape = writing(M, 192, 96, RW, DROP);
    drape.write((cx, w, h) => {
      cx.fillStyle = '#6a1c1c'; cx.fillRect(0, 0, w, h);
      cx.strokeStyle = '#c99a48'; cx.lineWidth = 4; cx.strokeRect(6, -10, w - 12, h - 2);
    });
    drape.mesh.position.set(sx * (W / 2 + 0.016), ON - 0.003 - DROP / 2, 0);
    drape.mesh.rotation.y = sx * Math.PI / 2;
    t.add(drape.mesh);
    const fringe = writing(M, 192, 32, RW, 0.045);
    fringe.write((cx, w, h) => {
      cx.fillStyle = '#3a1210'; cx.fillRect(0, 0, w, h);
      for (let x = 2; x < w; x += 4) { cx.fillStyle = x % 8 ? '#d8ac58' : '#b08038'; cx.fillRect(x, 0, 2, h - (x % 12 ? 2 : 6)); }
    });
    fringe.mesh.position.set(sx * (W / 2 + 0.017), ON - 0.003 - DROP - 0.022, 0);
    fringe.mesh.rotation.y = sx * Math.PI / 2;
    t.add(fringe.mesh);
  }
  // --- a nasal helm on a carved wooden head on its stand (shopArms.ts `helmOnStand`): a faceted ball with two flat
  // posts for cheek guards and a bar for a crest, read as "whatever this is" (from play) ---
  {
    const hx = -0.3, at = ON;
    const { stand, helm } = helmOnStand(M, A, new LitMaterial({ color: 0x8a1a16, roughness: 1 }));
    stand.position.set(hx, at, 0.02);
    stand.rotation.y = 0.35;
    t.add(stand);
    restRecord(g, helm, 'the helm on its wooden head', [M.oak]);
  }
  // --- a glass cloche over an amulet on a cushion, on a turned base ---
  {
    const cx0 = -0.02, cz0 = -0.1;
    drum(t, 0.07, 0.075, 0.016, cx0, ON, cz0, M.oak, 18);
    const cushion = new Mesh(shapes.sphere(0.045, 14, 8).scale(1, 0.35, 1), velvet(0x1e2a5a));
    cushion.position.set(cx0, ON + 0.026, cz0);
    t.add(cushion);
    const amulet = new Mesh(gemGeometry('oval', 0.014, GEM.sapphire, 11), gems.of(GEM.sapphire));
    amulet.position.set(cx0, ON + 0.05, cz0);
    amulet.rotation.set(-1.1, 0, 0);
    t.add(amulet);
    const mount = new Mesh(shapes.torus(0.021, 0.0028, 6, 20), M.brass);
    mount.position.copy(amulet.position);
    mount.rotation.x = -1.1 + Math.PI / 2;
    t.add(mount);
    const chain = new Mesh(shapes.torus(0.03, 0.0012, 4, 24).rotateX(Math.PI / 2), M.brass);
    chain.position.set(cx0, ON + 0.04, cz0 - 0.01);
    t.add(chain);
    const glass = new LitMaterial({ color: 0xdfe8f0, roughness: 0.04, metalness: 0.1, transparent: true,
      opacity: 0.22, depthWrite: false, envMapIntensity: 2 });
    const dome = new Mesh(shapes.lathe([[0.066, 0], [0.066, 0.08], [0.06, 0.12], [0.04, 0.15], [0.014, 0.162],
      [0.012, 0.175], [0.018, 0.185], [0, 0.19]].map(([r, y]) => new Vec2(r, y)), 28), glass);
    dome.position.set(cx0, ON + 0.016, cz0);
    t.add(dome);
  }
  // --- rings: each a gold band with a setting of four claws and its stone ---
  const stones = [GEM.amethyst, GEM.emerald, GEM.ruby];
  stones.forEach((colour, i) => {
    const r = new Node();
    r.position.set(0.12 + i * 0.07, ON + 0.004, 0.12);
    r.rotation.set(0.1, i * 0.7, 0);
    t.add(r);
    const band = new Mesh(shapes.torus(0.016, 0.0035, 8, 20), M.brass);
    band.position.y = 0.016;
    r.add(band);
    const seat = new Mesh(shapes.cylinder(0.007, 0.004, 0.006, 8), M.brass);
    seat.position.y = 0.035;
    r.add(seat);
    const stone = new Mesh(gemGeometry('brilliant', 0.006, colour, 20 + i), gems.of(colour));
    stone.position.y = 0.04;
    r.add(stone);
  });
  // --- a velvet tray of cut gems ---
  {
    const tray = new Node();
    tray.position.set(0.3, ON, -0.12);
    tray.rotation.y = -0.15;
    t.add(tray);
    box(tray, 0.2, 0.02, 0.13, 0, 0, 0, M.oak);
    box(tray, 0.184, 0.004, 0.114, 0, 0.02, 0, velvet(0x14301e));
    const laid: [GemCut, number, number][] = [['brilliant', GEM.amethyst, 0.009], ['emerald', GEM.sapphire, 0.008],
      ['emerald', GEM.emerald, 0.009], ['cabochon', GEM.topaz, 0.008], ['oval', GEM.ruby, 0.007],
      ['brilliant', GEM.diamond, 0.006]];
    laid.forEach(([cut, colour, size], i) => {
      const gem = new Mesh(gemGeometry(cut, size, colour, 30 + i), gems.of(colour));
      gem.position.set(-0.06 + (i % 3) * 0.06, 0.03, -0.025 + Math.floor(i / 3) * 0.05);
      gem.rotation.set(0.2 * i, i, 0.1);
      tray.add(gem);
    });
  }
  // --- a few struck coins: a little stack and two laid by it ---
  for (let k = 0; k < 5; k++) {
    const c = new Mesh(coinGeometry(), M.brass);
    const stacked = k < 3;
    c.position.set(stacked ? 0.36 : 0.32 + k * 0.03, ON + 0.0016 + (stacked ? k * 0.0031 : 0), stacked ? 0.13 : 0.18);
    c.rotation.y = k * 1.3;
    t.add(c);
  }
  // --- two price tags on strings, one by the cloche, one by the rings ---
  ([[0.06, -0.02, '3 rares'], [0.24, 0.2, '2 magic']] as const).forEach(([x, z, text]) => {
    const tag = writing(M, 96, 48, 0.05, 0.025);
    tag.write((cx, w, h) => {
      cx.fillStyle = '#e8d8b0'; cx.fillRect(0, 0, w, h);
      cx.strokeStyle = '#6a4a2a'; cx.lineWidth = 2; cx.strokeRect(2, 2, w - 4, h - 4);
      cx.fillStyle = '#3a2210'; cx.font = `italic 600 18px ${BODY}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(text, w / 2, h / 2 + 1, w - 8);
    });
    tag.mesh.rotation.set(-Math.PI / 2 + 0.25, 0, 0.3);
    tag.mesh.position.set(x, ON + 0.006, z);
    t.add(tag.mesh);
    const string = new Mesh(shapes.cylinder(0.0008, 0.0008, 0.05, 4), M.leather);
    string.rotation.set(Math.PI / 2, 0, 0.6);
    string.position.set(x - 0.03, ON + 0.002, z - 0.012);
    t.add(string);
  });
  // --- the candle in a brass holder, wax run down it and pooled on the holder ---
  {
    const cxc = 0.38, czc = -0.2;
    drum(t, 0.045, 0.05, 0.008, cxc, ON, czc, M.brass, 16);
    drum(t, 0.03, 0.026, 0.02, cxc, ON + 0.008, czc, M.brass, 12);
    const loop = new Mesh(shapes.torus(0.016, 0.003, 5, 12), M.brass);
    loop.position.set(cxc + 0.055, ON + 0.012, czc);
    t.add(loop);
    candle(t, M, cxc, ON + 0.028, czc, 0.12, CANDLE);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3;
      const drip = new Mesh(shapes.capsule(0.004, 0.02 + (k % 3) * 0.012, 3, 6), M.wax);
      drip.position.set(cxc + Math.cos(a) * 0.022, ON + 0.028 + 0.1 - k * 0.012, czc + Math.sin(a) * 0.022);
      t.add(drip);
    }
    const pool = new Mesh(shapes.sphere(0.032, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.25, 1), M.wax);
    pool.position.set(cxc, ON + 0.028, czc);
    t.add(pool);
  }
}

/** a velvet: soft and matt, its colour deep */
function velvet(colour: number): LitMaterial {
  return new LitMaterial({ color: colour, roughness: 1, metalness: 0 });
}

/** The shop: built into `group`. */
export function build(group: Node): Room {
  const id: RoomId = 'merchant', b: Build = begin(id, group, 1618), { g, M } = b;
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  const steel = steelMat(), A = armsMats(M, steel), gemMats = new GemMaterials();
  // (what the room's walls are drawn in: lab shop reads a hung thing against the first of them behind it)
  g.userData.shell = [M.plaster, M.panel, M.timber];
  // --- the back wall: his shelves of wares under his sign, lanterns over them ---
  const back = onWall(g, id, 'back');
  // (each shelf's board and brackets as Odo's duster must keep clear of them, in the shop's frame: the back wall's
  // frame stands at its foot, z = -hz, facing in)
  const boards: Box3[] = [];
  for (const [y, seed] of [[1.15, 3], [1.6, 11], [2.05, 23]] as const) {
    // (the lowest's left end bare: Odo stocks it from his crate)
    waresShelf(back, M, -1.25, y, 1.7, seed, y === 1.15 ? STOCK_GAP : 0);
    waresShelf(back, M, 1.25, y, 1.7, seed + 5);
    for (const x of [-1.25, 1.25]) {
      boards.push(new Box3(new Vec3(x - 0.85, y, -hz), new Vec3(x + 0.85, y + 0.04, -hz + 0.3)));
      for (const sx of [-1, 1]) {
        const at = x + sx * 0.75;
        boards.push(new Box3(new Vec3(at - 0.02, y - 0.18, -hz), new Vec3(at + 0.02, y, -hz + 0.24)));
      }
    }
  }
  shopSign(back, M, 2.75);
  // (each wall lantern on a scrolled bracket, its roof and ring: shopArms.ts)
  const onBracket = bracketLantern(M);
  for (const sx of [-1, 1]) lantern(back, M, sx * 2.6, 2.6, 0, 0, 1, { ...LANTERN, intensity: 6 }, onBracket);
  // --- the counter across the back, Odo behind it: his scale, his ledger, a candle, a tray of stones ---
  const cz = -hz + 1.55, cw = 4.2;
  box(g, cw, 1.0, 0.6, 0, 0, cz, M.panel);
  box(g, cw + 0.1, 0.06, 0.7, 0, 1.0, cz, oiledWood());
  for (let x = -cw / 2 + 0.3; x < cw / 2; x += 0.7) box(g, 0.05, 0.9, 0.04, x, 0.06, cz + 0.31, M.timber);
  // (raised panels between its posts, a plinth at its foot and a moulding under its top)
  for (let x = -cw / 2 + 0.65; x < cw / 2 - 0.3; x += 0.7) {
    box(g, 0.56, 0.62, 0.02, x, 0.2, cz + 0.305, M.oak);
    box(g, 0.48, 0.54, 0.012, x, 0.24, cz + 0.318, M.panel);
  }
  box(g, cw + 0.04, 0.08, 0.64, 0, 0, cz, M.timber);
  box(g, cw + 0.06, 0.03, 0.66, 0, 0.97, cz, M.timber);
  for (let x = -cw / 2 + 0.3; x <= cw / 2 - 0.3 + 1e-6; x += 0.6) b.obstacles.push({ x, z: cz, r: 0.38, h: 1.06 });
  // (his scale at his right hand, his ledger at his left, both within his reach)
  const ox = 0.1, oz = -hz + 0.85;
  const weighing = scale(g, M, ox - 0.55, 1.06, cz - 0.15);
  const ledger = ledgerBook(g, M, ox + 0.3, 1.06, cz - 0.2, Math.PI - 0.15, 0.4);
  drum(g, 0.06, 0.07, 0.02, 1.5, 1.06, cz - 0.1, M.brass, 10);
  candle(g, M, 1.5, 1.08, cz - 0.1, 0.18, CANDLE);
  // (the tray of stones beyond the scale's far pan, on the counter's top: behind its near pan, his hand reaching to it
  // went under the pan. A wooden bowl sunk in the counter hid them over its lip from the hero at the counter)
  const [bx, bz] = [ox - 1.05, cz - 0.05];
  const tray = gemTray();
  tray.position.set(bx, 1.06, bz);
  g.add(tray);
  // (the first gem the one he takes up to look over: he holds a copy of his own, so it stays on the tray; shrunk as
  // he held it, on a geometry his clone shared, its draw was left naming a mesh a portrait of him disposed. Each kept
  // apart, a draw as each was: the lab hides them one by one, and his reach is the first's place)
  const gems = TRAY_STONES.map(([cut, colour, size, angle, out, turn], i) => {
    const gem = new Mesh(gemGeometry(cut, size, colour, 40 + i), gemMats.of(colour));
    // (its table up, its point sunk a little into the velvet's pile, a cabochon's flat back on it)
    const sink = UNDER_GIRDLE[cut] > 0 ? INTO_PILE : 0;
    const x = Math.sin(angle) * out, z = Math.cos(angle) * out;
    gem.position.set(bx + x, 1.06 + TRAY_FLOOR + UNDER_GIRDLE[cut] * size - sink, bz + z);
    gem.rotation.set(0, turn, 0);
    keepApart(gem);
    g.add(gem);
    return gem;
  });
  // --- what Odo handles behind his counter (entities/models/odoLife.ts): jars on a crate to stock the shelf with, a
  // feather duster in a pot at the counter's end, a dagger on the counter to look over ---
  const top = 1.06, near = cz - 0.35;
  const [kx, kz] = [-2.5, -hz + 0.45];
  crate(g, M, kx, 0, kz, 0.56, 0.42, 0.46, 0.05);
  crate(g, M, kx, 0.42, kz, 0.5, 0.38, 0.42, -0.08);
  b.obstacles.push({ x: kx, z: kz, r: 0.36, h: 0.8 });
  // (a jar held round its belly from the side: his left hand's palm against it, its belly's widest before his palm's
  // middle, his fingers round its front curled only as far as its round. Laid out in his frame, the jar came on the
  // back of his hand, and nearer it into his palm, from the lab: set in his hand's own frame, `JAR_HOLD`. Held from
  // above by its neck, his wrist rode high before his shoulder and his forearm crossed his chest, from the lab; with
  // its foot 0.16 under his wrist, his palm's lower half went into its shoulder, from play: "looks terrible and wrong")
  // (his fingers level before him, his palm to his right against the jar's side: the jar's axis then runs across his
  // palm, as `wrapRound` wraps round it; its place in his hand is set as he's built, by his hand's size)
  const jarHand = handTurn(V3(0, 0, 1), V3(-1, 0, 0), new Quat());
  const jarGrip = { pos: new Vec3(), turn: jarHand.clone().invert() };
  // (in the order he takes them, each stepped up to: the third stays on the crate, and none stands on the side of the
  // one he takes where his hand goes round it. Reached for from one spot, the far one first, his hand went through the
  // near ones, from play: "fingers through the glass")
  const jars = ([[-2.68, 0.12], [-2.32, -0.1], [-2.68, -0.17]] as const).map(([x, dz], i) => {
    const mesh = new Mesh(jarGeo(), new LitMaterial({ color: [0x6a2a14, 0x8a6a2a, 0x2a5a3a][i], roughness: 0.6 }));
    mesh.castShadow = true;
    dressJar(mesh, M);
    return thing(g, mesh, V3(x, 0.8, kz + dz), new Quat(), jarGrip, new Quat(), 0.45);
  });
  // (the shelf's bare places, on the lowest shelf's left end over the crate's side of the counter)
  const slots = [0, 1].map((n) => V3(-1.25 - 1.7 / 2 + 0.18 + n * 0.16, 1.19, -hz + 0.15));
  // (a duster held as a hand is shaken, its thumb up the handle: its foot 0.1 under his fist)
  crock(g, 1.95, top, near + 0.18);
  const dusterGrip = gripOf(V3(0, -0.1, 1), V3(1, 0, 0), V3(0.03, -0.1, 0.05), new Quat());
  const theDuster = thing(g, duster(M), V3(1.95, top + 0.03, near + 0.18), yawQ(0.4), dusterGrip, LAID, 1.3);
  // (a dagger held in his fist, palm down, the blade out from his thumb along his left)
  const daggerGrip = gripOf(V3(0, -0.2, 1), V3(0, -1, 0), V3(-0.055, -0.035, 0.05), LAID);
  const theDagger = thing(g, dagger(M, steel), V3(0.92, top + 0.012, near + 0.18), LAID, daggerGrip, LAID, 1.3);
  const plan: OdoShop = {
    counter: { top, near, far: cz + 0.35, front: V3(0, 0, cz + 1.0) },
    desk: { x: ox, z: oz, yaw: 0 },
    // (the top of the coins on the scale's near pan, as the scale reports it: worked out here, it was the other pan's
    // drop, 3 cm under the pan's floor)
    pan: weighing.coin,
    scale: weighing.parts,
    gem: { obj: gems[0], at: gems[0].position.clone() },
    bowl: { at: tray.position.clone(), r: TRAY_R, floor: TRAY_FLOOR },
    ledger: ledger.page,
    book: ledger.book,
    // (where he stocks from, beside the crate: he steps up to each jar from there)
    stock: { stand: { x: -2.05, z: oz - 0.1, yaw: Math.PI }, jars, slots, hold: JAR_HOLD },
    aisle: -hz + 0.72,
    dust: {
      duster: theDuster, take: { x: 2.02, z: oz, yaw: 0 },
      // (both sides' shelves, his right's and then his left's)
      spots: [1.85, 1.25, 0.65, -0.65, -1.25, -1.85].map((x) => ({ x, z: -hz + 0.76, yaw: Math.PI })),
      front: -hz + 0.3, rows: [2.2, 1.75, 1.3], boards,
    },
    blade: { dagger: theDagger, stand: { x: 0.92, z: oz, yaw: 0 } },
  };
  // (Odo, stood once the heroes' heads and hands are made; told who is in his shop, each a customer: the hero, and any
  // partner shown in it)
  let odo: Odo | undefined;
  const customers: Vec3[] = [], spots = [V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)];
  const odoAt = new Vec3(), dust = new Vec3();
  b.updaters.push((dt, t) => {
    if (!odo) return;
    customers.length = 0;
    for (const p of new Set([G.player, ...G.players])) {
      if (!p || (p !== G.player && p.away) || customers.length >= spots.length) continue;
      customers.push(g.worldToLocal(spots[customers.length].copy(p.pos)));
    }
    const far = !!G.camera && G.camera.position.distanceTo(odo.root.getWorldPosition(odoAt)) > ODO_FAR;
    odo.update(dt, { customers, trading: odoTrading(), t }, far);
    // (the dust his duster raises off the shelves)
    const brushed = odo.life.doing.dusting;
    if (brushed && Math.random() < dt * 9) {
      g.localToWorld(dust.copy(brushed));
      particles.glow.spawn({
        x: dust.x + rand(-0.06, 0.06), y: dust.y + rand(-0.03, 0.05), z: dust.z + rand(-0.06, 0.06),
        vx: rand(-0.08, 0.08), vy: rand(0, 0.06), vz: rand(-0.02, 0.1),
        life: rand(1.5, 3), size: rand(0.008, 0.016), sizeEnd: 0.004,
        color: col(0xe8d0b0, 0.5), colorEnd: col(0xc0a080, 0.05), gravity: -0.01, drag: 0.8,
      });
    }
  });
  // --- the west wall: the weapon rack, a lantern over it; crates by the front ---
  const west = onWall(g, id, 'west');
  armsRack(g, west, M, A, 0.2);
  lantern(west, M, 0.2, 2.45, 0, 0, 1, { ...LANTERN, intensity: 5.5 }, onBracket);
  for (const z of [-0.9, 0, 0.9]) b.obstacles.push({ x: -hx + 0.3, z, r: 0.35, h: 1.4 });
  lantern(west, M, -(hz - 0.5), 2.3, 0, 0, 1, LANTERN, onBracket);
  // --- the east wall: the hearth, shields over by the back, the armour stand ---
  hearth(g, M, new Vec3(hx, 0, 1.1), -Math.PI / 2, high, b.updaters, b.obstacles);
  const east = onWall(g, id, 'east');
  eastShields(g, east, M, A);
  lantern(east, M, -1.5, 2.6, 0, 0, 1, { ...LANTERN, intensity: 5 }, onBracket);
  lantern(east, M, hz - 0.5, 2.3, 0, 0, 1, LANTERN, onBracket);
  armourStand(g, M, A, hx - 0.9, -0.75, -Math.PI / 2 - 0.4);
  b.obstacles.push({ x: hx - 0.9, z: -0.75, r: 0.35, h: 1.6 });
  // --- the floor: a rug, a display table of helms and rings, a strongbox, crates and barrels by the door ---
  rug(g, M, 0, 0.9, 3.0, 2.0, ['#3a1a2a', '#c09a50', '#1e3a2a'], 59);
  const [tx, tz] = [-1.6, 1.4];
  displayTable(g, M, A, steel, gemMats, tx, tz);
  // (the shop's goods round its walls and corners, and its two showpieces: merchantWares.ts)
  dressWares(g, M, A, steel, V3(-1.75, top, cz), b.obstacles, b.sides[1].group);
  b.obstacles.push({ x: tx, z: tz, r: 0.52, h: 0.8 });
  // (a strongbox of oak boards bound in iron, a padlock on its hasp: shopArms.ts)
  const chest = strongbox(M, A, 0.8, 0.5, 0.5);
  chest.name = 'strongbox';
  chest.position.set(1.7, 0, 2.0);
  chest.rotation.y = -0.2;
  g.add(chest);
  settle(chest);
  b.obstacles.push({ x: 1.7, z: 2.0, r: 0.45, h: 0.5 });
  for (const [x, z, s] of [[-hx + 0.5, hz - 0.6, 0.6], [-hx + 0.5, hz - 1.25, 0.5], [-hx + 0.5, hz - 0.6, 0.45]] as const) {
    crate(g, M, x, z === hz - 0.6 && s < 0.5 ? 0.6 : 0, z, s, s, s, s * 2);
  }
  b.obstacles.push({ x: -hx + 0.5, z: hz - 0.9, r: 0.55, h: 1.0 });
  barrel(g, M, hx - 0.5, 0, hz - 0.5);
  barrel(g, M, hx - 1.15, 0, hz - 0.45);
  b.obstacles.push({ x: hx - 0.8, z: hz - 0.5, r: 0.6, h: 0.8 });
  // (over the rug, short of the counter: over it, from above it hid Odo; centred under the cross beam there and hung
  // from it, as the library's is: between two beams, 0.2 over the ceiling's height, its wheel and candles ran into
  // the one at -0.5, `lab houses`)
  chandelier(g, M, -0.5, high, 1.5, high - CROSS_UNDER);
  return finish(id, b, {
    *seatFolk() {
      if (odo) return;
      odo = yield* odoSteps(plan);
      g.add(odo.root);
    },
    odo: () => odo,
  });
}
