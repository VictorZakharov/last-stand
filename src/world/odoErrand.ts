// Odo walks to the smith, carries the order home with him and hangs each sword in the shop.
import type { Node } from '../engine/api/index.ts';
import { Vec3 } from '../engine/api/index.ts';
import { CARRIED_IN, GOODBYE, MEETS, ODO_COMES, ODO_NEARS, type Place } from '../data/swordPickup';
import { smooth } from '../util';
import { takesEnd, takesRope } from './crateCarry';
import { CRATE } from './donkeyCart';
import type { Doer, Work } from './errands';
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
    pickup.say('odo is here');
    yield* this.walk(MEETS.odo, ...ODO_NEARS);
    yield* talks(man, 'odo', pickup);

    const { box } = pickup;
    const end = box.point(0, 0, CRATE.long / 2 + 0.55), aside = box.point(-0.8, 0, 0.35);
    yield* this.walk(box.beside(-1, 0.06), [end.x - 0.15, end.z], [aside.x, aside.z]);
    yield* takesRope(man, 'odo', pickup, box, 'street', -1);
    this.shut = false;
    yield* opensDoor(man, pickup, byShop(0.8, 1.45));
    yield* takesEnd(man, 'odo', pickup, box, 'in', 1);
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
}

const at = ({ x, z }: { x: number; z: number }): [number, number] => [x, z];
