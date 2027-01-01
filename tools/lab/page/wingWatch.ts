// Lunaveil's stare, ring and cocoon as `lab foelook --shots film --front` plays them: the hero turns his back or meets
// her eyes, leaves her ring by its gap or stands in it, and walks off from her cocoon or has it torn open. What must
// hold of each is read every frame.
import type { Enemy } from '../../../src/entities/enemy';
import { COCOON, EYES, RING } from '../../../src/data/foes/lunaveil';
import { COCOON_AT } from '../../../src/entities/lunaCocoon';
import { RING_AT } from '../../../src/entities/lunaRing';
import { G } from '../../../src/state';
import { lineClear } from '../../../src/world/navigation';

/** how long he takes to see what she does (s) */
const REACTS = 0.35;
/** how far past an edge he goes (m) */
const CLEAR = 0.9;
/** a hit on the cocoon (a share of her Health), how often one lands and when the first does (s) */
const HIT = 0.02;
const HIT_EVERY = 0.35;
const HITS_FROM = COCOON.wrap + 1.5;
/** the ways he may walk, and how far each must be clear of props (m) */
const WAYS = 16;
const LOOKS = 2;

type Way = [number, number];

/** One of her attacks watched frame by frame, and the hero walked through it. */
export class WingWatch {
  /** whether he gets out of the way of the next one (the cocoon: is left to burst) */
  dodging = false;
  private nextHit = HITS_FROM;
  private shown = false;
  private opened = false;
  private torn = false;
  private readonly foe: Enemy;

  constructor(foe: Enemy) {
    this.foe = foe;
  }

  /** Read afresh, for the attack about to begin. */
  begin(dodging: boolean): void {
    this.dodging = dodging;
    this.nextHit = HITS_FROM;
    this.shown = this.opened = this.torn = false;
  }

  /** Where he walks in this frame of it, or null where none of these is on. */
  stick(): Way | null {
    const { action } = this.foe;
    if (action?.name === 'eyes') return this.fromEyes(action.t);
    if (action?.name === 'ring') return this.throughGap(action.t);
    if (action?.name === 'cocoon') return this.fromCocoon(action.t);
    return null;
  }

  /** From her to him: the way and how far. */
  private away(): { way: Way; far: number } {
    const { pos } = G.player;
    const x = pos.x - this.foe.pos.x;
    const z = pos.z - this.foe.pos.z;
    const far = Math.hypot(x, z) || 1;
    return { way: [x / far, z / far], far };
  }

  /** His back to her till each flash is over: he looks the way he walks. Not dodging, a step at her to look at her. */
  private fromEyes(time: number): Way {
    const since = time % EYES.every;
    const { way } = this.away();
    if (!this.dodging) return since < REACTS ? [-way[0], -way[1]] : [0, 0];
    return since < REACTS || since > EYES.warn + 0.1 ? [0, 0] : clearWay(way);
  }

  /** Out by the gap as the picture shows it, once she begins to shed. */
  private throughGap(time: number): Way {
    const ring = ringShown();
    if (!this.dodging || !ring || time < RING_AT.sheds + REACTS || time > RING_AT.shut) return [0, 0];
    const { pos } = G.player;
    const x = pos.x - ring.position.x;
    const z = pos.z - ring.position.z;
    if (Math.hypot(x, z) > RING.radius + CLEAR) return [0, 0];
    const toX = Math.sin(ring.rotation.y) * (RING.radius + 2) - x;
    const toZ = Math.cos(ring.rotation.y) * (RING.radius + 2) - z;
    const far = Math.hypot(toX, toZ) || 1;
    return clearWay([toX / far, toZ / far]);
  }

  private fromCocoon(time: number): Way {
    const { way, far } = this.away();
    if (!this.dodging || time < REACTS || far > COCOON.radius + CLEAR) return [0, 0];
    return clearWay(way);
  }

  /** After each frame: what it showed, and the next hit on a cocoon he stays by. */
  look(): void {
    const { foe } = this;
    const { action } = foe;
    if (action?.name === 'ring') this.shown ||= Boolean(ringShown());
    if (action?.name === 'cocoon') {
      this.shown ||= Boolean(G.scene.children.find((child) => child.name === 'lunaveilThread'));
      if (!this.dodging && action.t > this.nextHit && action.t < COCOON_AT.bursts) {
        this.nextHit += HIT_EVERY;
        foe.takeDamage(foe.maxLife * HIT, { from: G.player.pos, type: 'physical' });
      }
    }
    if (action?.name === 'torn') this.torn = true;
    if (action && foe.weak > 0) this.opened = true;
  }

  /** What was wrong with attack `name`, `lost` of his life with it. */
  faults(name: string, lost: number): string[] {
    const tearing = name === 'cocoon' && !this.dodging;
    const struck = lost > 0;
    const found = [
      this.dodging && struck && `struck by the ${name} he got clear of`,
      !this.dodging && !tearing && !struck && `the ${name} passed over a hero who took no step from it`,
      name !== 'eyes' && !this.shown && `her ${name} was never seen`,
      name === 'eyes' && !this.opened && 'her heart never opened after her stare',
      tearing && !this.torn && 'her cocoon held against the hits that should tear it',
      tearing && struck && 'a cocoon torn open struck him',
      tearing && !this.opened && 'her heart never opened as she fell out',
      name === 'cocoon' && !tearing && this.torn && 'her cocoon tore with no one striking it',
    ];
    return found.filter((fault) => fault !== false);
  }
}

/** The ring of dust as it's drawn, turned to its gap. */
const ringShown = () => G.scene.children.find((child) => child.name === 'lunaveilRing') ?? null;

/** The way nearest `way` that no prop stands in. */
function clearWay(way: Way): Way {
  const { pos, radius } = G.player;
  const straight = Math.atan2(way[1], way[0]);
  for (let turn = 0; turn < WAYS; turn++) {
    const side = turn % 2 ? 1 : -1;
    const angle = straight + side * Math.ceil(turn / 2) * 2 * Math.PI / WAYS;
    const to: Way = [Math.cos(angle), Math.sin(angle)];
    if (lineClear(pos.x, pos.z, pos.x + to[0] * LOOKS, pos.z + to[1] * LOOKS, radius)) return to;
  }
  return way;
}
