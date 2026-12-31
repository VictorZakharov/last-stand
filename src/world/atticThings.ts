// What three generations put up the ladder and forgot, along the attic's eaves: the old wardens' gear by the hatch
// (their shields stacked on their rims, their spears against a rafter's post, a helm on its stand), then the hall's own
// cast-offs (trunks, sacks, cloth, a chair with three legs), older the further in he goes. The aisle under the ridge
// stays clear, and every piece stands on the boards or on another.
import { Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSE } from '../data/houses/attic';
import { LitMaterial, Mesh } from '../engine/api/index.ts';
import { barrel, box, drum, type Build } from './rooms';
import { armsMats, clothOf, helmOnStand, roundShield, sack, settle, clothBolt, spear, strongbox, type ShieldLook } from './shopArms';
import { stool } from './stool';

/** the wardens' colours: the wall's grey blue and the village's ochre */
const WARDEN: [number, number] = [0x3d5068, 0xb08a4a];
const SHIELDS: ShieldLook[] = [
  { r: 0.4, paint: 'quarters', colours: WARDEN }, { r: 0.37, paint: 'halves', colours: WARDEN, brassBoss: true },
  { r: 0.41, paint: 'quarters', colours: [0x5a2f28, 0xb08a4a] },
];

export function atticThings(room: Build): void {
  const { g, M, obstacles } = room, [half, deep] = HOUSE.half;
  const steel = new LitMaterial({ color: 0x8d9098, metalness: 0.8, roughness: 0.5 });
  const A = armsMats(M, steel);
  /** a piece stood at (x, z), turned, kept clear of by `r` */
  const stand = (thing: Node, name: string, x: number, z: number, turn: number, r: number, h: number, y = 0): Node => {
    thing.name = name;
    thing.position.set(x, y, z);
    thing.rotation.y = turn;
    g.add(thing);
    settle(thing);
    if (r) obstacles.push({ x, z, r, h });
    return thing;
  };
  // --- the wardens' corner, on the west side by the window ---
  const rack = new Node();
  // (each leant on the one behind it, the last on the wall's post: their rims on the boards)
  SHIELDS.forEach((look, k) => {
    const shield = new Node(), face = roundShield(A, look, 31 + k);
    face.position.y = look.r;
    shield.add(face);
    shield.position.set(0, 0.004, k * 0.1);
    shield.rotation.x = -0.2;
    rack.add(shield);
  });
  stand(rack, 'warden shields', -half + 0.3, deep - 1.15, Math.PI / 2, 0.42, 0.8);
  const spears = new Node();
  for (const [k, long] of [1.0, 0.94, 1.06].entries()) {
    const one = spear(A, long);
    one.position.set((k - 1) * 0.13, 0.03, 0.16 + k * 0.02);
    one.rotation.set(-0.16, 0, (k - 1) * 0.05);
    spears.add(one);
  }
  stand(spears, 'warden spears', -half + 0.22, deep - 2.05, Math.PI / 2, 0.24, 1.1);
  const helm = helmOnStand(M, A, clothOf(0x3d5068)), on = new Node();
  for (const [w, h, d, y] of [[0.62, 0.05, 0.44, 0.4]]) box(on, w, h, d, 0, y, 0, M.oak);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(on, 0.05, 0.4, 0.05, sx * 0.26, 0, sz * 0.17, M.timber);
  helm.stand.position.y = 0.45;
  on.add(helm.stand);
  if (!helm.helm.parent) helm.stand.add(helm.helm);
  stand(on, 'warden helm', -half + 0.52, deep - 2.95, Math.PI / 2 + 0.2, 0.4, 0.8);
  // --- the east side: trunks and what lies on them ---
  stand(strongbox(M, A, 0.92, 0.52, 0.52), 'attic trunk', half - 0.45, 0.95, -Math.PI / 2 + 0.08, 0.55, 0.55);
  const bolts = new Node();
  for (const [k, [r, colour]] of ([[0.095, 0x5d2d2a], [0.085, 0x3f5a4a], [0.08, 0x8b7446]] as const).entries()) {
    const bolt = clothBolt(clothOf(colour), M, r, 0.72 - k * 0.05);
    bolt.position.set(0, k < 2 ? r : 0.225, k < 2 ? (k - 0.5) * 0.2 : 0);
    bolts.add(bolt);
  }
  stand(bolts, 'attic cloth', half - 0.45, 0.95, -Math.PI / 2 + 0.16, 0, 0, 0.521);
  stand(strongbox(M, A, 0.7, 0.42, 0.44), 'attic trunk', half - 0.42, -0.55, -Math.PI / 2 - 0.2, 0.45, 0.45);
  for (const [x, z, r, seed] of [[half - 0.4, -1.45, 0.2, 5], [half - 0.78, -1.75, 0.18, 9], [half - 0.36, -1.98, 0.17, 12]]) {
    stand(sack(A, r, seed), 'attic sack', x, z, seed, r + 0.05, r * 2.4);
  }
  // --- the west side, further in ---
  const barrels = new Node();
  barrel(barrels, M, 0, 0, 0);
  barrel(barrels, M, 0.12, 0, -0.74);
  stand(barrels, 'attic barrels', -half + 0.5, 1.15, 0, 0.45, 0.95);
  obstacles.push({ x: -half + 0.62, z: 0.41, r: 0.42, h: 0.95 });
  // (a chair short of a leg, laid on its side where it was going to be mended)
  const chair = new Node();
  box(chair, 0.44, 0.04, 0.42, 0, 0.44, 0, M.oak);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1]]) box(chair, 0.045, 0.44, 0.045, sx * 0.19, 0, sz * 0.18, M.timber);
  for (const sx of [-1, 1]) box(chair, 0.045, 0.5, 0.045, sx * 0.19, 0.48, -0.19, M.timber);
  for (const y of [0.62, 0.8]) box(chair, 0.36, 0.09, 0.025, 0, y, -0.19, M.oak);
  const laid = new Node();
  chair.rotation.z = Math.PI / 2;
  chair.position.y = 0.2125;
  laid.add(chair);
  stand(laid, 'broken chair', -half + 1.15, -0.75, 0.5, 0.4, 0.45);
  // (rolled carpets, long along the wall)
  const carpets = new Node();
  for (const [k, [r, colour]] of ([[0.11, 0x4b2f34], [0.1, 0x2f4148], [0.09, 0x6c5a3a]] as const).entries()) {
    const roll = new Mesh(shapes.cylinder(r, r, 1.7 - k * 0.12, 18).rotateX(Math.PI / 2), clothOf(colour));
    roll.position.set(k < 2 ? (k - 0.5) * 0.22 : 0, k < 2 ? r : 0.28, k * 0.04);
    carpets.add(roll);
    drum(carpets, r + 0.004, r + 0.004, 0.02, roll.position.x, roll.position.y, 0.4, M.leather, 18).rotation.x = Math.PI / 2;
  }
  stand(carpets, 'rolled carpets', -half + 0.32, -1.75, 0.03, 0.3, 0.4);
  obstacles.push({ x: -half + 0.32, z: -2.3, r: 0.3, h: 0.4 }, { x: -half + 0.32, z: -1.2, r: 0.3, h: 0.4 });
  // (the stool he'll sit on, by the window, when it's all done)
  stool(g, M, -1.05, deep - 0.95, 0.46);
}
