// The ward's day (data/castle.ts): its folk about their rounds (company.ts), two recruits sparring on the sand (spar.ts),
// the horses looking out of their stalls and the birds that come and go.
import { CASTLE_FOLK, CASTLE_HANDS } from '../../data/castle';
import { GARDEN_FOLK } from '../../data/castleGarden';
import { duty } from '../../data/castleHours';
import { KEEP } from '../../data/castlePlan';
import { Node, type Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { G } from '../../state';
import { markRoom } from '../roomMarks';
import { keepApart } from '../rooms';
import { practiceArms } from './acts';
import { keepAhead, wardAhead } from './ahead';
import { buildBirds } from './birds';
import { Company, type Built, type Seating } from './company';
import { folkSteps, type Body } from './folk';
import { buildHorses } from './horse';
import { PRACTICE } from './outfit';
import { Sparring } from './spar';
import { castleBodies, castleHeads, castleTalk } from './talking';

/** What the ward's day gives the room. */
export interface CastleLife {
  update(dt: number, t: number): void;
  seatFolk(whole?: boolean): Seating;
}

/** Whether what's on the walls at a spot stands on a part that's cut away now (cutaway.ts). */
export type Gone = (x: number, y: number, z: number) => boolean;

/** The life of the ward built into `group`: whoever's on what's `gone` is left out with it. */
export function* castleLife(built: Built, gone: Gone, perches: readonly Vec3[]): Generator<void, CastleLife> {
  const beasts = new Node();
  beasts.name = 'castle beasts';
  built.group.add(beasts);
  const horses = yield* buildHorses(beasts);
  const birds = yield* buildBirds(beasts, gone, perches);
  keepApart(beasts);
  const company = new Company({ ...built, horses });
  let sparring: Sparring | null = null;
  const showGuards = (): void => {
    const hour = hourNow();
    for (const { body: { root }, second } of company.raised) {
      const { x, y, z } = root.position;
      root.visible = duty('guard', hour, second) === 'work' && !gone(x, y, z);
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
    const present = speakers.filter(({ id }) => castleBodies.get(id)?.parent === built.group && castleHeads.get(id)?.children.length);
    markRoom('castle', `speakers present ${present.length}/${speakers.length}`);
    showGuards();
  }

  let nearKeep = false;

  return {
    seatFolk,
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
      company.update(dt, t, birds.needle);
      birds.update(dt, t, hero);
      showGuards();
      sparring?.update(dt, t);
    },
  };
}
