// The ward's day (data/castle.ts): its folk about their rounds (company.ts), two recruits sparring on the sand (spar.ts),
// the horses looking out of their stalls and the birds that come and go.
import { CASTLE_FOLK, CASTLE_HANDS } from '../../data/castle';
import { GARDEN_FOLK } from '../../data/castleGarden';
import { duty } from '../../data/castleHours';
import { Node } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { keepApart } from '../rooms';
import { practiceArms } from './acts';
import { keepAhead, wardAhead } from './ahead';
import { buildBirds } from './birds';
import { Company, type Built, type Seating } from './company';
import { folkSteps, type Body } from './folk';
import { buildHorses } from './horse';
import { Sparring } from './spar';
import { castleBodies } from './talking';
import type { Side } from './ward';

/** What the ward's day gives the room. */
export interface CastleLife {
  update(dt: number, t: number): void;
  seatFolk(whole?: boolean): Seating;
  /** the guards on a wall that's cut away left out with it */
  showWalls(shown: Record<Side, boolean>): void;
}

/** The life of the ward built into `group`. */
export function castleLife(built: Built): CastleLife {
  const beasts = new Node();
  beasts.name = 'castle beasts';
  built.group.add(beasts);
  const horses = buildHorses(beasts);
  const birds = buildBirds(beasts);
  keepApart(beasts);
  const company = new Company({ ...built, horses });
  let shown: Record<Side, boolean> | null = null;
  let sparring: Sparring | null = null;
  const showGuards = (): void => {
    const hour = hourNow();
    for (const { root } of company.raised) {
      const east = root.position.x > 0;
      root.visible = duty('guard', hour, east) === 'work' && (!shown || shown[east ? 'east' : 'west']);
    }
  };

  function* seatFolk(): Seating {
    void wardAhead();
    const pair: Body[] = [];
    const weapons = [];
    for (let k = 0; k < 2; k++) {
      const body = yield* folkSteps('recruit', k === 0 ? 0x2c5278 : 0x912f2b);
      body.root.name = 'castle recruit';
      body.j.ankleL.name = 'lead boot';
      body.j.ankleR.name = 'rear boot';
      weapons.push(practiceArms(body, built.mats, k === 0));
      pair.push(body);
      yield;
    }
    for (const body of pair) company.joins(body);
    sparring = new Sparring(pair, weapons);
    yield* company.seating(CASTLE_HANDS, [...CASTLE_FOLK, ...GARDEN_FOLK]);
    showGuards();
    // (the keep's own, while he's in the ward)
    void keepAhead();
  }

  return {
    seatFolk,
    showWalls(now) {
      shown = now;
      showGuards();
      birds.showWalls(now);
    },
    update(dt, t) {
      const hero = company.heroPosition();
      const groom = castleBodies.get('stablehand');
      for (const horse of horses) horse.update(dt, t, hero, groom?.visible ? groom : undefined);
      birds.update(dt, t, hero);
      company.update(dt, t, birds.needle);
      showGuards();
      sparring?.update(dt, t);
    },
  };
}
