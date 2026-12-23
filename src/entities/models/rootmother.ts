// The Rootmother (entities/rootmother.ts): a tree grown into a mother's shape in the arena's middle, its hollow stump
// twice a man's height to its broken rim. Out of the hollow rises a second trunk of wound roots, boughs for
// arms and a face in its bark, moss hanging down its back, a wide crown of boughs in bud; eight roots come down the
// stump and out over the floor. In the trunk's front, behind two doors of bark, her heart: the doors swing
// open and it beats bright through her weak-spot window (`AnimState.boss.weak`). Her joints and her pieces are
// sculpts/bosses/rootmother/. At rest her hands lie on the hollow's rim; she lifts them off it to act.
//
// Her actions
// are her arms' (`ActionState.hit` from the data): drawn back and driven down for the vines, a pod plucked from her
// hair and flung for the seeds, raised high as the thorns stir and brought down as they rise, pressed to the earth
// for an eruption. Killed, she sags back into her tree, her glows going out.
//
// A thrown branch: her right hand's root
// fingers grow together into a thorned branch held up before her, she snaps it off at the wrist and draws her arm
// back over her shoulder, then hurls it overhand, letting go as her arm comes over (`ActionState.hit`); both arms for
// a fan or a line. What flies is one of the branches kept in her model at no size (`userData.thrown`), so its look is
// warmed with hers, placed in the world by the throw's effect (entities/rootmother.ts `branchAt`).
//
// She never walks:
// she burrows (entities/rootBurrow.ts; from Kenneth: "it teleports, just going underground, roots going into the
// ground, and then it appears near you"). Each floor root is a joint at its knee, its +z along the root to where its
// foot meets the floor: driven down into the soil it's turned down about its knee and drawn in along its length
// (`bury.dive` 1), bursting out it's thrust out past its rest and settles back, gripping (`dive` under 0); her whole
// body goes under the floor by `bury.depth`, the floor hiding what's under it. Both are set by her burrow's effect on
// every game (`root.userData.bury`). Drawn in its crowd (models/crowd.ts): every change is a joint's place or a
// glow's strength, nothing hidden.
import { Color, DoubleSide, Quat, Vec2, Vec3 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { bark, grunge, moss, needles, pbrMaterialMaps, rootWood } from '../../core/textures';
import { ramp } from './rig';
import { Sculpt } from './shapes';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { hangCagePool } from './rootCage';
import { hangBurrowPool } from './rootBurrow';
import { plantedHands } from './sculpts/bosses/rootmother/planted';
import { NO_SIZE, rootmotherRig, WAIST_Y } from './sculpts/bosses/rootmother/rig';
import { built } from './steps';
import { FOES, ROOTMOTHER } from '../../data/foes/rootmother';
import type { AnimState, Model } from '../../types';

export { BRANCH_LENGTH, NO_SIZE } from './sculpts/bosses/rootmother/rig';

/** A floor root driven into the soil (`bury.dive` 1): how far it's turned down about its knee (rad) and what of its
 *  length is drawn in; and thrust out as it bursts out of the earth (`dive` -1): what of its length more. */
const DIVE = { down: 1.15, drawn: 0.4, thrust: 0.18 };
/** her body's size against what it was laid at, about her waist */
const BODY = 1.16;
/** how much deeper in her hollow she sits than her waist's joint is laid (m) */
const SUNK = 0.34;
/** her arms with her hands on the hollow's rim, and as she lifts them to act (`x` back, less than 0 forward, `z` out,
 *  `el` the elbow's bend, `hand` the wrist's, `yaw` and `roll` its turn to lay her palm on the rim; rad) */
const RESTING = { x: 0.2, y: -0.44, z: 0.77, el: -1.48, hand: 0.19, yaw: 0.56, roll: 0.36 };
const LIFTED = { x: -0.1, z: 0.35, el: -0.35, hand: -0.2 };
/** the lowest a lifted arm hangs (its shoulder's turn, rad): lower, her hand goes down through her stump */
const HANGS = -0.75;

/** Her rain's throws, each a share of its action (data/foes/rootmother.ts: the first as its warning ends, one every
 *  `rain.every` s after). */
function rainShares(): number[] {
  const rain = FOES.rootmother!.def.bossKit!.attacks!.rain, every = ROOTMOTHER.branch.rain.every;
  const length = rain.warn + rain.recover;
  return Array.from({ length: ROOTMOTHER.branch.rain.count }, (_, i) => (rain.warn + i * every) / length);
}

const _q = new Quat(), _x = new Vec3(1, 0, 0);

/** what undoes each map's mean colour (linear), so a surface is its vertices' */
const BARE = { bark: [44, 55, 74], wood: [4.6, 5.1, 5.5], needles: [2.9, 2.9, 3.7] } as const;

/** Her materials, by the names her pieces give them (sculpts/bosses/rootmother/pieces.ts), and the plain ones her cage
 *  and her burrow are in. */
function materialsOf(kit: ReturnType<typeof createKit>) {
  const own = { color: 0xffffff, vertexColors: true };
  const barks = pbrMaterialMaps(bark(), 1, 1.8);
  const earth = pbrMaterialMaps(grunge(), 2, 1);
  const fine = pbrMaterialMaps(rootWood(), 1, 1);
  // her stump, its colours in its vertex colours over the bark's relief (each map's own mean undone in its material's
  // colour, or the vertices' never show: `BARE`)
  const stump = kit.rim({
    ...own, color: new Color(...BARE.bark), roughness: 0.92, map: barks.map, normalMap: barks.normalMap,
    normalScale: new Vec2(1.4, 1.4),
  }, 0x90b070, 0.1);
  stump.userData.triplanar = 0.7;
  // her roots, her body, her crown: the bark's plates drawn out along each cord (its uv's: form/cords.ts)
  const wood = kit.rim({
    ...own, color: new Color(...BARE.wood), roughness: 0.86, map: fine.map, normalMap: fine.normalMap,
    normalScale: new Vec2(1.3, 1.3),
  }, 0xc0b090, 0.1);
  // the branches she throws, in old bark
  const root = kit.rim({
    ...own, color: new Color(...BARE.bark), roughness: 0.9, map: barks.map, normalMap: barks.normalMap,
    normalScale: new Vec2(1.1, 1.1),
  }, 0x90b070, 0.14);
  root.userData.triplanar = 0.95;
  // her face: old wood's fine rings, drawn out along the grain as it flows round her eyes (`grainMap`)
  const face = kit.rim({
    ...own, color: new Color(...BARE.wood), roughness: 0.8, map: fine.map, normalMap: fine.normalMap,
    normalScale: new Vec2(1.1, 1.1),
  }, 0xc0b090, 0.12);
  // what has no grain to show: the old wood deep in her, the dark of her eyes' lids and her mouth
  const dark = kit.rim({ ...own, roughness: 0.85 }, 0xc0b090, 0.08);
  const leaf = kit.rim({ ...own, roughness: 0.68, side: DoubleSide }, 0x80c050, 0.12);
  // her hair's ropes, clad in needles as a fir's twigs are (their uv's down each: sculpts/bosses/rootmother/hair.ts)
  const twigs = pbrMaterialMaps(needles(), 1, 1);
  const hair = kit.rim({
    ...own, color: new Color(...BARE.needles), roughness: 0.8, map: twigs.map, normalMap: twigs.normalMap,
    normalScale: new Vec2(1.6, 1.6),
  }, 0x4a6020, 0.05);
  // moss in tufts: smooth, it read as leaves of lettuce
  const tufts = pbrMaterialMaps(moss(5), 1, 1);
  const mossy = kit.rim({
    ...own, roughness: 1, color: new Color(10, 5.6, 5), map: tufts.map, normalMap: tufts.normalMap,
    normalScale: new Vec2(2.4, 2.4),
  }, 0x80c050, 0.16);
  mossy.userData.triplanar = 0.42;
  const lit = { ...own, emissive: 0xffffff, emissiveMap: glowRamp() };
  return {
    pieces: {
      bark: stump, wood, root, face, dark, leaf, hair, moss: mossy,
      eye: kit.std({ ...lit, emissive: 0xb4e010, roughness: 0.3, emissiveIntensity: 0.55 }),
      bud: kit.std({ ...lit, emissive: 0x80d010, roughness: 0.42, emissiveIntensity: 0.45 }),
      // (a warm amber against her greens: the weak-spot window's colour, `bossKit.weak.edge`)
      heart: kit.std({ ...lit, emissive: 0xff5a14, roughness: 0.5, emissiveIntensity: 0.8 }),
      // the cracks in the wood round it: faint while it's shut, blazing as it opens
      crack: kit.std({ ...lit, emissive: 0xff5a18, roughness: 0.8, emissiveIntensity: 0.4 }),
    },
    rootWood: kit.rim({
      color: 0x5a4634, roughness: 0.95, map: barks.map, normalMap: barks.normalMap, normalScale: new Vec2(1.8, 1.8),
    }, 0x708850, 0.2),
    soil: kit.std({ color: 0x2b2117, roughness: 1, map: earth.map, normalMap: earth.normalMap,
      normalScale: new Vec2(2, 2) }),
  };
}

/** Her model, whole. */
export const buildRootmother = (): Model => built(rootmotherSteps());

/** Her model, a piece a step. */
export function* rootmotherSteps(): Generator<void, Model, undefined> {
  // (her edge as she dissolves a deep green: her sap's own pale green over her whole fall blew it out)
  const kit = createKit(0x1e5a0c);
  const { pieces, rootWood, soil } = materialsOf(kit);
  const { eye, bud, heart: heartGlow, crack } = pieces;
  const rig = rootmotherRig();
  const { root, heart, doors, waist, chest, neck, head, hair, shoulder, elbow, hand, held, thrown, crawlers } = rig;
  const S = new Sculpt('rootmother').glow(eye).glow(bud).glow(heartGlow).glow(crack).glow(pieces.leaf);
  yield* sculptSteps(S, 'rootmother', rig, pieces);
  // (her body as she was laid is small for her stump: grown from her waist, her hands on the rim's outer edge)
  waist.scale.setScalar(BODY);
  root.userData.thrown = thrown;
  // her root cage and the great root she brings down on it: meshes of their own in her roots' bark, not her sculpt,
  // at no size till a cage places them (entities/rootCage.ts)
  root.userData.cage = hangCagePool(root, rootWood);
  // her burrow's soil: the mounds where she sinks and rises and the ridge over her way (entities/rootBurrow.ts)
  root.userData.burrow = hangBurrowPool(root, soil);
  /** her burrow's pose, set by its effect on every game (entities/rootBurrow.ts): her floor roots' dive (1 driven into
   *  the soil, under 0 thrust out of it) and how far under the floor her whole body is (m) */
  const bury = { dive: 0, depth: 0 };
  root.userData.bury = bury;
  /** for the lab: her roots' joints, and where each foot meets the floor at rest (in its joint's frame) */
  root.userData.roots = crawlers.map((c) => ({ joint: c.j, foot: c.footIn }));

  const plant = plantedHands(rig, WAIST_Y - SUNK, RESTING);

  // (eased: her heart's doors opening through the window, her fall)
  let open = 0, sag = 0;

  /** Her floor roots driven into the soil (`dive` up to 1: turned down about the knee, drawn in) or thrust out of it as
   *  they burst out and spread (`dive` under 0: drawn out past their rest), each from its turn as built. */
  function rootsTo(dive: number): void {
    const down = Math.max(0, dive), out = Math.max(0, -dive);
    for (const c of crawlers) {
      c.j.quaternion.copy(c.turned).multiply(_q.setFromAxisAngle(_x, DIVE.down * down));
      c.j.scale.set(1, 1, 1 - DIVE.drawn * down + DIVE.thrust * out);
    }
  }

  function animate(st: AnimState): void {
    const { t, dt } = st, look = st.boss, a = st.action;
    const dead = st.dead >= 0 ? st.dead : 0;
    const weak = !!look && look.weak > 0 && dead === 0;
    const k = 1 - Math.exp(-dt * 5);
    open += ((weak ? 1 : 0) - open) * k;
    sag += (dead - sag) * (1 - Math.exp(-dt * 3));
    const late = (look?.phase ?? 0) >= 1;

    // at rest: a slow sway, her breath, her head turning a little, her hands planted on the hollow's rim; lifted off it as
    // she acts, bares her heart or goes under (an arm that throws nothing left where it lies)
    let waistX = Math.sin(t * 0.45) * 0.03, waistZ = Math.sin(t * 0.33) * 0.04, chestX = Math.sin(t * 0.9) * 0.02;
    let headX = Math.sin(t * 0.37) * 0.06, headY = Math.sin(t * 0.21) * 0.15;
    const acting = a ? ramp(a.t, 0, 0.12) * (1 - ramp(a.t, 0.86, 1)) : 0;
    const lifts = [0, 1].map((i) =>
      Math.max(i === 1 && a?.name === 'branch' ? 0 : acting, Math.min(1, open * 1.6) * (1 - sag), Math.min(1, bury.depth)));
    const between = (i: number, from: number, to: number): number => from + (to - from) * lifts[i];
    const arm = [0, 1].map((i) => ({
      x: between(i, RESTING.x, LIFTED.x) + Math.sin(t * 0.6 + i * 2) * between(i, 0, 0.05),
      z: between(i, RESTING.z, LIFTED.z) + Math.sin(t * 0.5 + i) * between(i, 0, 0.04),
      y: between(i, RESTING.y, 0),
      el: between(i, RESTING.el, LIFTED.el),
    }));
    let glow = late ? 1.5 : 1;
    // (the branch in her hand: grown through a throw's warning, gone as she lets go)
    let heldShown = 0;

    if (a) {
      const h = a.hit ?? 0.55, w = a.t;
      const up = ramp(w, 0, h * 0.9) * (1 - ramp(w, h * 0.9, h)),
        down = ramp(w, h * 0.9, h) * (1 - ramp(w, h + 0.1, 1));
      const hold = ramp(w, 0, h * 0.8) * (1 - ramp(w, h + 0.1, 1));
      if (a.name === 'vines') {
        // both arms drawn up and out, her elbows wide (straight back, her hands went through the stump), then driven
        // down before her into the roots
        for (const s of arm) { s.x += -0.75 * up - 1.0 * down; s.z += 0.8 * up; s.el += -1.15 * up; }
        waistX += -0.15 * up + 0.3 * down;
        glow += 0.5 * up;
      } else if (a.name === 'seeds') {
        // her right hand up to her hair for a pod, then flung forward and out
        arm[0].x += -2.4 * up - 1.4 * down; arm[0].z += 0.6 * up - 0.2 * down; arm[0].el += -1.6 * up + 1.0 * down;
        headY += -0.3 * up; chestX += -0.1 * up + 0.15 * down;
      } else if (a.name === 'thorns') {
        // both arms raised high and wide as the thorns stir, brought down as they rise
        for (const s of arm) { s.x += -2.6 * up - 0.4 * down; s.z += 0.8 * up; s.el += -0.4 * up; }
        headX += -0.3 * up + 0.2 * down;
        glow += 0.8 * up;
      } else if (a.name === 'erupt' || a.name === 'chase' || a.name === 'cage') {
        // leaning out over the rim, her palms pressed down to the earth towards the hero
        for (const s of arm) { s.x += -1.3 * hold; s.z += -0.15 * hold; s.el += -0.25 * hold; }
        waistX += 0.42 * hold; chestX += 0.15 * hold; headX += -0.35 * hold;
        glow += 0.4 * hold;
      } else if (a.name === 'crush') {
        // her root cage's blow: both arms raised slowly high over her head as the great root rises (her weight drawn
        // back), then brought down hard together with it as it falls, her body following them over, held a moment
        const lift = ramp(w, 0, h * 0.85) * (1 - ramp(w, h * 0.85, h));
        const slam = ramp(w, h * 0.85, h) * (1 - ramp(w, h + 0.2, 1));
        for (const s of arm) {
          s.x += -3.0 * lift - 0.9 * slam;
          s.z += 0.35 * lift - 0.1 * slam;
          s.el += -0.5 * lift + 0.2 * slam;
        }
        waistX += -0.2 * lift + 0.45 * slam; chestX += -0.12 * lift + 0.2 * slam; headX += -0.35 * lift + 0.3 * slam;
        glow += 0.6 * lift;
      } else if (a.name === 'rain') {
        // her rain: a branch thrown overhand from each hand in turn, the first as its warning ends, one every
        // `rain.every` s after (each a share of the action: `rainShares`), each arm drawn back and brought over in
        // the time before its throw
        const at = rainShares();
        for (let i = 0; i < at.length; i++) {
          const s = arm[i % 2];
          const lead = i === 0 ? at[0] * 0.6 : at[i] - at[i - 1];
          const back = ramp(w, at[i] - lead, at[i] - lead * 0.15), over = ramp(w, at[i] - lead * 0.15, at[i]);
          const after = 1 - ramp(w, at[i], Math.min(1, at[i] + lead * 0.5));
          const k = (w < at[i] ? 1 : after) * (w > at[i] - lead ? 1 : 0);
          s.x += (-3.0 * back * (1 - over) - 0.9 * over) * k;
          s.el += (-1.5 * back * (1 - over) - 0.1 * over) * k;
          s.z += 0.15 * back * k;
          waistX += (-0.1 * back + 0.25 * over) * k;
        }
        heldShown = w < at[0] ? ramp(w, 0, at[0] * 0.4) : 0;
      } else if (a.name === 'branch' || a.name === 'fan' || a.name === 'volley' || a.name === 'pair') {
        // the branch grown out of her hand held up before her, snapped off, her arm drawn back over her shoulder (the
        // elbow bent, her body leaning back), then brought over fast and let go as it comes level, following through
        const grow = ramp(w, 0, h * 0.4), back = ramp(w, h * 0.4, h * 0.88), over = ramp(w, h * 0.88, h);
        const after = 1 - ramp(w, h, Math.min(1, h + 0.25));
        const throwing = a.name === 'branch' ? [arm[0]] : arm;
        for (const s of throwing) {
          let x = -1.3 * grow;
          x += (-3.0 - x) * back;
          x += (-0.9 - x) * over;
          s.x += x * (w < h ? 1 : after);
          s.el += (-1.5 * back * (1 - over) - 0.1 * over) * (w < h ? 1 : after);
          // (out to her side as it's raised: straight up before her, it hid her face)
          s.z += (0.45 * grow - 0.25 * back - 0.2 * over) * (w < h ? 1 : after);
        }
        waistX += (-0.14 * back + 0.34 * over) * (w < h ? 1 : after);
        chestX += (-0.1 * back + 0.18 * over) * (w < h ? 1 : after);
        headX += -0.18 * grow * (1 - over);
        heldShown = w < h ? grow : 0;
      }
    }
    if (open > 0.01) {
      // her heart bared, she meditates: drawn up and back from it, her head tipped back, her arms raised wide, palms
      // up, swaying slowly as she sows her pods
      const sway = Math.sin(t * 0.8);
      waistX += -0.22 * open; headX += -0.5 * open; chestX += -0.08 * open;
      arm.forEach((s, i) => {
        s.z += (1.15 + 0.08 * sway * (i ? -1 : 1)) * open;
        s.x += -0.45 * open;
        s.el += 0.25 * open;
      });
    }
    if (st.hit > 0) chestX += -0.06 * st.hit;
    // killed: she sags down into her tree, her head falling, her hands left lying on its rim (hung at her sides, her arms
    // went down through the bark)
    waistX += -0.1 * sag; headX += 0.6 * sag;

    // her burrow: her roots driven into the soil or thrust out of it, her body under the floor by its depth; going
    // under, her arms drawn in to her and her head bowed, rising, flung wide as she comes up
    rootsTo(bury.dive);
    root.position.y = -bury.depth;
    const under = Math.min(1, bury.depth / 2);
    waistX += 0.2 * under; headX += 0.3 * under;
    for (const s of arm) { s.x += -0.6 * under; s.z += -0.2 * under; s.el += -0.6 * under; }
    arm.forEach((s, i) => { s.x = Math.min(s.x, between(i, RESTING.x, HANGS + 0.3 * open)); });
    waist.position.y = WAIST_Y - SUNK - 0.5 * sag;
    waist.rotation.set(waistX, 0, waistZ);
    chest.rotation.x = chestX;
    // (her neck takes its share: turned about her ears alone, her head thrown back came off it)
    neck.rotation.set(headX * 0.45, headY * 0.4, 0);
    head.rotation.set(headX * 0.55, headY * 0.6, 0);
    // her hair swinging behind her head's moves
    hair.rotation.x = -headX * 0.45 - waistX * 0.4 + Math.sin(t * 0.8) * 0.03;
    hair.rotation.z = Math.sin(t * 0.6) * 0.03 - waistZ * 0.5;
    held.scale.setScalar(Math.max(NO_SIZE, heldShown * (1 - sag)));
    shoulder.forEach((sh, i) => {
      const s = arm[i], side = i === 0 ? 1 : -1;
      sh.rotation.set(s.x, side * s.y, side * s.z);
      elbow[i].rotation.x = s.el;
      hand[i].rotation.set(between(i, RESTING.hand, LIFTED.hand) + Math.sin(t * 0.7 + i) * between(i, 0, 0.08),
        side * between(i, RESTING.yaw, 0), side * between(i, RESTING.roll, 0));
    });
    plant(lifts.map((lift) => 1 - lift));

    // her heart's doors open through the window, the heart beating bright (once a second: the flash rule)
    doors.forEach((d, i) => { d.rotation.y = (i === 0 ? 1 : -1) * 0.36 + (i === 0 ? 1 : -1) * 1.3 * open; });
    const beat = Math.max(0, Math.sin(t * Math.PI * 2)) ** 3;
    heart.scale.setScalar(1 + (0.04 + 0.07 * open) * beat);
    heartGlow.emissiveIntensity = (1.7 + open * (1.1 + 1.1 * beat) + (late ? 0.4 : 0)) * (1 - sag);
    // (its light through the cracks round it: faint, a beat a second, blazing as it opens)
    crack.emissiveIntensity = (0.75 + 0.2 * beat + open * (0.6 + 0.45 * beat) + (late ? 0.2 : 0)) * (1 - sag);
    // (her sap's light in her eyes, quickening as she casts and as she rages)
    eye.emissiveIntensity = 0.55 * glow * (1 - sag);
    bud.emissiveIntensity = (0.45 + 0.12 * Math.sin(t * 1.1)) * (1 - sag);
  }

  return {
    // (her head and its crown of boughs: a shot there is a headshot, combat/strikes.ts `onHead`)
    root, kit, animate, height: 6.6, head,
    reset() {
      open = sag = 0;
      bury.dive = bury.depth = 0;
    },
    dispose() { kit.dispose(); },
  };
}
