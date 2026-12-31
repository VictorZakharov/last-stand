// A rival: an opposing hero in a duel (game/duel.ts; #406), standing among the foes on the local hero's own game so
// that every skill meets him as it meets a foe (they all look through `G.enemies` and strike through `hitEnemy`). He is
// where the hero's reports have him, drawn by nothing (the hero's own body is what's seen), and takes no damage here:
// what a skill deals him is told to his own game (`RivalHooks.dealt`), which works the hit out as its screen has it.
import { Geometry, Mesh, Node, UnlitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { Enemy, type DamageInfo } from './enemy';
import type { Player } from './player';
import { createKit } from '../core/materials';
import { CROWD_LAYER } from '../core/layers';
import { HERO_RADIUS, PVP } from '../data/balance';
import { G } from '../state';
import type { DamageType, EnemyDef, Model, XZ } from '../types';

/** What a skill did to a rival, for his own game: its damage (a hero's share of it already, `PVP.damage`) and what
 *  came with it. */
export interface RivalHit {
  amount: number; type: DamageType; crit: boolean;
  knock?: number; from?: XZ; chill?: number; freeze?: number; daze?: number;
  /** a charge met him: the way it shoves him (its length 1) */
  shove?: XZ;
}

/** What the duel gives its rivals. */
export interface RivalHooks {
  /** whether he still stands in for his hero (the duel on, the hero in the room) */
  stands(rival: Rival): boolean;
  /** whether hits land now (a round being fought) */
  open(): boolean;
  /** whether `by` is on his side (its shots pass him by) */
  friend(rival: Rival, by: Player): boolean;
  dealt(to: Player, hit: RivalHit, by?: Player): void;
  /** The local hero's team in solo practice, targets only for the opposing bots. */
  ourSide?: boolean;
  /** a partner in a co-op run, not a duel's opponent (`Enemy.ally`): no bar over him, his hits told at their whole
   *  worth (his own game takes its room's share of them, game/friendlyFire.ts) */
  ally?: boolean;
}

/** What a rival is as a foe: a hero's size, and nothing of a foe's own (made as it's first needed: this module is
 *  loaded while the hero's own is) */
const rivalDef = (): EnemyDef => ({
  name: 'Rival', model: '', ai: 'idle', life: 1, damage: 0, damageType: 'physical', speed: 5, radius: HERO_RADIUS,
  range: 0, windup: 0, recover: 0, cooldown: 0, cost: 0, score: 0,
});

/** how wide the body a shot or the aim meets is (m): a hero's trunk, narrower than the circle he's kept off others by */
const TRUNK = 0.3;
/** his head as a shot meets it (m): a ball this wide whose middle stands this far over his head's joint (the rig's
 *  skull rises from it), the trunk's column stopping short of it, so an arrow there is a headshot as on a foe (from
 *  play: "ranger's headshots dont work for friendly fire, they should work": the column alone had no head) */
const HEAD_R = 0.16;
const HEAD_UP = 0.13;
/** a charge shoves him once in this long (s): it meets him every frame it runs through him */
const SHOVE_GAP = 1;

/** the body's one material: never drawn (its mesh is on the layer no camera draws, as a crowd's bodies are) */
const hullMaterial = new UnlitMaterial();
const hulls = new Map<number, Geometry>();
/** the head's ball, shared by every rival */
let headBall: Geometry | null = null;

/** The trunk a shot, an arrow or the aim meets: a column up to under his head, kept by its height for every rival. */
function hullOf(height: number): Geometry {
  const key = Math.round(height * 100);
  let g = hulls.get(key);
  if (!g) {
    const trunk = height - HEAD_R * 2;
    g = shapes.cylinder(TRUNK, TRUNK, trunk, 10).translate(0, trunk / 2, 0);
    g.userData.shared = true;
    hulls.set(key, g);
  }
  return g;
}

/** The ball his head is to a shot (`Model.head`: what `onHead` in `combat/strikes.ts` reads). */
function headOf(): Mesh {
  if (!headBall) {
    headBall = shapes.sphere(HEAD_R, 10, 8);
    headBall.userData.shared = true;
  }
  const head = new Mesh(headBall, hullMaterial);
  head.layers.set(CROWD_LAYER);
  return head;
}

function standIn(player: Player): { def: EnemyDef; model: Model; reach: { top: number; out: number; crown: number } } {
  const height = player.model.height;
  const root = new Node();
  const hull = new Mesh(hullOf(height), hullMaterial);
  hull.layers.set(CROWD_LAYER);
  root.add(hull);
  const head = headOf();
  head.position.y = height - HEAD_R;
  root.add(head);
  const model: Model = { root, kit: createKit(), animate: () => undefined, height, head, dispose: () => undefined };
  return { def: rivalDef(), model, reach: { top: height, out: TRUNK, crown: height } };
}

/** a stand-in's id, counted down from -1: a foe's id is the host's, and a co-op guest makes its copy of a foe by that
 *  id only where it has none of it (net/sync.ts), so a stand-in counted with the foes took a host's foe's id and its
 *  copy was never made (`lab coop --scenarios wave`) */
let standInIds = -1;

export class Rival extends Enemy {
  private shovedAt = -Infinity;

  constructor(readonly player: Player, name: string, private readonly hooks: RivalHooks) {
    const made = { pos: player.pos, name, maxLife: player.stats.maxLife, training: false, standIn: standIn(player) };
    super('dummy', { ...made, id: standInIds-- });
    this.spawning = 0;
    this.follow();
  }

  private follow(): void {
    const p = this.player;
    this.pos.set(p.pos.x, 0, p.pos.z);
    this.obj.position.copy(p.obj.position);
    this.facing = this.targetFacing = p.facing;
    if (p.driven) this.vel.copy(p.vel);
    else this.vel.set(p.remote.vx, 0, p.remote.vz);
    this.knock.set(0, 0, 0);
    this.alive = p.active;
    this.invulnerable = !this.hooks.open();
    this.life = Math.max(0, Math.min(this.maxLife, p.life));
    this.followHead();
  }

  /** His head's ball where his hero's head is drawn (a crouch, a lean), else at the top of his height. */
  private followHead(): void {
    const ball = this.model.head;
    const joint = this.player.model.joints?.head;
    if (!ball) return;
    if (!joint) {
      ball.position.set(0, this.model.height - HEAD_R, 0);
      return;
    }
    this.obj.updateMatrixWorld();
    this.obj.worldToLocal(joint.getWorldPosition(ball.position));
    ball.position.y += HEAD_UP;
    // (a shot this frame meets it where it's put, not where the last frame's matrices left it)
    ball.updateMatrixWorld();
  }

  /** Where his hero is shown, standing while he does; false once he no longer stands in for him. */
  override update(_dt: number): boolean {
    if (!this.hooks.stands(this)) return false;
    this.follow();
    if (!this.ally) this.paintBar();
    return true;
  }

  override get ally(): boolean { return !!(this.hooks.ally || this.hooks.ourSide); }

  override foeOf(by?: Player): boolean {
    return by ? !this.hooks.ally && this.struckBy(by) : !this.ally;
  }

  /** His hero's body: his own column is never drawn, and outlined it showed nothing round him (a duel's target). */
  override get shownBody(): Node { return this.player.obj; }

  private get struck(): boolean { return this.alive && !this.invulnerable; }

  /** A hero's share of the hit, told to his own game: his life here is his reports'. */
  override takeDamage(amount: number, info: DamageInfo = {}): number {
    if (!this.struck || !this.struckBy(info.by)) return 0;
    const dealt = this.hooks.ally ? amount : amount * PVP.damage;
    this.hooks.dealt(this.player, {
      amount: dealt, type: info.type ?? 'physical', crit: !!info.crit, knock: info.knock, from: info.from, chill: info.chill, freeze: info.freeze,
    }, info.by);
    return dealt;
  }

  override daze(seconds: number, by?: Player): void {
    if (this.struck && this.struckBy(by)) this.hooks.dealt(this.player, { amount: 0, type: 'physical', crit: false, daze: seconds }, by);
  }

  /** A charge shoves a hero aside and dazes him, it doesn't carry him: he is his own game's to move. */
  override carry(by: Player, way: XZ, seconds: number): void {
    if (!this.struck || !this.struckBy(by) || G.time - this.shovedAt < SHOVE_GAP) return;
    this.shovedAt = G.time;
    this.hooks.dealt(this.player, { amount: 0, type: 'physical', crit: false, shove: { x: way.x, z: way.z }, daze: seconds }, by);
  }

  override evade(): void {}
  override toss(): void {}

  override struckBy(by?: Player): boolean { return !by || !this.hooks.friend(this, by); }
}
