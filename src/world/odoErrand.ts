// Odo's share of a load of swords (world/swordPickup.ts): out of his shop and its door shut behind him, over the village
// to the forge, a pat for the donkey, a word with the smith, the crate carried to the cart between them and pushed onto
// it by him, the donkey led to his shop with the smith beside, the crate carried in, goodbye, and the swords hung in his
// rack (odoRacks.ts). In the village's frame.
import type { Node } from '../engine/api/index.ts';
import { Vec3 } from '../engine/api/index.ts';
import { CARRIED_IN, GOODBYE, MEETS, ODO_COMES, ODO_NEARS, type Place } from '../data/swordPickup';
import { smooth } from '../util';
import { tailboard } from './cartTailboard';
import { takesEnd, takesRope } from './crateCarry';
import { CART, CRATE } from './donkeyCart';
import type { Doer, Work } from './errands';
import { leadsDonkey } from './leadsDonkey';
import { type Racks, racksThem } from './odoRacks';
import { opensDoor, shutsDoor } from './shopDoorway';
import { byShop, inShop } from './shopWay';
import type { Hilted } from './smithTools';
import type { Man, SwordPickup } from './swordPickup';
import { farewell, talks } from './swordTalk';
import { Villager } from './villager';

const V = (x = 0, y = 0, z = 0): Vec3 => new Vec3(x, y, z);
/** his walk (m/s): brisker than the smith's; and in and out of his door */
const PACE = { walks: 1.32, door: 0.8 }, VILLAGE: Place = { x: 0, z: 0, yaw: 0 };

/** how much of his pace he keeps at his work as he speaks */
const SPOKEN = 0.22;

export class OdoErrand extends Villager {
  /** at his errand: he isn't at his counter; and his shop shut till he's back at it */
  out = false;
  shut = false;
  /** how much longer he's saying something to a hero in his shop (s): turned to them as he goes on, and slower at what's
   *  his alone to do */
  saying = 0;
  /** nothing he does is waited for by the smith */
  alone = false;
  private work: Work | null = null;
  private readonly man: Man & { life: Villager };

  /** `sword`: the one he has in his hands on its way to his rack. */
  constructor(doer: Doer, scene: Node, private readonly pickup: SwordPickup, private readonly sword: Hilted, private readonly racks: Racks) {
    super(doer, scene, byShop(0, -0.7), VILLAGE);
    this.man = { life: this, ground: VILLAGE };
    this.tools = [sword];
    this.pace = PACE.walks;
    doer.root.visible = sword.node.visible = false;
  }

  /** In his shop, his errand over or never begun. */
  inside(): void {
    Object.assign(this, { out: false, shut: false, alone: false, saying: 0, slows: 1, work: null, look: null, left: null, right: null, bring: null, after: null, nod: 0 });
    this.putAt(byShop(0, -0.7));
    this.doer.root.visible = this.sword.node.visible = this.sword.taken = false;
    this.racks.glove(0, false);
    this.racks.glove(1, false);
  }

  /** Whether he's called for and hasn't set out. */
  get called(): boolean { return !this.work && this.pickup.heard('come'); }
  /** Off he goes. */
  setsOut(): void {
    if (this.work) return;
    this.out = this.shut = true;
    this.work = this.round();
    this.work.next();
    this.feels(0, true);
    this.doer.placed();
  }

  /** `dt` s of it, nothing drawn. */
  tick(dt: number): void {
    if (!this.work) return;
    this.dt = dt;
    this.saying = Math.max(0, this.saying - dt);
    // (from Kenneth: "make sure he kinda pauses or slows his task a bit for when he says that")
    this.slows += ((this.saying > 0 && this.alone ? SPOKEN : 1) - this.slows) * (1 - Math.exp(-5 * dt));
    if (this.work.next(dt).done) { this.inside(); this.pickup.forget(); }
  }

  /** A frame of it drawn, his errand gone on `gone` s since the last: `shown` while anyone's where he might be seen,
   *  `sees` whether they'd see a man where he is. */
  draw(dt: number, gone: number, shown = true, sees = (): boolean => true): void {
    if (!this.work) return;
    const { root } = this.doer;
    root.visible = shown && sees();
    this.sword.node.visible = this.sword.taken && shown && !!this.pickup.stage.room;
    if (!root.visible) { this.feels(dt, true); this.unseen(); this.after?.(); return; }
    this.feels(dt);
    this.show(dt, gone);
    this.follow(dt);
  }

  override lookNow(): Vec3 | null {
    if ((this.look && !this.saying) || !this.guest) return super.lookNow();
    return this.ground.localToWorld(this.gaze.copy(this.guest));
  }
  /** a hero near enough to be looked at (the village's frame), or null */
  guest: Vec3 | null = null;

  private* round(): Work {
    const { pickup, man } = this;
    // out through his door, and it drawn to behind him
    Object.assign(this.at, inShop(0, 2.2));
    yield* this.act(0.75, (s) => { pickup.door = smooth(s); this.settle(0.04); });
    this.pace = PACE.door;
    yield* this.walk(byShop(0.12, 1.15, 0));
    yield* shutsDoor(man, pickup);
    this.pace = PACE.walks;
    yield* this.walk({ ...byShop(0, 2.6), yaw: byShop(0, 0).yaw + 0.4 });
    const last = ODO_COMES[ODO_COMES.length - 1];
    yield* this.walk({ x: last[0], z: last[1], yaw: -2.2 }, ...ODO_COMES.slice(1, -1));
    // the donkey first: his hand down its neck
    yield* this.pats();
    pickup.say('odo is here');
    yield* this.walk(MEETS.odo, ...ODO_NEARS);
    yield* talks(man, 'odo', pickup);

    // the cart opened, the crate over to it between them, and pushed on by him alone
    const { box } = pickup;
    yield* tailboard(man, pickup, true);
    const end = box.point(0, 0, CRATE.long / 2 + 0.55), aside = box.point(-0.8, 0, 0.35);
    yield* this.walk(box.beside(-1, 0.06), [end.x - 0.15, end.z], [aside.x, aside.z]);
    yield* takesRope(man, 'odo', pickup, box, 'on', -1);
    yield* pickup.pushes(man);
    yield* this.act(0.3, () => this.settle(0.05));
    yield* tailboard(man, pickup, false);
    pickup.say('crate is on');

    // the donkey led to his shop
    const { team } = pickup;
    yield* leadsDonkey(man, pickup, [at(pickup.byDonkey(0.5, CART.tail - 0.75)), at(pickup.byDonkey(1.15, CART.tail)), at(pickup.byDonkey(1.12, -0.7))],
      () => { pickup.sendToShop(); pickup.say('off'); },
      () => { if (team.going) return false; pickup.say('at the shop'); return true; });
    this.shut = false;

    // his door opened as the smith sees to the cart; the crate down between them, and in
    yield* opensDoor(man, pickup, pickup.byDonkey(1.1, -0.9), byShop(0.45, 1.6));
    // (and he's at the crate's side as it comes out: neither of them stands about before they go in, from Kenneth)
    yield* this.walk(pickup.byTail(0.68, 0.42), at(pickup.byTail(0.95, 1.1)));
    yield* pickup.wait(this, 'crate is drawn out', () => { this.look = box.point(0, 0.3, 0); this.settle(0.03, 0, 0.008); });
    yield* takesRope(man, 'odo', pickup, box, 'off', 1, true);
    yield* takesEnd(man, 'odo', pickup, box, 'in', -1);
    const done = CARRIED_IN[CARRIED_IN.length - 1], round = inShop(done[0] + 0.62, done[1] - 0.72);
    yield* this.walk(inShop(GOODBYE.odo.x, GOODBYE.odo.z, GOODBYE.odo.yaw), at(round));
    pickup.say('odo is by');
    yield* farewell(man, 'odo', pickup);
    pickup.leave();
    this.alone = true;
    yield* this.act(2.2, () => { const p = byShop(0, 0); this.look = V(p.x, 1.9, p.z); this.settle(0.02, 0, 0.006); });
    this.look = null;
    yield* racksThem(man, pickup, box, this.sword, this.racks);
  }

  /** The donkey's neck stroked, twice down it, the donkey's head round to him. */
  private* pats(): Work {
    const { pickup, man } = this, { team } = pickup, neck = V(), dir = V(), flat = V();
    yield* this.walk(pickup.byDonkey(0.62, 0.48, -Math.PI / 2));
    const palm = (s: number): void => {
      // (over its neck's side, from behind its ears down to its shoulder)
      const bone = team.donkey.bone('neck'), k = 0.5 - 0.5 * Math.cos(s * Math.PI * 4);
      bone.localToWorld(neck.set(0.118 + 0.02 * k, 0.2 - 0.15 * k, 0.14 - 0.16 * k));
      dir.set(1, 0.25, 0).transformDirection(team.donkey.root.matrixWorld);
      flat.set(-0.3, 0.5, 0.75).transformDirection(team.donkey.root.matrixWorld);
      pickup.hand(man, 1, 'pat', neck, dir, 0.01, 0.35, flat);
      this.look = team.donkey.bone('head').getWorldPosition(V());
    };
    pickup.tended = true;
    team.mood.graze = 0;
    // (its head round toward him, never into him)
    const by = pickup.byDonkey(0.5, 1.5);
    team.mood.look = V(by.x, 1.35, by.z);
    yield* this.act(0.6, () => { palm(0); this.settle(0.08, 0.1, 0.02); });
    yield* this.act(2.6, (s) => { palm(s); this.settle(0.08, 0.1 + 0.05 * Math.sin(s * Math.PI * 4), 0.02); });
    this.right = null;
    team.mood.look = this.look = null;
    // (back to its hay while they talk and load)
    pickup.tended = false;
  }
}

const at = ({ x, z }: { x: number; z: number }): [number, number] => [x, z];
