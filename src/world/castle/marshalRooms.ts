// The Marshal's own three rooms at the end of the second floor (data/castleHigh.ts), kept ready for her since she rode out:
// her bedchamber, her bed turned down, its hearth lit every evening, her letters unopened; her wardrobe, her parade harness
// on its stand; and her bath, the water carried up every seventh day all the same.
// (The frame is highWatch.ts'.)
import { HIGH_CEILING, HIGH_ROOMS } from '../../data/castleHigh';
import { Color, Vec3, type LitMaterial, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { brazier } from './armouryPieces';
import { bookPile, openBook } from './bound';
import { rack } from './casework';
import { greatBed, letters, washing, windowSeat } from './chamberPieces';
import { boots, cloakPegs, hat } from './clothing';
import { bathCanopy, dressingBench, longGlass } from './comforts';
import { arras } from './curtains';
import { foldShade, inFolds, shadedIn } from './drapery';
import { chair, chest, press, roundTable, settle, stool, table } from './furniture';
import { tapestry } from './hangings';
import { breast, fireplace } from './keepFire';
import { board, fine, framed, frieze, turned } from './joinery';
import type { FloorShell } from './keep';
import { add, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { unlit } from './ridersRooms';
import { foldingScreen } from './roomPieces';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { bucket, coopered } from './stores';
import { paradeHarness } from './suits';
import { cloakRail, dressingTable } from './wardrobe';
import { basket, candelabrum, casket, chamberstick, CUP, FLASK, jug, vessel } from './wares';
import { foldedUp, HUNG_LINEN, overARail } from './woollens';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** her hearth along the east wall (z), how wide it is, and her bed's middle (x) (m) */
export const HER_HEARTH = { z: 6.85, wide: 1.5 };
const BED = 11.1;

/** Her bedchamber. */
export function bedchamber(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = HIGH_ROOMS.chamber;
  const { z: fire, wide } = HER_HEARTH;
  // --- her hearth, lit every evening, her chair and her boots by it, her cloak hung to warm ---
  fireplace(yard, "the Marshal's hearth", east, fire, WEST, wide, unlit(), 0, 'hers');
  breast(shell.sides.east, fire, wide, HIGH_CEILING, mats);
  passed(yard, 'hearth rug', east - 1.75, fire, EAST, (node) => rug(node, mats, 0, 0, 2.2, 1.5, 'madder'));
  passed(yard, 'her chair', east - 2.35, fire - 0.75, 0.95, (node) => chair(node, mats, 0, 0, NORTH, mats.crimson));
  stood(yard, 'her boots', east - 0.6, fire - 1.3, WEST, (node) => boots(node, mats, 0, 0, 0.4), { one: true });
  stood(yard, 'her cloak', east - 0.85, fire - 2.15, WEST - 0.2, cloakRail);
  // --- her bed, its head to the south wall, and what she'd want on rising ---
  stood(yard, "the Marshal's bed", BED, south - 1.22, NORTH, (node) => greatBed(node, mats));
  stood(yard, 'her chest', BED, south - 2.72, NORTH, (node) => chest(node, mats, 0, 0, 1.15));
  stood(yard, 'bedside table', BED + 1.42, south - 0.36, 0, (node) => {
    table(node, mats, 0.55, 0.5, 0.62);
    bookPile(node, mats, -0.08, 0.62, 0, 2, 5);
    chamberstick(node, mats, 0.17, 0.62, 0.08, 0.14);
  });
  for (const [side, kind] of [[-1, 'indigo'], [1, 'madder']] as const) {
    passed(yard, "the bed's rug", BED + side * 1.55, south - 1.75, EAST, (node) => rug(node, mats, 0, 0, 2.0, 1.1, kind));
  }
  // --- by the door her letters, under the stag; the table she dressed at across from her bed ---
  stood(yard, 'her table', west + 0.5, 5.55, EAST, (node) => {
    table(node, mats, 1.3, 0.65, 0.82);
    letters(node, mats, 0.82);
  });
  hungOn(shell.inner.between, 'the arras of the stag', west, 5.45, EAST, 0, mats, (node) => arras(node, mats, 2.5, mats.stag));
  stood(yard, 'her press', 8.05, north, SOUTH, (node) => press(node, mats, 1.7, 2.3));
  stood(yard, 'her dressing table', 12.65, north, SOUTH, dressingTable);
  passed(yard, 'the middle carpet', 10.4, 6.4, 0, (node) => rug(node, mats, 0, 0, 3.2, 2.2, 'indigo'));
  // --- where she sat with whoever came, a book open on it still ---
  stood(yard, "the callers' settle", west, 10.75, EAST, (node) => settle(node, mats, 1.7, mats.crimson));
  stood(yard, "the callers' table", west + 0.62, 9.3, 0, (node) => {
    roundTable(node, mats, 0.46, 0.7);
    openBook(node, mats, 0.34, 0.24, -0.06, 0.7, 0.06, 0.4);
    chamberstick(node, mats, 0.2, 0.7, -0.2, 0.13);
    vessel(node, CUP, 0.27, 0.7, 0.12, mats.gold, 14);
  }, { one: true });
  stood(yard, 'window seat', 8.7, south, NORTH, (node) => windowSeat(node, mats, mats.velvet));
  stood(yard, 'candelabrum', 13.95, north + 0.55, 0.5, candelabrum, { one: true });
}

/** A gown on its own stand: a turned post, a yoke for the shoulders, a full skirt to the floor, a girdle. */
function gown(node: Node, mats: CastleMats, cloth: LitMaterial, trimmed: LitMaterial): void {
  vessel(node, [[0, 0], [0.2, 0], [0.205, 0.03], [0.09, 0.06], [0.035, 0.1], [0, 0.1]], 0, 0, 0, mats.timber, 16);
  pole(node, V(0, 0.08, 0), V(0, 1.52, 0), 0.022, mats.timber, 8);
  turned(node, 'finial', 0.045, 0.16, 0, 1.5, 0, mats.gold, 10);
  const line: [number, number][] = [[0.37, 0.1], [0.345, 0.3], [0.29, 0.6], [0.215, 0.86], [0.145, 1.02], [0.15, 1.1], [0.175, 1.24], [0.18, 1.33], [0.13, 1.41], [0.06, 1.45]];
  const skirt = shapes.lathe(line.map(([r, y]) => ({ x: r, y })) as never, 66);
  const { position } = skirt.attributes;
  for (let k = 0; k < position.count; k++) {
    const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
    const angle = Math.atan2(z, x);
    // (gathered at the waist, its folds opening to the hem; flat front to back over the shoulders)
    const fold = 1 + 0.085 * Math.max(0, 1 - y / 1.0) * Math.cos(angle * 11 + Math.sin(angle * 3));
    const flat = y > 1.02 ? 0.68 : 0.68 + 0.26 * (1 - y / 1.02);
    position.setXYZ(k, x * fold, y, z * fold * flat);
  }
  skirt.computeVertexNormals();
  const { material, dye = new Color(0xffffff) } = inFolds(mats, cloth);
  skirt.setAttribute('color', shadedIn(dye, Array.from({ length: position.count }, (_, k) => {
    const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
    const angle = Math.atan2(z, x);
    return y > 1.02 ? 0.94 : foldShade(Math.cos(angle * 11 + Math.sin(angle * 3)), Math.min(1, (1.02 - y) * 1.6));
  })));
  add(node, skirt, material);
  const girdle = fine(add(node, shapes.torus(0.15, 0.014, 6, 30).rotateX(Math.PI / 2), trimmed, 0, 1.03, 0));
  girdle.scale.z = 0.72;
  for (const side of [-1, 1]) {
    const sleeve = framed(node, side * 0.17, 1.3, 0);
    sleeve.rotation.z = side * 0.2;
    add(sleeve, shapes.cylinder(0.055, 0.115, 0.6, 14, 1, true), cloth, side * 0.03, -0.29, 0).scale.z = 0.66;
    fine(add(sleeve, shapes.torus(0.115, 0.011, 5, 18).rotateX(Math.PI / 2), trimmed, side * 0.03, -0.585, 0)).scale.z = 0.66;
  }
}

/** Her wardrobe. */
export function wardrobeRoom(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = HIGH_ROOMS.wardrobe;
  for (const x of [0.8, 2.8, 4.8]) stood(yard, 'her presses', x, north, SOUTH, (node) => press(node, mats, 1.85, 2.4));
  // (the gaps between them filled, or a strip of lit wall stood up in each)
  for (const x of [1.8, 3.8]) stood(yard, "the presses' pilaster", x, north, SOUTH, (node) => {
    board(node, 0.26, 2.33, 0.42, 0, 0, 0.21, mats.timber);
    frieze(node, mats, 'vine', 1.5, 0.1, 0, 1.25, 0.42).rotation.z = Math.PI / 2;
  });
  passed(yard, 'the long carpet', 2.85, 8.2, 0, (node) => rug(node, mats, 0, 0, 4.6, 2.3, 'indigo'));
  // --- her parade harness and what she wore to the hall, on their stands ---
  stood(yard, 'her parade harness', east - 0.62, 5.35, WEST + 0.25, (node) => paradeHarness(node, mats), { one: true });
  stood(yard, 'the blue gown', west + 0.62, 5.0, EAST, (node) => gown(node, mats, mats.velvet, mats.gold), { one: true });
  stood(yard, 'the red gown', west + 0.62, 6.15, EAST - 0.2, (node) => gown(node, mats, mats.crimson, mats.gold), { one: true });
  // --- the table her clothes are kept at: a cloak across it, thread and shears, her hats over it ---
  stood(yard, 'the mending table', 2.9, south - 0.52, NORTH, (node) => {
    table(node, mats, 2.1, 0.78, 0.8);
    foldedUp(node, mats, 'blue', 0.86, 0.6, 0.05, 2, -0.45, 0.8, 0, 0.08);
    casket(node, mats, 0.26, 0.12, 0.18, 0.36, 0.8, -0.14, 0.2);
    for (let k = 0; k < 4; k++) {
      const [x, z] = [0.62 + (k % 2) * 0.09, 0.08 + Math.floor(k / 2) * 0.09];
      fine(add(node, shapes.cylinder(0.024, 0.024, 0.05, 10), k === 1 ? mats.madder : k === 2 ? mats.ochre : mats.blue, x, 0.825, z));
      for (const y of [0.8, 0.848]) fine(add(node, shapes.cylinder(0.03, 0.03, 0.006, 10), mats.planks, x, y, z));
    }
    chamberstick(node, mats, 0.88, 0.8, -0.2, 0.13);
  });
  // --- in the middle of it all: her long glass, a bench before it ---
  stood(yard, 'her long glass', 4.35, 8.75, WEST + 0.35, (node) => longGlass(node, mats), { one: true });
  stood(yard, 'her dressing bench', 2.35, 8.1, EAST, (node) => dressingBench(node, mats, 1.25, mats.crimson));
  passed(yard, "the mender's stool", 2.75, south - 1.3, 0, (node) => stool(node, mats, 0, 0));
  hungOn(shell.inner.between, 'her cloaks', west, 10.35, EAST, 0, mats, (node) => cloakPegs(node, mats, 1.8, 1.92, [mats.blue, mats.crimson, null, mats.leather]));
  stood(yard, 'her saddle chest', west + 0.45, 10.4, EAST, (node) => chest(node, mats, 0, 0, 1.2));
  stood(yard, 'the hat shelf', east, 10.6, WEST, (node) => rack(node, mats, 1.7, 0.44, [0.12, 0.62, 1.12, 1.62], (y, shelf) => {
    if (shelf === 0) for (const x of [-0.5, 0.02, 0.52]) boots(framed(node, 0, y, 0), mats, x, 0.2, 0.3);
    else if (shelf === 3) for (const [k, x] of [-0.48, 0.05, 0.54].entries()) hat(framed(node, x, 0, 0.24), mats, [mats.blue, mats.madder, mats.leather][k], y);
    else for (let k = 0; k < 3; k++) foldedUp(node, mats, (['blue', 'linen', 'red'] as const)[(k + shelf) % 3], 0.4, 0.32, 0.13, 3, (k - 1) * 0.52, y, 0.23, 0);
  }));
  hungOn(shell.inner.between, 'the tapestry of the tree', east, 5.35, WEST, 0, mats, (node) => tapestry(node, mats, 0, 3.4, 2.0, 1.45, 'tree'));
}

/** Two steps to the bath, their back at z = 0: treads on two sides sawn to them, a riser set back under each. */
function bathSteps(node: Node, mats: CastleMats): void {
  const [wide, thick, rise] = [0.7, 0.03, 0.17];
  for (const [step, deep] of [[0, 0.46], [1, 0.24]] as const) {
    const y = step * rise;
    for (const side of [-1, 1]) board(node, 0.034, rise - thick, deep - 0.03, side * (wide / 2 - 0.05), y, (deep - 0.03) / 2, mats.timber, { ease: 0.008 });
    fine(board(node, wide - 0.12, rise - thick - 0.03, 0.018, 0, y + 0.03, deep - 0.06, mats.timber, { ease: 0.004 }));
    board(node, wide, thick, deep, 0, y + rise - thick, deep / 2, mats.planks, { ease: 0.01 });
  }
}

/** A bath coopered like a cask and lined with linen, water in it, a step to it and a tray across. */
function tub(node: Node, mats: CastleMats): void {
  const [half, high] = [0.62, 0.68];
  const bath = framed(node, 0, 0, 0);
  bath.scale.x = 1.5;
  coopered(bath, mats, [[half * 0.9, 0], [half * 0.96, high * 0.5], [half, high]], 0, 0, 0,
    { staves: 26, hoops: [0.1, 0.34, 0.58], broad: 0.045, wood: mats.planks, iron: mats.gold, thick: 0.03 });
  // (no lower than its staves are lined, or the floor showed between)
  add(bath, shapes.circle(half * 0.95, 34).rotateX(-Math.PI / 2), mats.pool, 0, high - 0.09, 0);
  // (the roses' petals strewn on it: bare, it was a flat blue lid)
  for (let k = 0; k < 15; k++) {
    const [angle, out] = [k * 2.4, half * 0.82 * Math.sqrt((k + 0.6) / 15)];
    const petal = fine(add(bath, shapes.sphere(0.03, 8, 5).scale(0.75, 0.2, 1.05), k % 3 ? mats.crimson : mats.page, Math.cos(angle) * out, high - 0.086, Math.sin(angle) * out));
    petal.rotation.set(0.12 * Math.sin(k * 3), k * 1.7, 0.1);
  }
  // (its linen, hung over the rim in shallow scallops)
  const lining = shapes.cylinder(half + 0.02, half + 0.035, 0.17, 72, 1, true);
  const { position } = lining.attributes;
  for (let k = 0; k < position.count; k++) {
    const angle = Math.atan2(position.getZ(k), position.getX(k));
    if (position.getY(k) < 0) position.setY(k, position.getY(k) - 0.032 * Math.cos(angle * 12));
  }
  lining.computeVertexNormals();
  add(bath, lining, mats.canvas, 0, high - 0.065, 0);
  add(bath, shapes.torus(half - 0.005, 0.03, 7, 48).rotateX(Math.PI / 2), mats.canvas, 0, high + 0.012, 0);
  bathSteps(framed(node, 0.1, 0, half + 0.03), mats);
  const tray = framed(node, -0.42, high + 0.042, 0);
  board(tray, 0.3, 0.024, half * 2 + 0.16, 0, 0, 0, mats.timber);
  vessel(tray, FLASK.map(([r, y]) => [r * 0.8, y * 0.8] as const), 0.02, 0.024, -0.2, mats.glazed, 14);
  vessel(tray, [[0, 0], [0.05, 0], [0.066, 0.03], [0.06, 0.03], [0.044, 0.01], [0, 0.01]], 0, 0.024, 0.02, mats.pewter, 16);
  fine(add(tray, shapes.sphere(0.036, 10, 7), mats.page, 0, 0.05, 0.02)).scale.y = 0.6;
  chamberstick(tray, mats, 0, 0.024, 0.24, 0.11);
}

/** The great can the water's heated in, on its trivet: copper, lidded, a tap at its foot. */
function copper(node: Node, mats: CastleMats): void {
  for (let k = 0; k < 3; k++) {
    const angle = (k * TAU) / 3 + 0.5;
    pole(node, V(Math.cos(angle) * 0.3, 0, Math.sin(angle) * 0.3), V(Math.cos(angle) * 0.24, 0.4, Math.sin(angle) * 0.24), 0.02, mats.iron, 7);
  }
  add(node, shapes.torus(0.25, 0.018, 6, 26).rotateX(Math.PI / 2), mats.iron, 0, 0.4, 0);
  vessel(node, [[0, 0.42], [0.22, 0.42], [0.285, 0.48], [0.3, 0.62], [0.29, 0.92], [0.2, 1.06], [0.19, 1.12], [0.21, 1.14], [0.17, 1.17], [0.06, 1.23], [0, 1.24]], 0, 0, 0, mats.copper, 28);
  turned(node, 'knob', 0.034, 0.07, 0, 1.23, 0, mats.gold, 10);
  for (const y of [0.56, 0.9]) fine(add(node, shapes.torus(0.302, 0.009, 5, 30).rotateX(Math.PI / 2), mats.copper, 0, y, 0));
  for (const side of [-1, 1]) fine(add(node, shapes.torus(0.07, 0.013, 6, 16), mats.iron, side * 0.32, 0.78, 0)).rotation.y = Math.PI / 2;
  const tap = framed(node, 0, 0.54, 0.29);
  fine(add(tap, shapes.cylinder(0.02, 0.024, 0.12, 9).rotateX(Math.PI / 2), mats.gold, 0, 0, 0.05));
  fine(add(tap, shapes.cylinder(0.014, 0.018, 0.06, 8), mats.gold, 0, -0.025, 0.1));
  fine(board(tap, 0.07, 0.014, 0.014, 0, 0.024, 0.07, mats.gold, { ease: 0.004 }));
}

/** Her bath. */
export function bathRoom(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = HIGH_ROOMS.bath;
  const [x, z] = [-3.45, 7.0];
  for (const [dx, dz] of [[0, 1.35], [0, -1.15]] as const) passed(yard, 'the bath mat', x + dx, z + dz, 0, (node) => rushMat(node, mats, 2.3, 0.8));
  stood(yard, "the Marshal's bath", x, z, 0, tub);
  // (a tester over it, its curtains drawn back)
  bathCanopy(framed(shell.ceiling, x, HIGH_CEILING, z), mats, 2.5, 1.86, 0.72, HIGH_CEILING - 0.05, mats.canvas);
  hungOn(shell.inner.between, 'the tapestry of the hills', -3.7, north, SOUTH, 0, mats, (node) => tapestry(node, mats, 0, 3.4, 2.3, 1.5, 'hills'));
  passed(yard, "the bath's rug", -3.3, 10.35, 0, (node) => rug(node, mats, 0, 0, 2.6, 1.1, 'madder'));
  // --- the water: a copper by the coals, pails, a jug to pour with ---
  stood(yard, 'the copper', west + 0.65, north + 0.65, 0.7, copper, { one: true });
  stood(yard, 'brazier', west + 0.65, north + 1.75, 0, brazier, { one: true });
  stood(yard, 'the pails', west + 1.45, north + 0.4, 0, (node) => {
    bucket(node, mats, 0, 0, 0);
    bucket(node, mats, 0.42, 0, 0.1);
  });
  stood(yard, 'the washstand', -2.0, north + 0.34, SOUTH, (node) => {
    table(node, mats, 1.5, 0.55, 0.8);
    washing(node, mats, 0.8);
    jug(node, 0.5, 0.8, 0, mats.glazed, 0.5, 1.15);
  });
  // --- towels warming on a rail, more on their shelves; a screen from the draught, a bench by the window ---
  stood(yard, 'the towel rail', west + 0.75, 7.0, EAST, (node) => {
    for (const side of [-1, 1]) {
      turned(node, 'post', 0.03, 0.98, side * 0.52, 0.03, 0, mats.timber, 10);
      board(node, 0.05, 0.05, 0.42, side * 0.52, 0, 0, mats.timber);
    }
    pole(node, V(-0.55, 0.96, 0), V(0.55, 0.96, 0), 0.018, mats.timber, 8);
    overARail(node, mats.hungLinen, 0.96, 0, 0.02, { wide: 0.8, front: 0.66, back: 0.5, folds: 4, deep: 0.05, limp: 0.04, seed: 9, shaded: true, patch: HUNG_LINEN });
  });
  stood(yard, 'the towels', west, 9.75, EAST, (node) => rack(node, mats, 1.7, 0.44, [0.3, 0.8, 1.3], (y, shelf) => {
    for (let k = 0; k < 3; k++) foldedUp(node, mats, 'linen', 0.42, 0.32, 0.16 + ((k + shelf) % 2) * 0.06, 4, (k - 1) * 0.5, y, 0.23, 0);
  }));
  stood(yard, 'her screen', -2.7, 5.15, -0.5, (node) => foldingScreen(node, mats, mats.velvet));
  stood(yard, 'window seat', -3.3, south, NORTH, (node) => windowSeat(node, mats, mats.crimson));
  stood(yard, 'a stool of soaps', -1.35, 10.6, 0, (node) => {
    roundTable(node, mats, 0.34, 0.6);
    for (const [k, [dx, dz]] of ([[-0.12, 0.06], [0.1, 0.1], [0.02, -0.13]] as const).entries()) vessel(node, FLASK.map(([r, y]) => [r * (0.6 + k * 0.12), y * (0.6 + k * 0.12)] as const), dx, 0.6, dz, [mats.glazed, mats.madder, mats.copper][k], 14);
  }, { one: true });
  stood(yard, 'the linen basket', east - 0.5, south - 0.55, 0.2, (node) => basket(node, mats, 0, 0, 0, mats.canvas, 1.3), { one: true });
  stood(yard, 'candelabrum', -4.55, south - 0.6, 0.5, candelabrum, { one: true });
}
