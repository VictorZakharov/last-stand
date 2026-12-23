// The swords' fetching in the live village (world/swordPickup.ts tells it): the donkey, its cart, the crate and Odo out
// of doors built behind the lobby once the smith is, moved with him, what a body meets of them, what's heard and said,
// and Odo's shop shut while he's out, a hero in it seen to the door first (from Kenneth: "Once rack full. Blacksmith
// placed them all in a crate ... Odo comes out, they help place the crate on, and it goes to Odos shop"). Nobody's
// partner is told: each game's own, as its smith is.
import { LitMaterial, Vec3 } from '../engine/api/index.ts';
import { offDuty } from '../chess/villagers';
import { cartSounds } from '../core/sounds/cart';
import { readyFace } from '../core/textures';
import { heroDetail } from '../entities/models/armor';
import { donkeySteps, type Donkey } from '../entities/models/donkey';
import { HERO_HEADS, readyHead } from '../entities/models/head';
import { HeroAsOne } from '../entities/models/heroAsOne';
import { odoTrading } from '../entities/models/merchant';
import { odoOutSteps, type OdoOut } from '../entities/models/odoOut';
import type { Smith } from '../entities/models/smith';
import { G } from '../state';
import type { Model, Obstacle } from '../types';
import { SaidOverhead } from '../ui/saidOverhead';
import { clamp } from '../util';
import { buildCart, buildCrate, CART, type Cart, type Crate } from '../world/donkeyCart';
import { DonkeyTeam, harness } from '../world/donkeyTeam';
import { LeadRope } from '../world/leadRope';
import { byShop, OdoErrand } from '../world/odoErrand';
import type { Forge } from '../world/places/forge';
import { hangShopDoor, swingShopDoor } from '../world/shopDoor';
import type { SmithLife } from '../world/smithLife';
import { smithPacks } from '../world/smithPacks';
import { buildCarried, swordMesh } from '../world/smithTools';
import { LOAD, SwordPickup } from '../world/swordPickup';
import { buildLater, wantedSoon } from './behind';
import { leaveRoom, lockRoom, placeHero, roomHere } from './rooms';

/** heard this near (m: all of it, and nothing) */
const HEARD = { all: 4, none: 24 };
/** how near a hero stands to be waited for (m): by the men, and before the donkey */
const WAY = { man: 0.95, donkey: 0.95 };
/** how long they wait for a hero who won't move before they go on and shoulder past (s) */
const PATIENCE = 6;
/** the hero seen out of the shop: how long after he's told (s), and where he's stood before its door (its own frame) */
const SEEN_OUT = { after: 3, at: { x: -1.75, z: 2.5 } };

interface Crew { donkey: Donkey; cart: Cart; crate: Crate; odo: OdoOut }

/** All of it that moves, built a piece at a time. */
function* crewSteps(at: Forge): Generator<void, Crew, undefined> {
  const donkey = yield* donkeySteps();
  yield;
  const cart = buildCart(at.mats);
  yield;
  const crate = buildCrate(at.mats, swordMesh, LOAD);
  yield;
  return { donkey, cart, crate, odo: yield* odoOutSteps() };
}

/** The fetching at work now, once it's built (a harness's). */
export const pickupNow: { pickup: SwordPickup | null; odo: OdoErrand | null } = { pickup: null, odo: null };

/** its frame, and all of it put back as a run begins */
export interface PickupRun { step(dt: number, seen: boolean): void; reset(): void }

function run({ donkey, cart, crate, odo: figure }: Crew, at: Forge, smith: Smith, life: SmithLife): PickupRun {
  const scene = at.root.parent!, rope = new LeadRope(new LitMaterial({ name: 'donkeyLead', color: 0x8a7650, roughness: 0.95 })), team = new DonkeyTeam(donkey, cart);
  harness(team, scene);
  hangShopDoor(scene);
  scene.add(crate.node, rope.mesh, figure.root);
  const carried = buildCarried(at.mats);
  for (const tool of carried) at.root.add(tool.node);
  life.tools.push(...carried);
  for (const part of [donkey.root, cart.node, crate.node, figure.root]) part.traverse((o) => { o.userData.noMerge = true; });
  figure.root.name = 'odo out';
  new HeroAsOne(figure.root, { root: figure.root } as Model);

  const hero = new Vec3(), v = new Vec3();
  const near = (p: { x: number; z: number }): number => (G.arena.room || !G.player ? 0 : clamp((HEARD.none - Math.hypot(G.player.pos.x - p.x, G.player.pos.z - p.z)) / (HEARD.none - HEARD.all), 0, 1) ** 2);
  // --- what's said, over whose head it is ---
  const over = (body: { root: { visible: boolean }; joints: Smith['joints'] }) => {
    const p = new Vec3();
    return () => (G.mode === 'menu' && !G.arena.room && body.root.visible ? body.joints.head.getWorldPosition(p).setY(p.y + 0.42) : null);
  };
  const words = { odo: new SaidOverhead(over(figure)), smith: new SaidOverhead(over(smith)), within: new SaidOverhead(() => (roomHere() === 'merchant' ? G.arena.rooms.merchant?.odo?.()?.joints.head.getWorldPosition(v).setY(v.y + 0.42) ?? null : null)) };
  // --- his shop: nobody left in it ---
  let told = 0;
  const waited = { donkey: 0, man: 0 };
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
  const pickup = new SwordPickup(team, rope, crate, scene, {
    say(who, line, secs) { words[who].say(line, secs); if (who === 'odo') figure.speak(secs * 0.8); },
    mayLeave,
    knock: (p, hard) => cartSounds.knock(near(p), hard),
    clink: (p) => cartSounds.clink(near(p)),
  });
  const odo = new OdoErrand(figure, scene, pickup);
  pickupNow.pickup = pickup;
  pickupNow.odo = odo;
  life.order = (man) => smithPacks(man, pickup, at.parts, carried);
  lockRoom('merchant', () => (odo.out ? 'Odo’s out. He’s fetching his swords' : null));

  // --- what a body meets of them: the donkey's quarters, the shafts, the cart, and Odo ---
  const bodies: Obstacle[] = [[0.42, 0.34, 1.2], [-0.32, 0.34, 1.2], [-0.95, 0.45, 0.9], [CART.axle.z, 0.74, 1.1], [0, 0.32, 1.8]].map(([, r, h]) => ({ x: 0, z: 99, r, h, moves: true }));
  at.obstacles.push(...bodies);
  const along = [0.42, -0.32, -0.95, CART.axle.z];
  const stands = (): void => {
    along.forEach((z, i) => { const p = team.spot(0, z, v); bodies[i].x = p.x; bodies[i].z = p.z; });
    // (in his shop, he's in nobody's way)
    bodies[4].x = odo.at.x;
    bodies[4].z = figure.root.visible ? odo.at.z : 99;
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

  stands();
  return {
    step(dt, seen) {
      if (told) told += dt;
      hero.copy(G.player.pos);
      const heroHere = !G.arena.room;
      // (whoever stands before them is waited for; a hero come by is looked at)
      const ahead = team.spot(0, team.speed < 0 ? CART.tail - 0.6 : 1.55, v);
      team.blocked = waits('donkey', heroHere && Math.hypot(hero.x - ahead.x, hero.z - ahead.z) < WAY.donkey, dt);
      const off = Math.hypot(hero.x - odo.at.x, hero.z - odo.at.z);
      odo.blocked = waits('man', heroHere && off < WAY.man, dt) ? hero : null;
      odo.guest = heroHere && off < 3.2 ? v.set(hero.x, 1.55, hero.z).clone() : null;
      const by = team.spot(0, 0.8, v), apart = Math.hypot(hero.x - by.x, hero.z - by.z);
      pickup.guest = heroHere && apart < 5 ? new Vec3(hero.x, 1.5, hero.z) : null;
      pickup.step(dt, seen);
      odo.step(dt, seen);
      if (seen) {
        rope.step(dt, donkey);
        swingShopDoor(odo.door);
        hears();
      }
      stands();
      for (const w of Object.values(words)) w.step(dt);
    },
    reset() {
      odo.inside();
      pickup.home();
      swingShopDoor(0);
      for (const w of Object.values(words)) w.hush();
      stands();
    },
  };
}

/** It all queued to be built behind the lobby for the smith at work in `at`, `done` told once it's there. */
export function queuePickup(at: Forge, smith: Smith, life: SmithLife, done: (run: PickupRun) => void): void {
  void Promise.all([readyHead(HERO_HEADS.ranger, heroDetail()), readyFace(HERO_HEADS.ranger.who)])
    .then(() => {
      buildLater('pickup', crewSteps(at), (crew) => done(run(crew, at, smith, life)));
      // (the donkey waits by the forge: there by the time a hero can walk to it)
      wantedSoon('pickup');
    });
}
