// The swords' fetching in the live village (world/swordPickup.ts tells it): the donkey, its cart, the crates and Odo out
// of doors built behind the lobby once the smith is, moved with him, what a body meets of them, what's heard and said;
// Odo's shop shut while he's out, a hero in it seen to the door first, and open again as he's back at it: whoever's in it
// then sees the two of them come in with the crate, and Odo hang the swords in his rack (from Kenneth: "Once rack full.
// Blacksmith placed them all in a crate ... Odo comes out, they help place the crate on, and it goes to Odos shop"; "you
// should see them both placing it in if you enter home"). Nobody's partner is told: each game's own, as its smith is.
import { LitMaterial, type Node, Vec3 } from '../engine/api/index.ts';
import { errand } from '../audio/odo';
import { addressing, speaksFrom, speechPose } from '../audio/speech';
import { offDuty, setErrand } from '../chess/villagers';
import { cartSounds } from '../core/sounds/cart';
import { readyFace } from '../core/textures';
import { HAY, STACK } from '../data/swordPickup';
import { heroDetail } from '../entities/models/armor';
import { donkeySteps, type Donkey } from '../entities/models/donkey';
import { askDonkey } from '../entities/models/donkeyParts';
import { HERO_HEADS, readyHead } from '../entities/models/head';
import { HeroAsOne } from '../entities/models/heroAsOne';
import { odoTrading } from '../entities/models/merchant';
import { odoOutSteps, type OdoOut } from '../entities/models/odoOut';
import type { Smith } from '../entities/models/smith';
import { on } from '../events';
import { G } from '../state';
import type { Model, Obstacle } from '../types';
import { SaidOverhead } from '../ui/saidOverhead';
import { clamp } from '../util';
import { buildCart, buildCrate, CART, type Cart, CRATE, type Crate } from '../world/donkeyCart';
import { DonkeyHay } from '../world/donkeyHay';
import { DonkeyTeam, harness } from '../world/donkeyTeam';
import { LeadRope } from '../world/leadRope';
import { OdoErrand } from '../world/odoErrand';
import type { Forge } from '../world/places/forge';
import { hangShopDoor, swingRoomDoor, swingShopDoor } from '../world/shopDoor';
import { ShopRack } from '../world/shopRack';
import { byShop } from '../world/shopWay';
import type { SmithLife } from '../world/smithLife';
import { smithFeeds } from '../world/smithFeeds';
import { smithPacks } from '../world/smithPacks';
import { buildCarried, swordMesh } from '../world/smithTools';
import { LOAD, SwordPickup } from '../world/swordPickup';
import { buildLater, wantedSoon } from './behind';
import { leaveRoom, lockRoom, placeHero, roomHere } from './rooms';

/** heard this near (m: all of it, and nothing) */
const HEARD = { all: 4, none: 24 };
/** how near a hero stands to be waited for (m): by the men, before the donkey, and by the crate between them */
const WAY = { man: 0.95, donkey: 0.95, crate: 0.85 };
/** how long they wait for a hero who won't move before they go on and shoulder past (s) */
const PATIENCE = 2.5;
/** the hero seen out of the shop: how long after he's told (s), and where he's stood before its door (its own frame) */
const SEEN_OUT = { after: 3, at: { x: -1.75, z: 2.5 } };
/** where a hero who comes in as the crate does is stood (the shop's frame) */
const ASIDE = { x: 1.25, z: 0.75 };
/** what Odo's counter says while he's at it */
const BUSY = { out: 'Out fetching his swords', back: 'Busy with his swords. Just a moment' };
/** the donkey this near his door is met by whoever goes out by it (m) */
const AT_DOOR = 9;
/** near enough to notice a crate come back on the forge's stack (m) */
const SEES_STACK = 22;

interface Crew { donkey: Donkey; cart: Cart; pile: DonkeyHay; crates: [Crate, Crate]; lowest: Crate; odo: OdoOut }

/** All of it that moves, built a piece at a time. */
function* crewSteps(at: Forge): Generator<void, Crew, undefined> {
  const donkey = yield* donkeySteps();
  yield;
  const cart = buildCart(at.mats);
  yield;
  const crate = (): Crate => buildCrate(at.mats, swordMesh, LOAD);
  const first = crate();
  yield;
  const second = crate();
  yield;
  const lowest = crate();
  yield;
  const pile = new DonkeyHay(at.mats, donkey);
  yield;
  return { donkey, cart, pile, crates: [first, second], lowest, odo: yield* odoOutSteps() };
}

/** The fetching at work now, once it's built (a harness's). */
export const pickupNow: { pickup: SwordPickup | null; odo: OdoErrand | null; rack: ShopRack | null } = { pickup: null, odo: null, rack: null };

/** its frame, and all of it put back as a run begins */
export interface PickupRun {
  step(dt: number, shown: boolean): void;
  reset(): void;
  /** the hero's in Odo's shop, the men drawn in it */
  readonly within: boolean;
  /** whether what stands at (x, z) of the village is seen from where the hero is */
  sees(x: number, z: number): boolean;
  /** where the hero is of the village, his place in the shop as it lies there */
  hero(out: Vec3): Vec3;
}

function run({ donkey, cart, pile, crates, lowest, odo: figure }: Crew, at: Forge, smith: Smith, life: SmithLife, ground: Node): PickupRun {
  const scene = at.root.parent!, rope = new LeadRope(new LitMaterial({ name: 'donkeyLead', color: 0x8a7650, roughness: 0.95 })), team = new DonkeyTeam(donkey, cart);
  harness(team, scene);
  hangShopDoor(scene);
  scene.add(rope.mesh, lowest.node);
  lowest.swords.forEach((sword) => { sword.visible = false; });
  lowest.node.position.set(STACK.x, 0.016, STACK.z);
  lowest.node.rotation.y = STACK.yaw;
  const carried = buildCarried(at.mats, 'sword'), racking = buildCarried(at.mats, 'racked sword'), rack = new ShopRack(at.mats);
  at.root.add(carried.node);
  life.tools.push(carried);
  for (const part of [donkey.root, cart.node, ...crates.map((c) => c.node), figure.root]) part.traverse((o) => { o.userData.noMerge = true; });
  figure.root.name = 'odo out';
  new HeroAsOne(figure.root, { root: figure.root } as Model);

  const hero = new Vec3(), v = new Vec3();
  // --- what's said, over whose head it is ---
  const over = (body: { root: { visible: boolean }; joints: Smith['joints'] }) => {
    const p = new Vec3();
    return () => (G.mode === 'menu' && (!G.arena.room || pickup.stage.room) && body.root.visible ? body.joints.head.getWorldPosition(p).setY(p.y + 0.42) : null);
  };
  const words = { odo: new SaidOverhead(over(figure)), smith: new SaidOverhead(over(smith)), within: new SaidOverhead(() => (roomHere() === 'merchant' ? G.arena.rooms.merchant?.odo?.()?.joints.head.getWorldPosition(v).setY(v.y + 0.42) ?? null : null)) };
  // --- his shop: nobody left in it ---
  let told = 0;
  const waited = { donkey: 0, man: 0, crate: 0 };
  /** `who` waits for a hero in the way (`met`), as long as patience lasts, and begins again once the way was clear a while */
  const waits = (who: keyof typeof waited, met: boolean, dt: number): boolean => {
    waited[who] = met ? waited[who] + dt : Math.max(0, waited[who] - dt * 2);
    return met && waited[who] < PATIENCE;
  };
  const mayLeave = (): boolean => {
    if (roomHere() !== 'merchant') { told = 0; return !offDuty('odo'); }
    if (odoTrading() || offDuty('odo')) return false;
    if (!told) { words.within.say('I’m off to fetch my swords. Out you go, I’m locking up!', SEEN_OUT.after); told = 0.001; }
    if (told < SEEN_OUT.after) return false;
    told = 0;
    leaveRoom();
    const out = byShop(SEEN_OUT.at.x, SEEN_OUT.at.z);
    placeHero({ x: out.x, z: out.z, facing: Math.atan2(byShop(0, 0.6).x - out.x, byShop(0, 0.6).z - out.z) });
    return true;
  };
  // (heard as near as the hero is to it, and only where he'd see it too)
  const near = (p: { x: number; z: number }): number => (!G.player || (G.arena.room && !pickup.stage.room) || !pickup.stage.sees(p.x, p.z) ? 0
    : clamp((HEARD.none - Math.hypot(hero.x - p.x, hero.z - p.z)) / (HEARD.none - HEARD.all), 0, 1) ** 2);
  const pickup = new SwordPickup(team, rope, crates, scene, {
    say(who, line, secs) { words[who].say(line, secs); if (who === 'odo') figure.speak(secs * 0.8); },
    mayLeave,
    knock: (p, hard) => cartSounds.knock(near(p), hard),
    clink: (p) => cartSounds.clink(near(p)),
  });
  const { stage } = pickup;
  stage.node.add(ground, figure.root, racking.node, rack.node);
  const odo = new OdoErrand(figure, stage.node, pickup, racking, {
    glove: (i, on) => figure.glove(i, on),
    hang: (k, to) => rack.hang(k, to),
    get hung() { return rack.hung; },
  });
  Object.assign(pickupNow, { pickup, odo, rack });
  const hay = pickup.hay = pile;
  stage.node.add(hay.node);
  // (what he has in his arms is his own ground's, as his tools are)
  ground.add(hay.armful);
  life.feed = (man, lasts) => smithFeeds(man, pickup, hay, lasts);
  life.order = (man) => smithPacks(man, pickup, at.parts, carried);
  lockRoom('merchant', () => (odo.shut ? 'Odo’s out. He’s fetching his swords' : null));

  /** the men and the crate drawn in the shop's room while the hero's in it; back to the village the moment he leaves */
  const moved = (): void => {
    const room = roomHere() === 'merchant' ? G.arena.rooms.merchant?.group ?? null : null;
    stage.show(room);
    stage.node.updateMatrixWorld(true);
  };
  on('roomLeft', () => stage.show(null));
  // (come in ahead of them, he's stood out of the crate's way, looking to the door they carry it in by)
  on('roomEntered', (id) => {
    if (id !== 'merchant' || !odo.out || pickup.heard('in: down')) return;
    placeHero({ ...ASIDE, facing: Math.atan2(-0.4 - ASIDE.x, 3.2 - ASIDE.z) });
  });

  // --- what a body meets of them: the donkey's quarters, the shafts, the cart, Odo, the crate, and the stack ---
  const solid = (r: number, h: number): Obstacle => ({ x: 0, z: 99, r, h, moves: true });
  const bodies = [solid(0.34, 1.2), solid(0.34, 1.2), solid(0.45, 0.9), solid(0.74, 1.1)], along = [0.42, -0.32, -0.95, CART.axle.z];
  const [man, load] = [solid(0.32, 1.8), solid(0.4, 0.6)];
  at.obstacles.push(...bodies, man, load, { x: STACK.x, z: STACK.z, r: 0.42, h: 0.8 }, { x: HAY.crib.x, z: HAY.crib.z, r: 0.44, h: 0.6 });
  // (and in his shop's room, a list of its own: Odo, the smith, the crate)
  const indoors = [solid(0.32, 1.8), solid(0.34, 1.8), solid(0.4, 0.6)];
  const put = (body: Obstacle, x: number, z: number, there: boolean): void => {
    if (!there) { body.z = 99; return; }
    if (stage.room) { stage.node.localToWorld(v.set(x, 0, z)); body.x = v.x; body.z = v.z; } else { body.x = x; body.z = z; }
  };
  const stands = (): void => {
    along.forEach((z, i) => { const p = team.spot(0, z, v); bodies[i].x = p.x; bodies[i].z = p.z; });
    const room = stage.room ? G.arena.rooms.merchant : null;
    if (room && !room.obstacles.includes(indoors[0])) room.obstacles.push(...indoors);
    const crate = pickup.shop ?? pickup.box, floor = crate.on === 'floor' || (crate.on === 'hands' && waited.crate < PATIENCE);
    const { x, z } = life.stands, [a, b] = room ? [indoors[0], indoors[2]] : [man, load];
    put(a, odo.at.x, odo.at.z, odo.out && figure.root.visible && waited.man < PATIENCE);
    put(b, crate.at.x, crate.at.z, floor && stage.sees(crate.at.x, crate.at.z));
    if (room) put(indoors[1], x, z, stage.sees(x, z) && waited.man < PATIENCE);
  };
  const planted = donkey.legs.map(() => true);
  const hears = (): void => {
    const by = near(team.heart(v));
    donkey.legs.forEach((leg, i) => {
      const down = leg.step < 0;
      if (down && !planted[i]) cartSounds.hoof(by);
      planted[i] = down;
    });
    if (Math.abs(team.speed) > 0.12) cartSounds.wheels(by, Math.min(1, Math.abs(team.speed)));
  };
  /** he's at his counter or he's out, never both */
  const door = byShop(0, 0);
  let away = false;
  speaksFrom('odo', () => (odo.out ? figure.joints.head : null));
  const counter = (): void => {
    const own = G.arena.rooms.merchant?.odo?.();
    if (own) own.root.visible = !odo.out;
    if (odo.out !== away) {
      away = odo.out;
      if (!away) own?.openShop();
      // (the last load's all sold)
      if (away) rack.empty();
    }
    // (what he has a breath for as he works, and what of it is so: audio/odo.ts)
    const { shop } = pickup, talks = pickup.heard('odo is by') && !odo.alone;
    errand.speaks = odo.out && !odo.shut && !talks;
    errand.swords = !(odo.alone && shop && !shop.full && !racking.node.visible);
    errand.donkey = Math.hypot(team.x - door.x, team.z - door.z) < AT_DOOR;
    odo.speaking = odo.out && !!stage.room && addressing('odo');
    figure.voiced = odo.speaking ? speechPose('odo') : null;
    setErrand('odo', odo.out ? (odo.shut ? BUSY.out : BUSY.back) : null);
  };

  moved();
  stands();
  return {
    get within() { return !!stage.room; },
    sees: (x, z) => stage.sees(x, z),
    hero: (out) => (stage.room ? stage.node.worldToLocal(out.copy(G.player.pos)) : out.copy(G.player.pos)),
    step(dt, shown) {
      moved();
      if (told) told += dt;
      this.hero(hero);
      const heroHere = shown || !!stage.room, seen = (p: { x: number; z: number }): boolean => heroHere && stage.sees(p.x, p.z);
      const off = (p: { x: number; z: number }): number => Math.hypot(hero.x - p.x, hero.z - p.z);
      // (whoever stands before them is waited for; a hero come by is looked at)
      team.blocked = waits('donkey', shown && off(team.spot(0, team.speed < 0 ? CART.tail - 0.6 : 1.55, v)) < WAY.donkey, dt);
      odo.blocked = waits('man', heroHere && off(odo.at) < WAY.man, dt) ? hero : null;
      odo.guest = heroHere && (odo.speaking || off(odo.at) < 3.2) ? new Vec3(hero.x, 1.55 + odo.floor(), hero.z) : null;
      const { box } = pickup;
      pickup.held = waits('crate', heroHere && box.on === 'hands' && Math.min(off(box.at) - CRATE.long / 4, off(odo.at)) < WAY.crate, dt);
      pickup.guest = shown && off(team.spot(0, 0.8, v)) < 5 ? new Vec3(hero.x, 1.5, hero.z) : null;
      pickup.watched = shown && off(STACK) < SEES_STACK;
      pickup.step(dt, shown);
      odo.step(dt, heroHere, () => seen(odo.at));
      rack.step(dt, !!stage.room, odo.out);
      counter();
      if (shown) {
        rope.step(dt, donkey);
        swingShopDoor(pickup.door);
        hears();
      }
      if (stage.room) swingRoomDoor(stage.room, pickup.door);
      stands();
      for (const w of Object.values(words)) w.step(dt);
    },
    reset() {
      stage.show(null);
      odo.inside();
      pickup.home();
      rack.empty();
      counter();
      swingShopDoor(0);
      for (const w of Object.values(words)) w.hush();
      stands();
    },
  };
}

/** It all queued to be built behind the lobby for the smith at work in `at`, his `ground` under him, `done` told once it's there. */
export function queuePickup(at: Forge, smith: Smith, life: SmithLife, ground: Node, done: (run: PickupRun) => void): void {
  void Promise.all([askDonkey(), readyHead(HERO_HEADS.ranger, heroDetail()), readyFace(HERO_HEADS.ranger.who)])
    .then(() => {
      buildLater('pickup', crewSteps(at), (crew) => done(run(crew, at, smith, life, ground)));
      // (the donkey waits by the forge: there by the time a hero can walk to it)
      wantedSoon('pickup');
    });
}
