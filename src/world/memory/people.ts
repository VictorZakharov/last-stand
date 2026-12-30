// The people of Odo's memory (world/memory/): the boy he was, his father the warden, the farmers who came out, and the
// Tollmen. Built as the castle's folk are (castle/folk.ts: a body on the heroes' rig in clothes of its own), in looks of
// their own. The Tollmen go hooded with their faces wrapped and the farmers far off are few faces shared, as a head
// costs more than all its body's clothes.
import { createKit } from '../../core/materials';
import { Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { heroDetail } from '../../entities/models/detail';
import { WARD_HEAD_DETAIL } from '../castle/folkFace';
import { bare, buildHand, poseHand } from '../../entities/models/hands';
import { handSkin } from '../castle/folkHead';
import { buildHumanoid, type Joints, type Proportions } from '../../entities/models/rig';
import { bodyOf, portraitSteps, type Body } from '../castle/folk';
import { Dress } from '../castle/dress';
import { dressMaterials } from '../castle/dressMaterials';
import { dressHead } from '../castle/headwear';
import { dressLimbs } from '../castle/limbwear';
import { readyLighter } from '../castle/lighter';
import { DARK, LINEN, MAIL, OAK_BROWN, PLATE, type Look } from '../castle/looks';
import { proportions, type Role } from '../castle/outfit';
import { portrait } from '../castle/portrait';
import { dressTrunk } from '../castle/tailoring';

/** One of them: a look, whose cut of clothes his are nearest (tailoring.ts), and how large his head is (a child's is
 *  large for him) and his `frame`'s own measures (a child's shoulders are narrow, his neck short). `wrapped`: hooded, a cloth over the face, of these two colours. */
export interface Remembered extends Look { cut: Role; crown?: number; frame?: Partial<Proportions>; wrapped?: readonly [hood: number, cloth: number] }

const TOLLMAN = { broad: 1.08, hem: 0.52, flare: 0.07, boots: DARK, belt: 0x1d1612, cut: 'carrier' } as const;

export const REMEMBERED = {
  boy: { cut: 'stablehand', head: { who: 'odo-boy', hair: 'short' }, tall: 0.67, crown: 1.38, broad: 0.82, frame: { shoulderW: 0.178, neckL: 0.05 }, tunic: 0x8a6238, hem: 0.66,
    flare: 0.05, sleeve: LINEN, hose: 0x54483a, boots: OAK_BROWN, belt: 0x4a2f1b, hat: { kind: 'hood', colour: 0xc9922c } },
  father: { cut: 'gateSergeant', head: { who: 'warrior-northman', hair: 'short' }, tall: 1.04, broad: 1.12, tunic: 0x3d5880, hem: 0.58,
    flare: 0.06, sleeve: MAIL, hose: 0x3b3a3c, boots: DARK, belt: 0x4a2f1b, hat: { kind: 'kettle', colour: PLATE } },
  // the farmers, sorted by where they stand in the line, the smith first
  smith: { cut: 'smith', head: { who: 'smith', hair: 'swept' }, tall: 1, woman: true, broad: 1.14, tunic: 0x7d3a2c, hem: 0.4,
    flare: 0.09, sleeve: LINEN, rolled: true, hose: 0x3d342b, boots: DARK, belt: DARK,
    over: { colour: 0x4e3320, wide: 0.9, hem: 0.46, bib: true }, hat: { kind: 'kerchief', colour: 0xa8432e } },
  ploughman: { cut: 'gardener', head: { who: 'gardener', hair: 'short' }, tall: 0.97, broad: 1.02, tunic: 0x5f7044, hem: 0.6, flare: 0.06,
    sleeve: LINEN, rolled: true, hose: 0x5a4a38, boots: OAK_BROWN, belt: 0x4a2f1b, hat: { kind: 'straw', colour: 0xb8965a } },
  goodwife: { cut: 'housekeeper', head: { who: 'housekeeper', hair: 'swept' }, tall: 0.93, woman: true, broad: 1.14, tunic: 0x5d4a78,
    hem: 0.1, flare: 0.17, sleeve: 0x5d4a78, hose: DARK, boots: DARK, belt: 0x4a2f1b, hat: { kind: 'cap', colour: 0xe0d8c6 },
    over: { colour: 0xd8cfb8, wide: 0.85, hem: 0.3, bib: true } },
  carter: { cut: 'quartermaster', head: { who: 'warrior-elder', hair: 'swept' }, tall: 1.02, broad: 1.16, tunic: 0x8f6f40, hem: 0.56,
    flare: 0.06, sleeve: 0x8f6f40, rolled: true, hose: 0x3b362f, boots: DARK, belt: DARK },
  shepherd: { cut: 'stablehand', head: { who: 'stablehand', hair: 'short' }, tall: 0.96, broad: 0.94, tunic: 0x3f6c74, hem: 0.66,
    flare: 0.05, sleeve: LINEN, hose: 0x5e4a33, boots: OAK_BROWN, belt: DARK, hat: { kind: 'hood', colour: 0x5d6b41 } },
  // the Tollmen, their captain first
  captain: { ...TOLLMAN, tall: 1.12, broad: 1.2, tunic: 0x2a1d1c, sleeve: MAIL, hose: 0x211c1b, cloak: 0x4a1a18, wrapped: [0x1f1716, 0x4a211c] },
  tollman: { ...TOLLMAN, tall: 1.02, tunic: 0x3a2c2a, sleeve: 0x2f2624, hose: 0x26211f, wrapped: [0x2b2220, 0x43241d] },
  tollmanGrey: { ...TOLLMAN, tall: 1.06, broad: 1.14, tunic: 0x33343a, sleeve: 0x2a2b30, hose: 0x232326, wrapped: [0x26272c, 0x3d2522] },
} as const satisfies Record<string, Remembered>;
export type RememberedId = keyof typeof REMEMBERED;

const detailNow = (): number => Math.min(heroDetail(), WARD_HEAD_DETAIL);

/** Their heads made off the page, those of them that have one. */
export async function readyRemembered(ids: readonly RememberedId[]): Promise<void> {
  const detail = detailNow();
  const heads = ids.map((id) => (REMEMBERED[id] as Remembered).head).filter((h) => !!h);
  await Promise.all([readyLighter(), ...heads.map((h) => portrait(h, detail))]);
}

/** One of them built, a piece a step (`readyRemembered` waited on first). `n`: which of several alike, for his idle. */
export function* rememberedSteps(id: RememberedId, n = 0): Generator<void | PromiseLike<unknown>, Body, undefined> {
  const look: Remembered = REMEMBERED[id];
  const kit = createKit(0xffc27a);
  const j = buildHumanoid({ skin: kit.std({ color: 0xffffff }) }, { ...proportions(look), ...look.frame }, true);
  const head = look.head ? (yield* portraitSteps(j, kit, look.head, detailNow())).head : null;
  const skin = look.head ? handSkin(kit, look.head.who) : kit.std({ color: 0x33241a, roughness: 0.7 });
  const size = look.crown ? 0.9 : look.woman ? 0.94 : 1.05;
  const L = buildHand(j.handL, 1, skin, skin, size, skin);
  yield;
  const R = buildHand(j.handR, -1, skin, skin, size, skin);
  for (const hand of [L, R]) { bare(hand, true); poseHand(hand, 0.45, 0.1); }
  yield;
  const dress = new Dress(j.root);
  dressTrunk(dress, j, look, look.cut);
  yield;
  dressLimbs(dress, j, look, look.head ? skin.color.getHex() : DARK);
  yield;
  if (head) dressHead(dress, j, head, look);
  if (look.wrapped) {
    hooded(dress, j.head, look.wrapped);
    raider(dress, j, look.wrapped[0], id === 'captain');
  }
  yield;
  yield* dress.hang(dressMaterials(), look.head ? undefined : `remembered ${id}`);
  j.root.scale.setScalar(look.tall);
  if (look.crown) j.head.scale.setScalar(look.crown);
  j.root.name = `remembered ${id}`;
  yield;
  return bodyOf(j, head, { L, R }, false, n, dress.hem);
}

/** A hood drawn well forward, dark inside it, and the cloth over his mouth and nose. */
function hooded(dress: Dress, at: Node, [hood, cloth]: readonly [number, number]): void {
  const bowl = shapes.lathe([[0.135, -0.09], [0.142, -0.02], [0.138, 0.07], [0.118, 0.15], [0.078, 0.21], [0.03, 0.245], [0, 0.25]]
    .map(([r, y]) => new Vec2(r, y)), 28, Math.PI * 0.2, Math.PI * 1.6);
  dress.add(bowl.scale(0.96, 1, 1.12).translate(0, 0.005, -0.012), hood, at);
  dress.add(shapes.sphere(1, 20, 14).scale(0.104, 0.15, 0.108).translate(0, 0.09, 0), 0x0c0908, at);
  dress.add(shapes.sphere(1, 20, 12).scale(0.111, 0.085, 0.124).rotateX(0.16).translate(0, 0.028, 0.008), cloth, at);
  dress.add(shapes.torus(0.112, 0.03, 8, 24).rotateX(Math.PI / 2 + 0.12).translate(0, -0.075, -0.004), hood, at);
}

const FUR = 0x54463a, STRAP = 0x3d2a1c, COIN = 0xb08a45;
/** What a Tollman wears over his coat: a mantle in rags, a pelt at the neck, a studded plate on the sword's shoulder,
 *  the strap he carries his takings on and the coins strung from it. The captain's pelt is the larger, his plates two. */
function raider(dress: Dress, j: Joints, hood: number, captain: boolean): void {
  const { chest } = j, folds = 26, rows = 3;
  const mantle = shapes.cylinder(0.12, 0.3, 0.34, folds, rows, true), { position } = mantle.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), a = Math.atan2(x, z), low = 0.5 - y / 0.34;
    const fold = 1 + 0.075 * low * Math.sin(a * 11) + 0.03 * Math.sin(a * 5 + 1);
    const rag = low > 0.95 ? 0.1 * Math.abs(Math.sin(a * 6.5)) * Math.abs(Math.sin(a * 2.3 + 0.7)) : 0;
    // (over the shoulders it's wide and falls; before and behind it lies near the body)
    position.setXYZ(i, x * fold * 1.02, y + rag + 0.17, z * fold * 0.8);
  }
  mantle.computeVertexNormals();
  dress.add(mantle, hood, chest);
  // the pelt: tufts lying over one another round the neck
  const tufts = captain ? 30 : 18, wide = captain ? 0.185 : 0.155;
  for (let k = 0; k < tufts; k++) {
    const a = k / tufts * Math.PI * 2 * 2, row = k % 2, jag = Math.sin(k * 7.7);
    dress.add(shapes.cone(0.05, captain ? 0.16 : 0.13, 4).rotateX(Math.PI - 0.95 - 0.2 * jag).translate(0, 0.29 - row * 0.035, wide + row * 0.025).rotateY(a + 0.1 * jag).scale(1.08, 1, 0.82),
      k % 3 ? FUR : 0x3b3129, chest);
  }
  for (const s of captain ? [-1, 1] : [-1]) {
    const shoulder = s < 0 ? j.shoulderR : j.shoulderL;
    for (const [n, y] of [0.045, 0.005, -0.035].entries())
      dress.add(shapes.sphere(0.112 + n * 0.006, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 0.9, 1.05).rotateZ(-s * 0.4).translate(s * 0.012 * n, y, 0), n % 2 ? 0x4c4d54 : 0x5d5f67, shoulder, 'metal');
    for (let k = 0; k < 6; k += 2) dress.add(shapes.cone(0.016, 0.045, 4).translate(0, 0.125, 0).rotateX((k - 2.5) * 0.42).rotateZ(-s * 0.75), 0x8b8d95, shoulder, 'metal');
  }
  // the strap across him, its buckle, its pouch, and the coins that are the Tollmen's sign
  dress.add(shapes.torus(0.18, 0.012, 4, 20).rotateX(Math.PI / 2).scale(1.32, 2.4, 0.84).rotateZ(0.75).translate(0, 0.03, 0), STRAP, chest);
  for (let k = 0; k < 7; k++) dress.add(shapes.cylinder(0.02, 0.02, 0.005, 6).rotateX(Math.PI / 2).translate(0.1 - k * 0.034, 0.02 - 0.024 * Math.sin((k + 0.5) / 7 * Math.PI) + 0.008 * (k % 2), 0.176), COIN, chest, 'metal');
  dress.add(shapes.roundedBox(0.1, 0.09, 0.05, 1, 0.014).translate(-0.13, 0, 0.12), STRAP, j.hips);
}
