// The ward's day (data/castle.ts): its folk about their rounds (company.ts), two recruits sparring on the sand (spar.ts),
// the horses looking out of their stalls and the birds that come and go.
import { perfClock } from '../../core/perfClock';
import { CASTLE_FOLK, CASTLE_HANDS } from '../../data/castle';
import { GARDEN_FOLK } from '../../data/castleGarden';
import { duty } from '../../data/castleHours';
import { KEEP, KEEP_ROOF } from '../../data/castlePlan';
import { Node, type Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import { markRoom, wardWork } from '../roomMarks';
import { keepApart } from '../rooms';
import { practiceArms } from './acts';
import { keepAhead, wardAhead } from './ahead';
import { buildBirds } from './birds';
import { Company, type Built, type Seating } from './company';
import { receivingDay, type ReceivingDay } from './delivery';
import { folkSteps, type Body } from './folk';
import { onGatehouse } from './gateView';
import { buildHorses } from './horse';
import { PRACTICE } from './outfit';
import { Sparring } from './spar';
import { castleBodies, castleHeads, castleTalk } from './talking';

/** What the ward's day gives the room. */
export interface CastleLife {
  firstStances(): Generator<void>;
  update(dt: number, t: number): void;
  /** who's on duty up on the walls and the roof shown, the roof's not from `over` it */
  showGuards(over?: boolean, throughGate?: boolean): void;
  seatFolk(whole?: boolean): Seating;
}

/** The life of the ward built into `group`. (Whoever's on a wall seen through stays: a guard on its ghost says what it is. On the
 *  keep's roof he isn't stood while it's looked down through at all: there's nothing left of it to stand on, and he went and
 *  came at a stroke with it.) */
export function* castleLife(built: Built, perches: readonly Vec3[]): Generator<void, CastleLife> {
  const beasts = new Node();
  beasts.name = 'castle beasts';
  built.group.add(beasts);
  const horses = yield* buildHorses(beasts);
  const birds = yield* buildBirds(beasts, perches);
  keepApart(beasts);
  const company = new Company({ ...built, horses });
  let sparring: Sparring | null = null;
  let deliver: ReceivingDay | undefined;
  let fromOver = false, passage = false;
  const showGuards = (over = fromOver, throughGate = passage): void => {
    fromOver = over;
    passage = throughGate;
    const hour = hourNow();
    for (const { body: { root }, second } of company.raised) {
      // Both flanking drums share the vault's cut. Leaving their archers
      // behind put a pair of boots across the camera on the walk inside.
      const { x, y, z } = root.position;
      const overPassage = passage && onGatehouse(x, z);
      root.visible = duty('guard', hour, second) === 'work' && !overPassage && !(fromOver && y > KEEP_ROOF - 0.5);
    }
  };

  function* seatFolk(): Seating {
    void wardAhead().then(() => markRoom('castle', 'heads ready'), () => undefined);
    const pair: Body[] = [];
    const weapons = [];
    for (let k = 0; k < 2; k++) {
      const body = yield* folkSteps('recruit', PRACTICE[k]);
      body.root.name = 'castle recruit';
      body.j.ankleL.name = 'lead boot';
      body.j.ankleR.name = 'rear boot';
      weapons.push(practiceArms(body, built.mats, k === 0));
      pair.push(body);
      yield;
    }
    for (const body of pair) company.joins(body);
    sparring = new Sparring(pair, weapons);
    const speakers = [...CASTLE_FOLK, ...GARDEN_FOLK];
    yield* company.seating(CASTLE_HANDS, speakers);
    markRoom('castle', 'company seated');
    deliver = yield* receivingDay(built, company.entrance);
    const present = speakers.filter(({ id }) => castleBodies.get(id)?.parent === built.group && castleHeads.get(id)?.children.length);
    markRoom('castle', `speakers present ${present.length}/${speakers.length}`);
    showGuards();
  }

  let nearKeep = false;

  return {
    *firstStances() { yield* company.firstStances(birds.needle); },
    seatFolk,
    showGuards,
    update(dt, t) {
      const hero = company.heroPosition();
      // Also warm the door on approaches without speculative room builds.
      if (!nearKeep) {
        nearKeep = Math.hypot(hero.x - KEEP.x, hero.z - KEEP.z) < KEEP.deep + 15;
        if (nearKeep) {
          void keepAhead();
          void import('./keepRoom').catch(() => undefined);
        }
      }
      const groom = castleBodies.get('stablehand');
      const seenFrom = castleTalk.with === 'stablehand' ? G.talkEye : null;
      for (const horse of horses) horse.update(dt, t, hero, groom?.visible ? groom : undefined, seenFrom);
      // Wren tracks the last sighting. Needle lands on the glove as it is posed this frame.
      const start = import.meta.env.DEV ? perfClock.now() : 0;
      company.update(dt, t, birds.needle);
      if (import.meta.env.DEV) wardWork.company = perfClock.now() - start;
      birds.update(dt, t, hero);
      showGuards();
      sparring?.update(dt, t);
      deliver?.(dt);
    },
  };
}
