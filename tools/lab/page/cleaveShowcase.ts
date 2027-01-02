// Uninterrupted footage of each input. No pose scoring.
import { posedBeat } from '../../../src/combat/skills/cleave';
import type { HeldStyle } from '../../../src/types';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { Mat4, Mesh } from '../../../src/engine/api/index';
import { swingTrailsOf } from '../../../src/fx/swingTrail';
import { YARD } from '../../../src/data/village';
import { G } from '../../../src/state';
import { BesideHits } from './besideHits';
import { inVillage } from './draws';
import { holdInProfile } from './hallMoves';
import { LimbPops } from './limbPops';
import { dazedField } from '../../../src/fx/dazed';
import { frameParts } from '../../../src/perf/sceneParts';
import { screenShakeOn, setScreenShake } from '../../../src/core/screenShake';
import { CAMERA } from '../../../src/data/balance';
import { time } from '../../../src/dev/index';
import { render, cameraYaw, turnBy, setZoom, settleCamera, showOverlays, showPanels } from '../../../src/core/renderer';
import type { Armour, Lab, Pictured, Report } from './lab';
import { clearLane, laneAmong, waysOf } from './lanes';
import { bindKnown } from './cast';
import { canvasOf, readOpaque } from './pixels';
import { playInto } from '../../../src/core/audio';
import { wavBytes } from './soundMeasure';
import { aimInView, CleaveInputs } from './cleaveInputs';
import { Vec3 } from './sceneApi';
import { TouchToHit } from './touchToHit';
import { BodyTurn } from './bodyTurn';
import { StepsUnder } from './stepsUnder';
import { CutInView } from './cutInView';
import { Openers } from './openers';
import { HeldChain } from './heldChain';
import { Shoves } from './shoves';
import { HeldStrikes, POWERED, SCRIPTED, heldLength, shieldUp, type Script } from './heldStrikes';
import { readyBoss } from '../../../src/game/bossReady';
import { FistShow, fistsLength, isArmedScene, isFistScene, type FistScene } from './fistShow';
import { PowerPack } from './powerPack';

/** One take: who he fights, with what, seen from where. */
export interface Take {
  encounter: FistScene | 'sides' | 'steer' | 'study' | 'near' | 'angles' | 'chain' | 'yard' | 'fight' | 'push' | Script
    | 'combo' | 'all';
  quarter: boolean;
  plain: boolean;
  /** through his own eyes */
  eyes?: boolean;
  /** from above, as the game starts (a scene that's otherwise over his shoulder) */
  above?: boolean;
  /** the way he holds his weapons, and the weapon held (a lone Sword by default) */
  gear?: HeldStyle;
  weapon?: string;
  /** where he fights (the Crypt by default) */
  biome?: 'crypt' | 'forest';
  /** the armour he wears (his coat and gloves by default) */
  wear?: Armour[];
  /** what each frame was posed from, a line a tick (through his eyes) */
  trace?: boolean;
  /** every other frame drawn (30 a second), for many takes in one go; every frame is still read */
  half?: boolean;
  /** Keep the same inputs and readings, skipping readback and image encoding. */
  measure?: boolean;
}

/** the button tapped in rhythm (60ths of a second), which links the cuts */
const TAP = { every: 13, held: 4 };

/** What his weapons' trails are this frame: how many columns each has, how bright, and how far its newest is from the
 * eye. */
function trailNow(hero: Player, tick: number): string {
  const said = swingTrailsOf(hero.model).map(node => {
    const mesh = node as Mesh, position = mesh.geometry.getAttribute('position'),
      light = mesh.geometry.getAttribute('trail');
    const columns = mesh.visible ? mesh.geometry.drawRange.count / 6 + 1 : 0;
    if (columns < 2) return 'none';
    let bright = 0;
    for (let column = 0; column < columns; column++) bright = Math.max(bright, light.getZ(column * 2));
    const newest = new Vec3(position.getX(columns * 2 - 1), position.getY(columns * 2 - 1),
      position.getZ(columns * 2 - 1));
    return `${columns} columns, ${bright.toFixed(1)} bright, `
      + `${newest.applyMatrix4(mesh.matrix).distanceTo(G.camera.position).toFixed(2)} m off`;
  });
  const blades = hero.model.swung?.map(blade => `${blade.long ? 'long' : 'short'}`).join(',') ?? '-';
  return `trail ${tick}: ${said.join(' | ')} (him ${hero.pos.distanceTo(G.camera.position).toFixed(2)} m; swung `
    + `${blades})`;
}

/** Where the cut is this frame: its beat, how far each weapon's head is in from the nearest foe's side (cm; under 0
 * short
 *  of it), how high and where before him, and that foe's Health: the frame a weapon goes in against the frame it's
 * answered. */
/** further than this from its grip, his left hand has let a two-hander go (cm; on it, 9 to 14 by the wrist) */
const LETS_GO = 20;

/** How far his left hand is from its grip on a two-hander in a strike (cm), none with no such weapon or no strike. */
function leftOff(hero: Player): number | null {
  const lower = hero.model.offGrip?.getWorldPosition(new Vec3());
  const fist = hero.model.joints?.handL?.getWorldPosition(new Vec3());
  return hero.casting && lower && fist ? 100 * lower.distanceTo(fist) : null;
}

/** how many ticks after his last strike a two-hander goes onto his shoulder */
const SHOULDERED = 110;

/** Fails a two-hander held in one hand: the ticks his left was off it, once it had come on out of the draw. */
class BothHands {
  private taken = false;
  private idle = 0;
  private readonly off: string[] = [];

  read(hero: Player, tick: number): void {
    const off = leftOff(hero);
    // (stood a while with no strike, he has it on his shoulder in one hand: his left comes to it again)
    this.idle = off === null ? this.idle + 1 : 0;
    if (this.idle > SHOULDERED) this.taken = false;
    if (off === null) return;
    if (off < LETS_GO) this.taken = true;
    else if (this.taken) this.off.push(`${tick} (${Math.round(off)} cm)`);
  }

  problems(): string[] {
    if (!this.off.length) return [];
    return [`his left hand let the two-hander go in ${this.off.length} ticks of his strikes: `
      + `${this.off.slice(0, 6).join(', ')}`];
  }
}

/** Which way he and his body's parts are turned (degrees), as posed. */
function turned(hero: Player): string {
  const joints = hero.model.joints;
  const degrees = (way: Vec3): number => Math.round(180 / Math.PI * Math.atan2(way.x, way.z));
  const faces = (part?: { matrixWorld: Mat4 }): number => (part
    ? degrees(new Vec3(0, 0, 1).transformDirection(part.matrixWorld)) : NaN);
  const ups = [joints?.body, joints?.hips, joints?.chest, joints?.shoulderR, joints?.elbowR]
    .map(part => (part ? Math.round(100 * part.getWorldPosition(new Vec3()).y) : NaN)).join(' ');
  const facing = Math.round(180 / Math.PI * hero.facing);
  return `turned ${facing}, model ${faces(hero.model.root)}, hips ${faces(joints?.hips)}, chest `
    + `${faces(joints?.chest)}, up ${ups}`;
}

/** The beat his arm is posed at (a body it meets holds it back from the cast's own), and where his hand and his blade
 * then are. */
function posed(hero: Player): string {
  const beat = posedBeat(hero);
  const hand = hero.model.joints?.handR?.getWorldPosition(new Vec3());
  if (beat === undefined || !hand) return '';
  const ahead = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const off = hand.sub(hero.pos);
  const right = off.z * ahead.x - off.x * ahead.z;
  const place = [right, hand.y, off.dot(ahead)].map(metres => Math.round(100 * metres)).join(', ');
  return `; posed at ${beat.toFixed(2)}, his hand ${place} (cm: right, up, ahead), ${turned(hero)}`;
}

/** Where each foe's wound is, and its head's and its chest's joints (cm: across, up, along), to tell which it rides
 * on. */
function woundsNow(tick: number): string {
  const said = (at: { x: number; y: number; z: number }): string =>
    [at.x, at.y, at.z].map(value => Math.round(100 * value)).join(' ');
  const wounds = G.enemies.flatMap((foe, i) => {
    const wound = foe.model.kit?.u.uWound.value, joints = foe.model.joints;
    if (!wound?.w || !joints) return [];
    const [head, chest] = [joints.head, joints.chest].map(part => said(part.getWorldPosition(new Vec3())));
    return [`foe ${i} at ${said(wound)}, head ${head}, chest ${chest}`];
  });
  return `wounds ${tick}: ${wounds.join('; ') || 'none'}`;
}

function cutNow(hero: Player, tick: number): string {
  const cast = hero.casting;
  const [foe] = G.enemies.filter(e => e.alive).sort((one, other) =>
    one.pos.distanceTo(hero.pos) - other.pos.distanceTo(hero.pos));
  if (!cast || !foe) return `cut ${tick}: none`;
  const run = cast.run ?? 0;
  const beat = cast.t < cast.fireAt ? (cast.t - run) / (cast.fireAt - run)
    : 1 + (cast.t - cast.fireAt) / (cast.dur - cast.fireAt);
  const from = new Vec3();
  const to = new Vec3();
  const heads = (hero.model.swung ?? []).map(blade => {
    blade.from.getWorldPosition(from);
    blade.to.getWorldPosition(to);
    const places = [0.55, 0.75, 0.95].map(share => {
      const at = from.clone().lerp(to, share);
      return Math.round(100 * (foe.radius - Math.hypot(at.x - foe.pos.x, at.z - foe.pos.z)));
    });
    const ahead = new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
    const off = to.clone().sub(hero.pos);
    const right = off.z * ahead.x - off.x * ahead.z;
    return `${places.join('/')} in, ${to.y.toFixed(2)} m up, ${right.toFixed(2)} right of him, `
      + `${(off.x * ahead.x + off.z * ahead.z).toFixed(2)} ahead`;
  });
  const off = leftOff(hero);
  const left = off === null ? '' : `; left ${Math.round(off)} cm off its grip`;
  const crown = foe.model.head?.getWorldPosition(new Vec3());
  const rocked = crown
    ? `; its head ${Math.round(100 * Math.hypot(crown.x - foe.pos.x, crown.z - foe.pos.z))} cm off its feet` : '';
  const side = foe.pos.clone().sub(hero.pos);
  const foeRight = side.z * Math.sin(hero.facing) - side.x * Math.cos(hero.facing);
  return `cut ${tick}: foe ${foeRight.toFixed(2)} right, ${side.length().toFixed(2)} off; beat `
    + `${beat.toFixed(2)}${cast.fired ? ' fired' : ''}; ${heads.join(' | ')}${left}${posed(hero)}${rocked}; Health `
    + `${Math.round(foe.life)}`;
}

/** One frame of a take, drawn as the player sees it. */
export function capture(lab: Lab, index: number, controls: CleaveInputs | null, plain: boolean, quality: number,
  labels = false,
  panels = false): Pictured {
  const hidden = plain ? frameParts().filter(p => /^(the particles |what's blended:)/.test(p.name)
    && /\(\d+\)$/.test(p.name)) : [];
  const drawing = lab.drawing;
  try {
    lab.drawing = true;
    showPanels(panels);
    showOverlays(labels || panels);
    for (const part of hidden) part.change(false);
    if (plain) dazedField.clear();
    render();
    const frame = canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }));
    controls?.paint(frame, true);
    return { label: String(index).padStart(4, '0'), notes: [], tiles: [
      { view: 'fight', width: frame.width, height: frame.height, png: frame.toDataURL('image/jpeg', quality) },
    ] };
  } finally {
    for (const part of hidden) part.change(true);
    showOverlays(true);
    showPanels(true);
    lab.drawing = drawing;
  }
}

/** The run left for the village, the hero before a dummy of its yard. */
async function yardOf(lab: Lab, distance: number): Promise<void> {
  holdInProfile();
  await inVillage(lab, [YARD.x, YARD.z], 0);
  const { pos } = dummyBy(lab.player);
  const x = YARD.x - pos.x, z = YARD.z - pos.z, away = Math.hypot(x, z) || 1;
  const facing = Math.atan2(-x, -z);
  lab.player.place(new Vec3(pos.x + x / away * distance, pos.y, pos.z + z / away * distance), facing);
  turnBy(facing - Math.PI - cameraYaw());
  settleCamera(lab.player.pos);
}

/** The training dummy nearest him. */
function dummyBy(hero: { pos: Vec3 }): Enemy {
  const dummies = G.enemies.filter(({ def }) => def.dummy);
  if (!dummies.length) throw new Error('lab: cleave: no dummy in the yard');
  return dummies.sort((a, b) => a.pos.distanceTo(hero.pos) - b.pos.distanceTo(hero.pos))[0];
}

/** A take played and filmed: its readings, its problems and its sound. */
export async function showcase(lab: Lab, options: Take): Promise<Report & { audio: string }> {
  // Initial bearing in degrees, centre distance, one held press or two taps.
  const bare = isFistScene(options.encounter) ? options.encounter : undefined;
  const fight = options.encounter === 'fight', sides = options.encounter === 'sides';
  const combo = options.encounter === 'combo';
  const passing = options.weapon === 'Greataxe' || options.weapon === 'Maul';
  const checkJoints = !options.eyes && (combo || options.encounter === 'yard' && passing);
  const marks: [number, number, boolean][] = options.encounter === 'all'
    ? [[0, 2.06, false], [0, 1.29, true], [-65, 1.65, false], [60, 2.31, false], [168, 2.06, false]]
    : options.encounter === 'angles' ? [[-65, 1.65, false], [60, 2.31, false], [168, 2.06, false]]
    : options.encounter === 'chain' ? [[0, 2.06, false]]
    : options.encounter === 'yard' || combo || !!bare || fight || sides || options.encounter === 'push'
    || SCRIPTED.includes(options.encounter) ? [[0, 1.9, true]]
    : options.encounter === 'near' ? [[0, 1.29, false], [0, 1.29, true]] : [[0, 2.06, false], [0, 2.06, true]];
  const factor = options.quarter ? 4 : 1, chain = options.encounter === 'chain', push = options.encounter === 'push',
    script = SCRIPTED.includes(options.encounter) ? options.encounter as Script : undefined, ready = !!script,
    powered = POWERED.includes(options.encounter),
    yard = push || ready || !!bare || fight || sides || combo || options.encounter === 'yard',
      length = bare ? fistsLength(bare) : script ? heldLength(script) : chain ? 230 : yard ? 260 : 126;
  const frames = marks.length * length;
  // The server receives a single JSON string. At 0.96 the 1,260
  // images of a full quarter-speed reel exceeded Node's string limit.
  const quality = options.quarter && marks.length > 3 ? 0.88 : 0.96;
  const rate = 48000, end = frames * (options.quarter ? 4 : 1);
  const scale = time.scale;
  const shake = screenShakeOn();
  const audio = new OfflineAudioContext(2, rate * (end + 1) / 60, rate);
  let rendered: Promise<AudioBuffer> | undefined;
  let watching: CutInView | undefined;
  let restore: (() => void) | undefined;
  const advance = async (i: number) => {
    if (!i) {
      restore = playInto(audio);
      return;
    }
    const boundary = audio.suspend(i / 60);
    if (rendered) void audio.resume();
    else rendered = audio.startRendering();
    await boundary;
  };
  try {
    if (options.plain) setScreenShake(false);
    const step = options.plain ? async () => {} : advance;
    const moments: Pictured[] = [];
    const lines: string[] = [];
    const problems: string[] = [];
    for (const [at, [angle, distance, hold]] of marks.entries()) {
      time.scale = 1;
      await lab.showOn({ width: 1280, height: 720, ratio: 1 });
      const emptyHanded = bare && !isArmedScene(bare);
      await lab.setup({ gear: options.gear ?? 'oneHanded',
        weapon: emptyHanded ? undefined : options.weapon ?? 'Sword',
        wear: options.wear ?? ['chest', 'hands'], rarity: 'legendary',
        view: options.eyes ? 'first'
          : yard && !options.above && script !== 'drag' && script !== 'thrustTop' ? 'third' : 'top' });
      const { biome = 'crypt' } = options;
      await lab.prepareBiome(biome);
      if (G.arena.biome !== biome) G.arena.setBiome(biome);
      const lane = options.encounter === 'crescent' ? laneAmong({ long: 20, wide: 2 }, 5)
        : clearLane([12, 14], 0, { long: 15, wide: 5 });
      const { forward, left } = waysOf(lane.facing);
      const base = new Vec3(lane.at[0], 0, lane.at[1]).addScaledVector(forward, 5);
      const hero = lab.player, start = lane.facing + angle * Math.PI / 180;
      hero.place(base, start);
      const tapOnly = options.encounter === 'near' && !hold;
      turnBy(lane.facing - (yard ? Math.PI : hold || tapOnly ? 1.36 : 2.15) - cameraYaw());
      setZoom(CAMERA.minZoom);
      settleCamera(hero.pos);
      bindKnown(bare ? 'savageFists' : 'cleave');
      if (script === 'block') bindKnown('raiseShield');
      if (script === 'seize') bindKnown('turnabout');
      if (script === 'village') await yardOf(lab, distance);
      // (one that may be moved, turned and thrown down)
      const loose = bare || push || fight || powered || !!script && ['backstab', 'seize', 'lift'].includes(script);
      const foe = script === 'village' ? dummyBy(hero)
        : lab.spawnFoe(loose ? 'husk'
        : yard ? 'dummy' : 'brute', base.clone().addScaledVector(forward, distance), { facing: lane.facing + Math.PI });
      foe.cd = 20;
      // (a fight: one on either side of the first, all three within a swing)
      const others = !fight ? [] : [-1, 1].map((side) => lab.spawnFoe('husk',
        base.clone().addScaledVector(forward, distance * 0.72).addScaledVector(left, side * distance * 0.7),
        { facing: lane.facing + Math.PI }));
      for (const other of others) {
        other.cd = 20;
        other.rooted = 20;
        other.life = 1e6;
      }
      const aside = new BesideHits(hero, others, foe);
      if (fight) foe.rooted = 20;
      if (loose) foe.life = 1e6;
      else foe.rooted = 20;
      await lab.until(() => !foe.spawning, 180, 'no Brute');
      if (script !== 'village') hero.place(base, start);
      const initial = base.clone().addScaledVector(new Vec3(Math.sin(start), 0, Math.cos(start)), 1.4);
      const label = combo ? hero.gear.weapon ?? 'Unarmed' : hold ? 'Sword  /  Hold' : 'Sword  /  Tap';
      const controls = new CleaveInputs(label, options.quarter, true);
      time.scale = 1 / factor;
      const life = foe.life;
      const contact = new TouchToHit(hero, foe);
      const trails: string[] = [];
      const hands = new BothHands();
      const cuts = new HeldChain(hero, foe, others);
      const openers = sides ? new Openers(hero, !!options.eyes) : undefined;
      const shoves = new Shoves(hero, foe);
      const limbs = new LimbPops(hero);
      const inView = options.eyes && !bare ? new CutInView(hero) : undefined;
      watching = inView;
      const body = options.eyes ? undefined : new BodyTurn(hero);
      const steps = yard && !bare && !ready && !push && !sides && !options.eyes ? new StepsUnder(hero) : undefined;
      const strikes = new HeldStrikes(hero, foe, script ?? 'ready', !!options.eyes, !!options.above);
      const pack = powered ? new PowerPack(lab, hero, foe, { forward, left }, strikes.presses, script === 'marked')
        : undefined;
      if (bare === 'pounceBig') await readyBoss('crypt', 5);
      const fists = bare ? new FistShow(lab, hero, foe, bare, { forward, left }) : undefined;
      let finishing = false;
      for (let tick = 0; tick < length * factor; tick++) {
        await step(at * length * factor + tick);
        const t = tick / factor;
        const to = t < 48 && angle ? initial : foe.pos.clone().addScaledVector(left, Math.max(0, 1 - t / 45) * 0.52);
        const [across, past] = strikes.dragged(t);
        to.addScaledVector(left, across).addScaledVector(forward, past);
        const input = { aim: aimInView(hero.pos, to), keys: openers?.input(t).keys ?? [], m2: shieldUp(script, t),
          m0: openers ? openers.input(t).press
          : ready ? strikes.press(t)
          : yard ? !finishing && t >= 9 && t % TAP.every < TAP.held
          : hold ? t >= 9 && t < 43 : (t >= 9 && t < 14) || (!tapOnly && t >= 60 && t < (chain ? 122 : 65)) };
        if (fists) Object.assign(input, { m0: false }, fists.input(t, input.aim));
        const before = foe.life;
        await lab.step(1, () => input);
        if (combo && hero.casting?.motion?.cut === 'overhead') finishing = true;
        limbs.read(t, checkJoints);
        inView?.read(t);
        body?.read(t);
        openers?.read(t);
        steps?.read(t);
        if (!options.eyes) hands.read(hero, t);
        if (options.trace) trails.push(trailNow(hero, t), cutNow(hero, t), woundsNow(t));
        pack?.step(t);
        fists?.read(t);
        if (ready) strikes.read(t, before - foe.life);
        else if (push) {
          shoves.read(t, foe.life < before);
          foe.vel.set(0, 0, 0);
        } else if (yard && !fists) cuts.read(t);
        aside.read(t);
        controls.read(t, input, lab, foe.life < before);
        if (hold || tapOnly || t >= 60) contact.read(t, before - foe.life);
        // (what `marked` reads is who was hit: pictured whole, it took three minutes)
        const pictured = script === 'marked' ? tick % 20 === 0 : (!options.quarter && !options.half) || tick % 2 === 0;
        if (pictured && !options.measure) moments.push(capture(lab, moments.length, controls, options.plain, quality,
          script === 'backstab' || (powered && script !== 'power') || !!bare, script === 'gather'));
      }
      inView?.stop();
      problems.push(...hands.problems());
      if (body) lines.push(body.report());
      if (trails.length) lines.push(trails.join('\n'));
      if (steps) {
        lines.push(steps.report());
        problems.push(...steps.problems());
        if (options.trace) lines.push(steps.trace());
      }
      if (inView && yard && !ready) problems.push(...inView.problems());
      if (inView) problems.push(...inView.sleeves(), ...inView.wrists());
      if (inView && options.trace) lines.push(inView.trace());
      if (fists) {
        lines.push(fists.report());
        problems.push(...fists.problems());
      } else if (ready) {
        lines.push(`${strikes.report()}. ${limbs.report()}`);
        problems.push(...strikes.problems());
        if (pack) {
          lines.push(pack.report());
          problems.push(...pack.problems());
        }
      } else if (push) {
        lines.push(shoves.report());
        problems.push(...shoves.problems());
      } else if (yard) {
        if (fight) {
          lines.push(aside.report());
          problems.push(...aside.problems());
        }
        lines.push(`Tapped on a ${foe.def.name}: ${cuts.report()}. ${limbs.report()}`);
        if (combo && (!finishing || hero.casting)) problems.push('the combo never completed its overhead and recovery');
        if (checkJoints) problems.push(...limbs.problems());
        problems.push(...openers?.problems() ?? cuts.problems(combo));
      }
      lines.push((combo ? 'Tapped combo, ' : tapOnly ? 'Draw only, '
        : hold ? 'Hold, ' : chain ? 'Draw then three linked cuts, ' : 'Draw then attack, ') + angle + ' degrees, '
        + distance + 'm, life change ' + (life - foe.life).toFixed(2) + contact.report());
    }
    const result = { text: lines.join('\n'), moments, problems };
    if (options.plain) return { ...result, audio: '' };
    void audio.resume();
    const buffer = await rendered!;
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const bytes = wavBytes(channels, rate);
    let text = '';
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return { ...result, audio: btoa(text) };
  } finally {
    watching?.stop();
    time.scale = scale;
    if (options.plain) setScreenShake(shake);
    restore?.();
  }
}
