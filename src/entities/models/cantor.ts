// The Ossuary Cantor (entities/cantor.ts): a skeletal priest of the ossuary about seven metres tall, an old singer
// with a sad brow, floating over the floor in three layers of heavy cloth. Its pieces are
// sculpts/bosses/cantor/pieces.ts; here are its materials and how it moves. From play, its first model read as a dark
// cone with a box for a head and stacked rings for ribs ("this looks like same picture", "full rework"); its second
// had planks for cloth and a boxy skull. For grave hands it raises both arms and drives them down on the hit; for a
// dirge it sweeps the crozier out; its jaw opens with the chant (`ActionState.hit`). With its weak-spot window open
// its ribs swing apart, half the breastbone with each side, and the bell-heart beats at a pulse a second; its candles
// flare from its second phase, its halo turns faster in its last. Drawn in its crowd (models/crowd.ts), so its glows'
// strengths alone pulse.
import { Color, DoubleSide, Vec2 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { grunge, hammered, herringbone, pbrMaterialMaps } from '../../core/textures';
import { WOOL } from './form/cloth';
import { glowRamp } from './form/eyes';
import { sculptSteps } from './form/lay';
import { ramp } from './rig';
import { cantorRig, SHOULDER_Y, SKULL_Y } from './sculpts/bosses/cantor/rig';
import { Sculpt } from './shapes';
import { built, type ModelSteps } from './steps';
import type { AnimState, Model } from '../../types';

/** how far it rises and falls as it floats (m), and its ribs' swing open with its heart bared (rad) */
const BOB = 0.16, RIBS_OPEN = 0.5;
/** how far its conducting forearm is held out to its side (rad) */
const HELD_OUT = -0.42;

export const buildCantor = (): Model => built(cantorSteps());

/** Its build, a piece a step (steps.ts). */
export function* cantorSteps(): ModelSteps {
  // (its edge as it dissolves its grave light's green, dimmed: a pale edge blew its fall out white, as the bell's did)
  const kit = createKit(0x2fb878);
  const weave = pbrMaterialMaps(herringbone(), 1, 1);
  const grain = pbrMaterialMaps(grunge(), 1, 1);
  const dents = pbrMaterialMaps(hammered(), 1, 1);
  // (each its colours in its vertex colours, and where it glows how strongly in its uv, read off a ramp: form/eyes.ts)
  const own = { color: 0xffffff, vertexColors: true };
  const lit = { ...own, emissiveMap: glowRamp() };
  const cloth = kit.rim({
    ...own, color: new Color(...WOOL), roughness: 0.92, side: DoubleSide,
    map: weave.map, normalMap: weave.normalMap, normalScale: new Vec2(0.6, 0.6),
  }, 0x5a7a78, 0.12);
  cloth.userData.triplanar = 0.05;
  // its bones: one material for all of them, the bell's light on the inside of its ribs
  const bone = kit.std({
    ...lit, roughness: 0.58, normalMap: grain.normalMap, normalScale: new Vec2(0.35, 0.35),
    emissive: 0xffa850, emissiveIntensity: 0.5,
  });
  bone.userData.triplanar = 1.1;
  const iron = kit.std({
    ...own, metalness: 0.7, roughness: 0.46, normalMap: dents.normalMap, normalScale: new Vec2(0.25, 0.25),
  });
  iron.userData.triplanar = 0.6;
  const bronze = kit.std({ ...lit, metalness: 0.6, roughness: 0.36, emissive: 0xffa040, emissiveIntensity: 0.6 });
  const candle = kit.std({ ...lit, roughness: 0.5, emissive: 0xff7c1c, emissiveIntensity: 4 });
  const eye = kit.std({ ...lit, roughness: 0.4, emissive: 0xffc070, emissiveIntensity: 5 });
  const heartGlow = kit.glow(0xffc470, 4);
  const lantern = kit.glow(0xffc470, 4);

  const rig = cantorRig(bone);
  const { root, body, hem, ribs, heart, neck, skull, jaw, halo, shoulder, elbow, hand, lamp } = rig;
  const S = new Sculpt('cantor').glow(candle).glow(eye).glow(heartGlow).glow(lantern);
  yield* sculptSteps(S, 'cantor', rig, { cloth, bone, iron, bronze, candle, eye, heart: heartGlow, lantern });
  // (after its sleeves are bound to the arm hanging straight)
  elbow[1].rotation.z = HELD_OUT;
  // (where its skull is, for the lab's close pictures of it: `lab boss --parts cantorLook`)
  root.userData.skull = skull;

  let open = 0, flare = 0, spin = 0;

  function animate(st: AnimState): void {
    const { t, dt } = st, look = st.boss, a = st.action;
    const dead = st.dead >= 0 ? st.dead : 0;
    const k = 1 - Math.exp(-dt * 3);
    // (floating: risen and falling slowly, leaning a little with its glide; sinking and tipping forward as it falls)
    body.position.y = 0.35 + Math.sin(t * 0.9) * BOB - dead * 1.2;
    body.rotation.x = st.move * 0.08 + dead * 0.5;
    body.rotation.z = Math.sin(t * 0.6) * 0.025;
    hem.rotation.x = Math.sin(t * 1.1) * 0.05 + st.move * 0.12;
    hem.rotation.z = Math.sin(t * 0.8 + 1) * 0.04;

    // its arms at rest: hanging forward a little, the crozier planted ahead, the claw half open
    let raise = 0, slam = 0, sweep = 0, chant = 0, spread = 0;
    if (a && a.name === 'choir') {
      // (its choir called up: arms opened wide and lifted, head thrown back, jaw wide, rising a little as it sings;
      // the arms swept down and out as the ring takes hold)
      const h = a.hit ?? 0.6;
      chant = ramp(a.t, 0, h * 0.5) * (1 - ramp(a.t, h, Math.min(1, h + 0.3)));
      spread = ramp(a.t, 0, h * 0.9) * (1 - ramp(a.t, h + 0.05, 1));
      sweep = ramp(a.t, h * 0.9, h) * (1 - ramp(a.t, h + 0.1, 1)) * 0.6;
    } else if (a && (a.name === 'graveHands' || a.name === 'dirge')) {
      const h = a.hit ?? 0.5;
      chant = ramp(a.t, 0, h * 0.6) * (1 - ramp(a.t, h, Math.min(1, h + 0.25)));
      if (a.name === 'graveHands') {
        // (both arms raised over the warning, driven down on the hit, lowered after)
        raise = ramp(a.t, 0, h * 0.85) * (1 - ramp(a.t, h * 0.85, h));
        slam = ramp(a.t, h * 0.85, h) * (1 - ramp(a.t, h + 0.05, 1));
      } else {
        // (the crozier drawn back over the warning, swept out along the dirge on the hit)
        raise = ramp(a.t, 0, h * 0.9) * 0.5 * (1 - ramp(a.t, h * 0.9, h));
        sweep = ramp(a.t, h * 0.8, h) * (1 - ramp(a.t, h + 0.1, 1));
      }
    }
    const idle = Math.sin(t * 0.7) * 0.05;
    // right arm (the crozier's)
    shoulder[0].rotation.set(-0.35 - raise * 2.3 - slam * 1.0 - sweep * 1.3 - spread * 1.2 + idle, 0, 0.18 + raise * 0.35 - sweep * 0.2 + spread * 1.15);
    elbow[0].rotation.x = -0.75 + raise * 0.5 + slam * 0.4 + sweep * 0.55 + spread * 0.6;
    hand[0].rotation.x = 0.6 - sweep * 0.4;
    // left arm (the claw), held up before it at rest, its claw spread towards the hero
    shoulder[1].rotation.set(-0.65 - raise * 2.0 - slam * 0.7 - spread * 1.0 + idle * 0.8, 0, -0.18 - raise * 0.35 - sweep * 0.4 - spread * 1.15);
    elbow[1].rotation.x = -1.25 + raise * 1.1 + slam * 0.9 + spread * 1.0;
    hand[1].rotation.x = 0.55 - raise * 0.3 + slam * 0.2;
    // (its jaw hanging open, dropping further with the chant)
    jaw.rotation.x = 0.12 + chant * (0.35 + 0.08 * Math.sin(t * 7)) + dead * 0.4;
    skull.rotation.x = -0.1 - raise * 0.25 + slam * 0.2 - spread * 0.4 + dead * 0.3;
    body.position.y += spread * 0.35;
    neck.rotation.y = Math.sin(t * 0.35) * 0.08;

    // its ribs swing open with its heart bared, eased; its heart beats a pulse a second then
    const bared = !!look && look.weak > 0;
    open += ((bared ? 1 : 0) - open) * (1 - Math.exp(-dt * 5));
    ribs[0].rotation.y = open * RIBS_OPEN;
    ribs[1].rotation.y = -open * RIBS_OPEN;
    heart.position.z = 0.02 + open * 0.18;
    heart.rotation.z = Math.sin(t * 2.2) * (0.06 + 0.12 * chant);
    const beat = bared ? 0.5 + 0.5 * Math.sin(t * Math.PI * 2) : 0;
    heartGlow.emissiveIntensity = 4 + chant * 4 + beat * 6;
    bronze.emissiveIntensity = 0.6 + chant * 1.2 + beat * 1.6;
    bone.emissiveIntensity = 0.4 + chant * 0.7 + open * 0.5 + beat * 0.4;

    // its candles flare from its second phase, its halo turns faster in its last (eased, never a flash)
    const phase = look?.phase ?? 0;
    flare += ((phase >= 1 ? 1 : 0) - flare) * k;
    candle.emissiveIntensity = 3 + flare * 3 + Math.sin(t * 5.3) * 0.4;
    eye.emissiveIntensity = 5 + chant * 3 + (look?.warded ? 2 : 0);
    lantern.emissiveIntensity = 4 + chant * 3 + sweep * 3;
    spin += dt * (phase >= 2 ? 0.75 : 0.25);
    // (tipped back, so the view from above sees its ring and its skulls, turning in its own plane)
    // (all but upright, behind its back: leant back 0.5, its lowest skull turned through its chest, and 0.2 the
    // ring's foot was sunk in its mantle)
    halo.rotation.set(-0.12, 0, spin);
    halo.position.y = SKULL_Y - SHOULDER_Y + 0.25 + Math.sin(t * 1.3) * 0.04;
    // the lantern swinging under the crook
    lamp.rotation.z = Math.sin(t * 1.4) * 0.15 - sweep * 0.5;
    lamp.rotation.x = Math.sin(t * 1.1) * 0.1;
  }

  return {
    // (its skull, its jaw and its crown are its head: a shot there is a headshot, combat/strikes.ts `onHead`)
    root, kit, animate, height: 6.2, head: skull,
    reset() { open = flare = spin = 0; },
    dispose() { kit.dispose(); },
  };
}
