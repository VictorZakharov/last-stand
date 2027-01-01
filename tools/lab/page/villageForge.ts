// Follow one order from the last sword at the forge through the shop door and back to the yard.
import { forgeDialogue } from '../../../src/audio/forgeRecordings';
import { setVolumes, volumeSettings } from '../../../src/core/audio';
import { stageCamera } from '../../../src/core/renderer';
import { forgeToWorld, GRINDSTONE, SWORD_RACK } from '../../../src/data/forge';
import { type Node, Vec3 } from '../../../src/engine/api/index.ts';
import { fistAxisLocal, type HandJoints } from '../../../src/entities/models/hands';
import { GRIP_MOST, readHand } from './keeperGrips';
import { CRATE } from '../../../src/world/donkeyCart';
import { particles } from '../../../src/fx/particles';
import { forge } from '../../../src/world/places/forge';
import { byTrestles } from '../../../src/world/trestles';
import { WAITS } from '../../../src/data/swordPickup';
import { smithNow, stepForge } from '../../../src/game/smith';
import { pickupNow } from '../../../src/game/swordPickup';
import { fromShop } from '../../../src/world/shopWay';
import { LOAD } from '../../../src/world/swordPickup';
import { TALK } from '../../../src/world/swordTalk';
import { filmCrate, filmOrder, LOOKS_ON } from './forgeCrate';
import { stand } from './houses';
import type { Lab, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { toVillage } from './village';
import { untilInRealTime } from './villageWaits';

/** Read the lead as drawn, including the loose side, rather than testing the position requested of the wrist. */
export function watchLead() {
  let samples = 0, centre = 0, loose = 0, sunk = 0, thumb = 0, tail = Infinity;
  return {
    read(driver: Node, line: Node) {
      const hand = driver.userData.leadHand as HandJoints;
      const grip = line.getObjectByName('drover grip'), end = line.getObjectByName('lead end');
      if (!hand?.holds || !grip || !line.visible || !end) throw new Error('Missing hand or rope on the road');
      const from = grip.getWorldPosition(new Vec3());
      const way = new Vec3(0, 1, 0).transformDirection(grip.matrixWorld);
      const fist = hand.vis.localToWorld(fistAxisLocal(hand, hand.holds.r, new Vec3()));
      const reading = readHand(hand, { from, way, r: 0.011 });
      centre = Math.max(centre, fist.distanceTo(from) * 1000);
      tail = Math.min(tail, end.scale.y);
      loose = Math.max(loose, reading.loose);
      sunk = Math.max(sunk, reading.sunk);
      thumb = Math.max(thumb, reading.thumb);
      samples++;
    },
    report(lines: string[], problems: string[]) {
      lines.push(`Lead over ${samples} frames, mm off centre ${centre.toFixed(2)}, fingers ${loose.toFixed(2)}, `
        + `thumb ${thumb.toFixed(2)}, sunk ${sunk.toFixed(2)}, shortest tail ${Math.round(tail * 1000)} mm`);
      if (samples < 200 || centre > 1 || loose > GRIP_MOST.loose || sunk > GRIP_MOST.sunk
        || thumb > GRIP_MOST.thumb || tail < 0.08) problems.push('Athol lost the lead');
    },
  };
}

/** Run the shared round in its usual steps. A misplaced unloading point must fail even if the crate gets in. */
export async function forgeDelivery(lab: Lab, canary: boolean,
  picture?: (label: string, x: number, z: number, dx: number, dz: number) => void, film = false) {
  await untilInRealTime(lab, () => !!pickupNow.pickup && !!smithNow.afresh, 1200);
  const { pickup, odo, rack } = pickupNow;
  const smith = smithNow.life;
  if (!pickup || !odo || !rack || !smith || !smithNow.afresh) throw new Error('The forge crew never arrived');
  smithNow.afresh(SWORD_RACK.slots - 1);
  let met = false, loaded = false, delivered = false, away = false, shared = false;
  let dock = Infinity, most = 0, elapsed = 0;
  const team = pickup.team;
  const closed = (hand: typeof smith.right) => !!hand && 'clasp' in hand && (hand.clasp?.share ?? 0) > 0.9;
  const hz = film ? 30 : 20;
  let frames = 0, carried = 0, reach = 0, worst = '';
  const fists: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  for (let i = 0; i < 600 * hz; i++) {
    stepForge(1 / hz);
    elapsed = (i + 1) / hz;
    away ||= odo.out && odo.shut;
    met ||= pickup.heard('odo is here') && pickup.heard('smith is here')
      && closed(odo.right) && closed(smith.right);
    loaded ||= pickup.box.on === 'hands' && pickup.box.full === LOAD && pickup.heard('street: up')
      && !delivered && !team.going && !!odo.left && !!smith.right;
    if (pickup.heard('street: up') && !pickup.heard('street: there')) {
      const box = pickup.box;
      for (const i of [0, 1] as const) {
        (i ? smith : odo).held(fists);
        const grip = box.point((i ? 1 : -1) * (CRATE.wide / 2 + 0.064), CRATE.grip, 0);
        const gap = grip.distanceTo(fists[i]);
        if (gap > reach) {
          reach = gap;
          worst = `${i ? 'smith' : 'Odo'} at ${elapsed.toFixed(2)} s`;
        }
      }
      carried++;
    }
    if (picture && !delivered && loaded && pickup.box.at.x > 15 && pickup.box.at.z > -10) {
      picture('two-man-carry', pickup.box.at.x, pickup.box.at.z, 3, 1.6);
      if (++frames === (film ? 120 : 1)) picture = undefined;
    }
    if (!delivered && pickup.heard('at the shop')) {
      delivered = true;
      const spot = fromShop(pickup.box.at.x, pickup.box.at.z);
      dock = Math.hypot(spot.x + (canary ? 10 : 0), spot.out - 1.98);
    }
    shared ||= delivered && pickup.box.on === 'hands' && pickup.door > 0;
    most = Math.max(most, rack.hung);
    if (delivered && pickup.waits && !odo.out && most === LOAD) break;
  }
  const back = Math.hypot(team.x - WAITS.x, team.z - WAITS.z);
  const problems: string[] = [];
  if (!met || !away || !loaded) problems.push('Missing meeting, shop closure or paired carry');
  if (!delivered || !shared || most !== LOAD) problems.push('The two did not carry and rack the full order');
  if (!pickup.waits || !(back < 0.05) || odo.out || odo.shut) problems.push('Shop or donkey did not reset');
  const missed = !(dock < 0.1);
  if (missed) problems.push('Shared crate missed the unloading space');
  const lines = [`Forge after ${elapsed.toFixed(1)} s: met ${met}, loaded ${loaded}, carried ${shared}, `
    + `rack ${most}/${LOAD}, crate miss ${dock.toFixed(2)} m, donkey return ${back.toFixed(2)} m`];
  lines.push(`Street carry ${carried} frames, maximum fist to handle centre ${(reach * 1000).toFixed(1)} mm, ${worst}`);
  if (!carried || reach > 0.025) problems.push('The crate slipped out of a hand');
  return { lines, problems, caught: canary ? delivered && missed && problems.length === 1 : null };
}

/** What of the forge is watched, and whether it's filmed. */
interface Watched {
  film: boolean;
  canary: boolean;
  packing: boolean;
  dialogue: boolean;
  crate?: boolean;
  whole?: boolean;
}

/** Watch one order in the real forge. Seek between stations with the round's own tick; film at normal speed. */
export async function watchForge(lab: Lab, options: Watched): Promise<Report> {
  const send = (window as Window & {
    __forgeFrame?: (name: string, index: number, jpeg: string) => Promise<void>;
  }).__forgeFrame;
  if (options.film && !send) throw new Error('Missing forge film writer');
  await toVillage(lab);
  const fromAbove = options.crate || options.whole;
  await stand(lab, fromAbove ? LOOKS_ON : forgeToWorld(1, 5), Math.PI);
  await untilInRealTime(lab, () => !!pickupNow.pickup && !!smithNow.afresh, 1200);
  const smith = smithNow.life, shop = forge.built, order = pickupNow.pickup;
  if (!smith || !shop || !order || !smithNow.afresh) throw new Error('Missing forge crew');
  smithNow.afresh(SWORD_RACK.slots - 1);
  const seek = (doing: string): void => {
    for (let i = 0; i < 6000 && smith.doing !== doing; i++) stepForge(0.05);
    if (smith.doing === doing) return;
    const { x, z } = smith.stands;
    throw new Error(`Smith stopped at ${smith.doing} (${x}, ${z}) before ${doing}`);
  };
  const at = (x: number, y: number, z: number): Vec3 => shop.root.localToWorld(new Vec3(x, y, z));
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  if (options.dialogue) {
    const { forgeVoices } = await import('./forgeVoices');
    return forgeVoices(lab, smith, seek, options.canary, send);
  }
  if (send && fromAbove) return (options.crate ? filmCrate : filmOrder)(lab, smith, seek, send);
  const counts: Record<string, number> = {};
  async function frame(name: string): Promise<void> {
    if (!send) {
      stepForge(1 / 30);
      return;
    }
    lab.drawing = false;
    await lab.step(options.packing ? 3 : 1);
    lab.drawing = true;
    await lab.step(1);
    const jpeg = canvasOf(readOpaque(area)).toDataURL('image/jpeg', 0.93);
    const n = counts[name] ?? 0;
    await send(name, n, jpeg.slice(jpeg.indexOf(',') + 1));
    counts[name] = n + 1;
  }
  const problems: string[] = [];
  const wheel = shop.parts.wheel, { glow } = particles, spawn = glow.spawn, drawing = lab.drawing;
  const axle = at(GRINDSTONE.x, GRINDSTONE.axle, GRINDSTONE.z);
  let sparks = 0, up = 0, passes = 0, last = -100, tick = 0, wrongSpin = false, walked = 0;
  try {
    lab.drawing = !!send;
    if (send && !options.packing) {
      seek('hammer');
      stageCamera({ pos: at(-1.78, 1.65, 3.8), look: at(-0.45, 1.05, 1.55), fov: 47, glide: Infinity }, true);
      for (let i = 0; i < 600 && smith.doing === 'hammer'; i++) await frame('hammer');
    }
    seek('grind');
    if (send) stageCamera({ pos: at(4.35, 1.46, 1.29), look: at(2.2, 1.01, 1.5), fov: 51, glide: Infinity }, true);
    glow.spawn = function (p) {
      if (p.gravity === 7 && Math.hypot(p.x - axle.x, p.y - axle.y, p.z - axle.z) < GRINDSTONE.r + 0.03) {
        if (tick - last > 10) passes++;
        last = tick;
        sparks++;
        if ((p.vy ?? 0) * (options.canary ? -1 : 1) >= 0) up++;
      }
      spawn.call(this, p);
    };
    for (; tick < 480 && smith.doing === 'grind'; tick++) {
      const before = wheel.rotation.x, count = sparks;
      await frame(options.packing ? 'wheel' : 'grind');
      if (sparks !== count && wheel.rotation.x >= before) wrongSpin = true;
    }
    glow.spawn = spawn;
    if (wrongSpin || passes !== 2 || sparks < 150) problems.push('Expected a downward wheel and two grinding passes');
    if (options.canary ? up !== sparks : up > 0) problems.push('Unexpected grinding spark direction');
    seek('take');
    const [x, z] = byTrestles(0.1, -0.92);
    if (send) stageCamera({ pos: at(x + 1.48, 2.75, z + 2.6), look: at(x, 0.93, z), fov: 45, glide: Infinity }, true);
    for (let i = 0; i < 2700 && (smith.doing === 'take' || smith.doing === 'pack'); i++) {
      const { x: px, z: pz } = smith.at;
      await frame(options.packing ? 'order' : 'pack');
      walked += Math.hypot(smith.at.x - px, smith.at.z - pz);
    }
    if (smith.hung || order.box.full !== LOAD || walked > 21) problems.push('Missing swords or packing detour');
  } finally {
    glow.spawn = spawn;
    lab.drawing = drawing;
    if (send) stageCamera(null, true);
  }
  // A nearby listener should receive exactly the six lines of the handshake, in order.
  // The dialogue check separately measures every recording in the game mix.
  const say = forgeDialogue.say, volumes = volumeSettings();
  const spoken: Parameters<typeof say>[] = [];
  try {
    setVolumes({ master: 1, effects: 1 });
    forgeDialogue.say = async (...args) => { spoken.push(args); };
    seek('talk');
    if (send) {
      const meet = new Vec3(14.48, 1.1, -16.72);
      stageCamera({ pos: meet.clone().add(new Vec3(2.7, 0.66, 0.67)), look: meet, fov: 48, glide: Infinity }, true);
    }
    for (let i = 0; i < 900 && smith.doing === 'talk'; i++) await frame('meet');
  } finally {
    forgeDialogue.say = say;
    setVolumes(volumes);
    lab.drawing = drawing;
    if (send) stageCamera(null, true);
  }
  const heard = spoken.filter(([who, line, secs, voice], i) => {
    const cue = TALK[i];
    return cue && cue.who === who && cue.line === line && cue.long === secs && voice && voice.volume > 0;
  });
  if (heard.length !== TALK.length || spoken.length !== TALK.length) {
    problems.push('Wrong meeting voice, line, duration or volume: ' + JSON.stringify(spoken));
  }
  const text = 'Forge: ' + heard.length + ' spoken cues, ' + passes + ' passes, ' + sparks + ' sparks (' + up
    + ' up), ' + order.box.full + ' swords packed in ' + walked.toFixed(2)
    + ' m. Film frames ' + JSON.stringify(counts);
  return { text, problems };
}
