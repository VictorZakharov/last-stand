// The swords' fetching in the live village (world/swordPickup.ts tells it): the donkey, its cart, the crates and Odo out
// of doors built behind the lobby once the smith is, moved with him, what a body meets of them, what's heard and said;
// Odo's shop shut while he's out, a hero in it seen to the door first, and open again as he's back at it: whoever's in it
// then sees the two of them come in with the crate, and Odo hang the swords in his rack (from Kenneth: "Once rack full.
// Blacksmith placed them all in a crate ... Odo comes out, they help place the crate on, and it goes to Odos shop"; "you
// should see them both placing it in if you enter home"). It goes by the party's one round (game/forgeRound.ts): what a
// hero does to it, whoever's he is, befalls it on every game at the same step (`rules`, `hears`).
import { LitMaterial, type Node, Vec3 } from '../engine/api/index.ts';
import { BUSY_LINES, errand, overhears } from '../audio/odo';
import type { ForgeVoice } from '../audio/forgeDialogue';
import { forgeLevel, throughForgeDoor } from '../audio/forgeHearing';
import { forgeDialogue } from '../audio/forgeRecordings';
import { speaking, speaksFrom, speechPose, voiceOffset } from '../audio/speech';
import { offDuty, setErrand } from '../chess/villagers';
import { cartSounds } from '../core/sounds/cart';
import { LIES } from '../data/forgeSolids';
import { HAY, STACK, WAITS } from '../data/swordPickup';
import { donkeySteps, type Donkey } from '../entities/models/donkey';
import { askDonkey } from '../entities/models/donkeyParts';
import { HeroAsOne } from '../entities/models/heroAsOne';
import { odoTrading } from '../entities/models/merchant';
import { odoOutSteps, type OdoOut } from '../entities/models/odoOut';
import type { Smith } from '../entities/models/smith';
import { on } from '../events';
import { G } from '../state';
import type { Model, Obstacle } from '../types';
import { SaidOverhead } from '../ui/saidOverhead';
import { onTheMove } from '../world/behindWalls';
import { buildCart, buildCrate, CART, type Cart, CRATE, type Crate } from '../world/donkeyCart';
import { DonkeyHay } from '../world/donkeyHay';
import { DonkeyTeam, harness } from '../world/donkeyTeam';
import { caravanRound } from '../world/castle/bayQueue';
import { swordRun } from '../world/castle/swordRun';
import type { carrierSteps } from '../world/castle/swordCarrier';
import { hourNow } from './clock';
import { LeadRope } from '../world/leadRope';
import { OdoErrand } from '../world/odoErrand';
import type { Forge } from '../world/places/forge';
import { hangShopDoor, swingRoomDoor, swingShopDoor } from '../world/shopDoor';
import { SELLS, ShopRack } from '../world/shopRack';
import { byShop } from '../world/shopWay';
import type { SmithLife } from '../world/smithLife';
import { smithFeeds } from '../world/smithFeeds';
import { smithPacks } from '../world/smithPacks';
import { buildCarried, swordMesh } from '../world/smithTools';
import { LOAD, type PickupStands, SwordPickup } from '../world/swordPickup';
import { buildLater, wantedSoon } from './behind';
import { type About, forgeRound, InTheWay, nearestTo, odoFree, odoSaid, onOdoSays } from './forgeRound';
import { leaveRoom, lockRoom, placeHero, roomHere } from './rooms';

/** heard this near (m) */
const HEARD = 24;
/** how near a hero stands to be waited for (m): before the donkey, or by a shared load */
const WAY = { donkey: 0.95, crate: 0.9 };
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
function* crewSteps(at: Forge): Generator<void | Promise<void>, Crew, undefined> {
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
export const pickupNow: {
  pickup: SwordPickup | null; odo: OdoErrand | null; rack: ShopRack | null;
  heard?: (who: 'odo' | 'smith') => ForgeVoice | null;
} = { pickup: null, odo: null, rack: null };

/** What of it goes by the round (game/forgeRound.ts), and its frame. */
export interface PickupRun {
  /** a frame begun: what the `heroes` about do to it, said by the game that leads; `shown` while the village is */
  rules(dt: number, shown: boolean, heroes: readonly About[], smithBlocked: boolean): void;
  /** a step of the donkey, the crate and Odo; at the `last` of its frame they're drawn as they stand */
  tick(dt: number, time: number, last: boolean): void;
  /** `what` befell it (`rules`) */
  hears(what: string, how: readonly number[]): void;
  /** drawn, `gone` s of its own since the last frame; `unseen`, run through on the way to where the party is */
  draw(dt: number, gone: number, unseen: boolean): void;
  /** nobody in its way any more, till they're told of afresh (as a lap of the round begins) */
  clears(): void;
  /** nothing of it is under way; as it stands then, and put so */
  readonly idle: boolean;
  stands(): { pickup: PickupStands; rack: (1 | -1)[] };
  put(pickup: PickupStands, rack: readonly (1 | -1)[]): void;
  /** the hero's in Odo's shop, the men drawn in it */
  readonly within: boolean;
  /** whether what stands at (x, z) of the village is seen from where the hero is */
  sees(x: number, z: number): boolean;
}

function run({ donkey, cart, pile, crates, lowest, odo: figure }: Crew, at: Forge, smith: Smith, life: SmithLife, ground: Node): PickupRun {
  const scene = at.root.parent!, rope = new LeadRope(new LitMaterial({ name: 'donkeyLead', color: 0x8a7650, roughness: 0.95 })), team = new DonkeyTeam(donkey, cart);
  harness(team, scene);
  hangShopDoor(scene);
  scene.add(rope.mesh, lowest.node);
  lowest.swords.forEach((sword) => { sword.visible = false; });
  lowest.node.position.set(STACK.x, LIES, STACK.z);
  lowest.node.rotation.y = STACK.yaw;
  const carried = buildCarried(at.mats, 'sword'), racking = buildCarried(at.mats, 'racked sword'), rack = new ShopRack(at.mats);
  at.root.add(carried.node);
  life.tools.push(carried);
  for (const part of [donkey.root, cart.node, ...crates.map((c) => c.node), figure.root]) part.traverse((o) => { o.userData.noMerge = true; });
  figure.root.name = 'odo out';
  new HeroAsOne(figure.root, { root: figure.root } as Model);

  /** where this game's hero is of the village */
  const hero = new Vec3(0, 0, 99), v = new Vec3();
  // --- what's said, over whose head it is ---
  const over = (body: { root: { visible: boolean }; joints: Smith['joints'] }) => {
    const p = new Vec3();
    return () => (G.mode === 'menu' && (!G.arena.room || pickup.stage.room) && body.root.visible ? body.joints.head.getWorldPosition(p).setY(p.y + 0.42) : null);
  };
  const words = { odo: new SaidOverhead(over(figure)), smith: new SaidOverhead(over(smith)), within: new SaidOverhead(() => (roomHere() === 'merchant' ? G.arena.rooms.merchant?.odo?.()?.joints.head.getWorldPosition(v).setY(v.y + 0.42) ?? null : null)) };
  // --- his shop: nobody left in it ---
  let told = 0;
  /** This game's hero seen out of the shop as Odo's called for (each game sees to its own; he goes once nobody's left). */
  const seesOut = (dt: number): void => {
    if (roomHere() !== 'merchant' || !(odo.called || odo.shut) || offDuty('odo') || (odo.called && odoTrading())) { told = 0; return; }
    if (!told && odo.called) words.within.say('I’m off to fetch my swords. Out you go, I’m locking up!', SEEN_OUT.after);
    told += dt;
    if (odo.called && told < SEEN_OUT.after) return;
    told = 0;
    leaveRoom();
    const out = byShop(SEEN_OUT.at.x, SEEN_OUT.at.z);
    placeHero({ x: out.x, z: out.z, facing: Math.atan2(byShop(0, 0.6).x - out.x, byShop(0, 0.6).z - out.z) });
  };
  // (heard as near as the hero is to it, and only where he'd see it too)
  const audible = (p: { x: number; z: number }): boolean => !forgeRound.unseen && !!G.player && !G.arena.hallShown &&
    (!G.arena.room || !!pickup.stage.room) && pickup.stage.sees(p.x, p.z);
  const near = (p: { x: number; z: number }): number =>
    audible(p) ? forgeLevel(p.x - hero.x, p.z - hero.z, HEARD) : 0;
  const withinEarshot = (p: { x: number; z: number }): boolean =>
    audible(p) && Math.hypot(p.x - hero.x, p.z - hero.z) < HEARD;
  let talking: 'odo' | 'smith' | undefined;
  let warmed = false;
  const heard = (who: 'odo' | 'smith'): ForgeVoice | null => {
    if (speaking() || !audible(who === 'odo' ? odo.at : life.stands)) return null;
    // VoiceRoom handles distance. Only fade the last four metres to the village cutoff here.
    const offset = voiceOffset((who === 'odo' ? figure : smith).joints.head);
    const muffle = throughForgeDoor(offset);
    const apart = Math.hypot(offset[0], offset[1], offset[2]);
    if (apart >= HEARD) return null;
    return { room: pickup.stage.room ? 'merchant' : null, offset, muffle, volume: Math.min(1, (HEARD - apart) / 4) };
  };
  const pickup = new SwordPickup(team, rope, crates, scene, {
    say(who, line, secs) {
      if (forgeRound.unseen) return;
      words[who].say(line, secs);
      if (who === 'odo') figure.speak(secs * .8);
      talking = who;
      void forgeDialogue.say(who, line, secs, heard(who));
    },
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
  Object.assign(pickupNow, { pickup, odo, rack, heard });
  const hay = pickup.hay = pile;
  stage.node.add(hay.node);
  // (what he has in his arms is his own ground's, as his tools are)
  ground.add(hay.armful);
  // Wall and doorway culls keep the first bounds they read. None of this team stays
  // on its starting plot, even the men and crates that move into Odo's room.
  for (const part of [donkey.root, cart.node, rope.mesh, stage.node, carried.node]) onTheMove(part);
  type Carrier = ReturnType<typeof carrierSteps> extends Generator<unknown, infer T, unknown> ? T : never;
  let driver: Carrier | undefined, requested = false;
  let run: ReturnType<typeof swordRun> = null;
  const carrier = solidCarrier();
  function solidCarrier(): Obstacle {
    const body = { x: 0, z: 99, r: 0.32, h: 1.8, moves: true };
    at.obstacles.push(body);
    return body;
  }
  const supply = (dt: number, shown: boolean) => {
    // On entering a running game, seek directly to this consignment's actual leg.
    run = swordRun(caravanRound(hourNow()));
    if (run && !requested) {
      requested = true;
      const { index } = run;
      void import('../world/castle/swordCarrier').then(({ carrierSteps }) => {
        const job = carrierSteps(scene, at, pickup, index);
        function* build() {
          for (;;) {
            const step = job.next();
            if (step.done) return step.value;
            yield step.value && Promise.resolve(step.value).then(() => undefined);
          }
        }
        buildLater('armoury carrier', build(), body => { driver = body; });
        wantedSoon('armoury carrier');
      });
    }
    const away = run?.phase === 'castle', moving = run?.phase === 'street';
    if (!away && !moving && pickup.castleRun) {
      team.place(WAITS.x, WAITS.z, WAITS.yaw);
      team.mood.led = 0;
    }
    if (run?.phase === 'street') {
      const p = run.team;
      const angle = p.yaw - team.yaw;
      team.follow(p, p.speed, p.travel, Math.atan2(Math.sin(angle), Math.cos(angle)));
      team.draw(dt, shown);
    }
    pickup.castleRun = !!(moving || away);
    donkey.root.visible = cart.node.visible = rope.mesh.visible = !away;
    const person = driver?.(run, dt, shown);
    carrier.z = person?.z ?? 99;
    carrier.x = person?.x ?? 0;
  };
  life.feed = function* (man, lasts) {
    if (!run) yield* smithFeeds(man, pickup, hay, lasts);
  };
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
    along.forEach((z, i) => { const p = team.spot(0, z, v); bodies[i].x = p.x; bodies[i].z = run?.phase === 'castle' ? 99 : p.z; });
    const room = stage.room ? G.arena.rooms.merchant : null;
    if (room && !room.obstacles.includes(indoors[0])) room.obstacles.push(...indoors);
    const crate = pickup.shop ?? pickup.box, floor = crate.on === 'floor' || crate.on === 'hands';
    const { x, z } = life.stands, [a, b] = room ? [indoors[0], indoors[2]] : [man, load];
    put(a, odo.at.x, odo.at.z, odo.out && figure.root.visible);
    put(b, crate.at.x, crate.at.z, floor && stage.sees(crate.at.x, crate.at.z));
    if (room) put(indoors[1], x, z, stage.sees(x, z));
  };
  const planted = donkey.legs.map(() => true);
  const hearsIt = (): void => {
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
  let away = false, speaker = -1;
  speaksFrom('odo', () => (odo.out ? figure.joints.head : null));
  const counter = (): void => {
    const own = G.arena.rooms.merchant?.odo?.();
    if (own) own.root.visible = !odo.out;
    // (his day begun anew by each game was another on every screen)
    if (away && !odo.out && own?.life.arrivals) own.life.backAtDesk();
    away = odo.out;
    // (what he has a breath for as he works, and what of it is so: audio/odo.ts)
    const { shop } = pickup, talks = pickup.heard('odo is by') && !odo.alone;
    errand.speaks = odo.out && !odo.shut && !talks;
    errand.swords = !(odo.alone && shop && !shop.full && !racking.taken);
    errand.donkey = Math.hypot(team.x - door.x, team.z - door.z) < AT_DOOR;
    figure.voiced = odo.out && stage.room ? speechPose('odo') : null;
    setErrand('odo', odo.out ? (odo.shut ? BUSY.out : BUSY.back) : null);
  };

  // --- what befalls it, by the heroes' doing: said by the game that leads, heard by each at the same step ---
  const now = { odo: new InTheWay(), donkey: 0, crate: 0 };
  const frame = { dt: 0, shown: false };
  const drawn = (): void => pickup.draw(frame.dt, frame.shown);
  let selling = 0;
  const hears: Record<string, (how: readonly number[]) => void> = {
    'odo blocked': (how) => { odo.blocked = how.length ? new Vec3(how[0], 0, how[1]) : null; now.odo.was = how; },
    'donkey blocked': ([on]) => { team.blocked = !!on; now.donkey = on; },
    'crate held': ([on]) => { pickup.held = !!on; now.crate = on; },
    // (the last load's all sold)
    'odo off': () => { rack.fill([]); odo.setsOut(); },
    'crate back': () => pickup.returns(),
    sold: () => rack.sell(),
    says: ([line, slot]) => { odo.saying = BUSY_LINES[line]?.long ?? 0; speaker = slot; },
  };
  const befalls = (what: string, ...how: number[]): void => forgeRound.befalls(what, ...how);
  errand.said = (line) => { odoSaid(line); befalls('says', line, G.player.slot); };
  onOdoSays((line, slot) => { overhears(line); befalls('says', line, slot); });

  moved();
  stands();
  return {
    get within() { return !!stage.room; },
    sees: (x, z) => stage.sees(x, z),
    rules(dt, shown, heroes, smithBlocked) {
      supply(dt, shown);
      moved();
      Object.assign(frame, { dt, shown });
      seesOut(dt);
      const own = heroes.find((he) => he.here);
      if (own) hero.set(own.x, 0, own.z);
      // (whoever stands before them is waited for; a hero come by is looked at)
      const { box } = pickup, by = odo.out ? odo.inWay(heroes) : null;
      // A stopped backing team still needs to watch its tail. Keep both men with their load.
      const before = team.spot(0, pickup.backing ? CART.tail - 0.6 : 1.55, v);
      const donkeyMet = !!nearestTo(heroes, before.x, before.z, WAY.donkey) || (team.going && (!!by || smithBlocked));
      const smithAt = life.stands;
      const crateMet = box.on === 'hands' && (!!nearestTo(heroes, box.at.x, box.at.z, WAY.crate + CRATE.long / 4)
        || !!nearestTo(heroes, odo.at.x, odo.at.z, WAY.crate) || !!nearestTo(heroes, smithAt.x, smithAt.z, WAY.crate));
      const looks = odo.saying > 0 ? heroes.find((he) => he.slot === speaker) ?? null : nearestTo(heroes, odo.at.x, odo.at.z, 3.2);
      odo.guest = looks && new Vec3(looks.x, 1.55 + odo.floor(), looks.z);
      const head = team.spot(0, 0.8, v), near = nearestTo(heroes, head.x, head.z, 5);
      pickup.guest = near && new Vec3(near.x, 1.5, near.z);
      if (!forgeRound.leads) return;
      const at = now.odo.tells(by);
      if (at) befalls('odo blocked', ...at);
      if (+donkeyMet !== now.donkey) befalls('donkey blocked', +donkeyMet);
      if (+crateMet !== now.crate) befalls('crate held', +crateMet);
      if (odo.called && odoFree(heroes)) befalls('odo off');
      const inShop = heroes.some((he) => he.shop);
      if (pickup.spent && !inShop && !odo.out && !nearestTo(heroes, STACK.x, STACK.z, SEES_STACK)) befalls('crate back');
      selling = inShop || odo.out || !rack.hung ? 0 : selling + dt;
      if (selling > SELLS) { selling = 0; befalls('sold'); }
    },
    tick(dt, time, last) {
      pickup.tick(dt, time);
      if (last) drawn();
      odo.tick(dt);
    },
    hears(what, how) { hears[what]?.(how); },
    draw(dt, gone, unseen) {
      const { shown } = frame, here = !unseen && (shown || !!stage.room);
      if (unseen) pickup.draw(dt, false); else if (!gone) drawn();
      odo.draw(dt, gone, here, () => stage.sees(odo.at.x, odo.at.z));
      rack.node.visible = !!stage.room;
      counter();
      if (shown) {
        if (run?.phase !== 'castle') rope.step(dt, donkey);
        swingShopDoor(pickup.door);
        if (run?.phase !== 'castle') hearsIt();
      }
      if (stage.room) swingRoomDoor(stage.room, pickup.door);
      stands();
      for (const w of Object.values(words)) if (unseen) w.hush(); else w.step(dt);
      if (!odo.out) warmed = false;
      else if (!warmed && !unseen && (withinEarshot(odo.at) || withinEarshot(life.stands))) {
        warmed = true;
        void forgeDialogue.warm();
      }
      if (talking) {
        forgeDialogue.step(!unseen && G.mode === 'menu' ? heard(talking) : null);
        if (!forgeDialogue.active) talking = undefined;
      }
    },
    clears() {
      now.odo.was = [];
      now.donkey = now.crate = 0;
      odo.blocked = null;
      team.blocked = pickup.held = false;
    },
    get idle() { return pickup.idle && !odo.out; },
    stands: () => ({ pickup: pickup.stands(), rack: [...rack.lies] }),
    put(left, lies) {
      odo.inside();
      pickup.home(left);
      rack.fill(lies);
      this.clears();
      counter();
      swingShopDoor(0);
      for (const w of Object.values(words)) w.hush();
      forgeDialogue.stop();
      stands();
    },
  };
}

/** It all queued to be built behind the lobby for the smith at work in `at`, his `ground` under him, `done` told once it's there. */
export function queuePickup(at: Forge, smith: Smith, life: SmithLife, ground: Node, done: (run: PickupRun) => void): void {
  void askDonkey()
    .then(() => {
      buildLater('pickup', crewSteps(at), (crew) => done(run(crew, at, smith, life, ground)));
      // (the donkey waits by the forge: there by the time a hero can walk to it)
      wantedSoon('pickup');
    });
}
