// What Odo's shop does as it runs, set up as its room is finished on the page (`finishSteps` in world/roomFinish.ts):
// Odo behind his counter (entities/models/merchant.ts), told who is in his shop and whether he's trading, the dust his
// duster raises, and his shop opened as its room is shown; from the room as its builder left it
// (world/houses/merchant.ts, which may not load him: he talks, is heard and is told of over the network).
import { Vec3 } from '../../engine/api/index.ts';
import type { Built, Room } from '../rooms';
import type { MerchantBuilt } from '../houses/merchant';
import { G } from '../../state';
import { odoSteps, odoTrading, ODO_FAR, type Odo } from '../../entities/models/merchant';
import { grownAhead, PuttingOn } from '../../entities/models/person/puttingOn';
import { particles, col } from '../../fx/particles';
import { rand } from '../../util';
import { addressing } from '../../audio/speech';
import { offDuty, onErrand } from '../../chess/villagers';
import { placeLife } from '../../net/placeLife';
import { SERVE, type OdoHeed, type OdoScene, type OdoWhole } from '../../entities/models/odoLife';
import { heroesHere, nearestHero, Talks, type HeroHere } from '../heroesHere';
import { liveShopDecor } from '../shopDecor';
import { curioOnPageSteps, curiosToTell } from '../curiosBuilt';
import { ON_PAGE } from '../decorPieces';
import { preloadBust } from '../bustAhead';
import type { FinishSteps } from '../roomFinish';
import '../decor/bust';

/** The day's stock built on the page alone (the Marble Bust: `ON_PAGE` in decorPieces.ts), as told the room's build. */
const stockOnPage = () => curiosToTell().filter((id) => ON_PAGE.has(id));

/** Odo's grown head asked for as the hero nears his door, and the Marble Bust's head and stone begun in their workers as the room's build begins, where the day stocks it
 *  (`beginAhead` in roomFinish.ts; the Homestead's: roomLives/home.ts). */
export const ahead = (): void => {
  if (stockOnPage().length) void preloadBust();
  grownAhead('odo');
};

/** What Odo's day goes by, as the game that leads his shop has it (net/placeLife.ts): the heroes in it, the one he has
 *  his eye on and the one who talks to him, by their games' ids, and whether
 *  he's away at a game of chess or on his errand. */
interface Heeds extends OdoHeed { eye: string; talk: string; away: boolean }

const NO_ONE_IN: Heeds = { in: 0, near: false, far: true, eye: '', talk: '', away: false };

/** Out of his day in the shop: at a game of chess, or on his errand (game/swordPickup.ts). It's told as the chess is, so
 *  his day stops and goes on at the same moment of it for the whole party. */
const odoAway = (): boolean => offDuty('odo') || !!onErrand('odo');

/** Odo set to work in his shop as built. */
export function life(made: Built<MerchantBuilt>): Partial<Room> & { finishing(room: Room): FinishSteps<void> } {
  const { b, life: { plan, odoUpdaterAt } } = made;
  const g = b.g;
  // (Odo, stood once the heroes' hands are made and his head grown; told who is in his shop, each a customer: the hero, and any
  // partner shown in it)
  let odo: Odo | undefined;
  const odoAt = new Vec3(), dust = new Vec3(), front = plan.counter.front;
  const talks = new Talks('odo');
  const head = new PuttingOn('odo');
  let heeds: Heeds = { ...NO_ONE_IN };
  /** where a hero stands in the shop (this game's own, as he talks to him, where the talk's camera is, which he looks
   *  into) */
  const inShop = (one: HeroHere) => g.worldToLocal(((one.player === G.player && G.talkEye) || one.player.pos).clone());
  /** what his day goes by now, read off the heroes here (the lead's to say) */
  function heedNow(heroes: readonly HeroHere[]): Heeds {
    const off = heroes.map((one) => { const at = inShop(one); return Math.hypot(at.x - front.x, at.z - front.z); });
    const eye = nearestHero(heroes, odo!.root.getWorldPosition(odoAt), heeds.eye)?.id ?? '';
    return { in: heroes.length, near: off.some((d) => d < SERVE.near), far: off.every((d) => d > SERVE.far), eye, talk: talks.now(heeds.talk), away: odoAway() };
  }
  /** his shop as he sees it, by what the lead says of it */
  function scene(heroes: readonly HeroHere[]): OdoScene {
    const at = (id: string) => { const one = heroes.find((hero) => hero.id === id); return one && inShop(one); };
    const customers = heroes.map(inShop);
    return {
      customers, trading: !!heeds.talk, heed: heeds, together: placeLife.shared,
      watched: at(heeds.eye) ?? customers[0], talker: heeds.talk ? at(heeds.talk) : undefined,
      listener: addressing('odo') ? customers[0] : undefined,
    };
  }
  const quiet: OdoScene = { customers: [], trading: false };
  /** Odo one who lives in his shop, the same on every game of a party (net/placeLife.ts). */
  function live(him: Odo): void {
    placeLife.lives('merchant', 'odo', {
      arrive() {
        heeds = { ...NO_ONE_IN };
        talks.clear();
        him.openShop((dt) => placeLife.skip(dt));
      },
      whole: () => [him.life.whole(), heeds],
      take(from) {
        const [day, seen] = from as [OdoWhole, Heeds];
        heeds = { ...seen };
        him.life.goOnFrom(day);
      },
      agrees(a, b) {
        const [mine] = a as [OdoWhole], [theirs] = b as [OdoWhole];
        return mine.n === theirs.n && mine.seed === theirs.seed && mine.begins === theirs.begins && mine.last === theirs.last
          && Math.hypot(mine.at[0] - theirs.at[0], mine.at[1] - theirs.at[1]) < 0.15;
      },
      cue(seen) { heeds = seen as Heeds; },
      said: (who, what) => talks.said(who, what),
      live(dt) { if (!heeds.away && (placeLife.catchingUp || !odoAway())) him.life.live(dt, G.player ? scene(heroesHere()) : quiet); },
    });
    him.life.onBeat = () => placeLife.beat('odo');
    him.life.onPass = () => placeLife.pass('odo');
  }
  b.updaters.splice(odoUpdaterAt, 0, (frameDt) => {
    talks.keep(odoTrading());
    if (!odo) return;
    if (!onErrand('odo')) head.frame(frameDt, odo);
    const heroes = heroesHere();
    if (placeLife.leads) {
      const now = heedNow(heroes);
      if ((Object.keys(now) as (keyof Heeds)[]).some((k) => now[k] !== heeds[k])) placeLife.cue('odo', heeds = now);
    }
    if (heeds.away || odoAway()) return;
    const far = !!G.camera && G.camera.position.distanceTo(odo.root.getWorldPosition(odoAt)) > ODO_FAR;
    const dt = placeLife.livedBy('odo'), sees = scene(heroes), { listener } = sees;
    odo.update(dt, sees, far);
    // (the dust his duster raises off the shelves)
    const brushed = odo.life.doing.dusting;
    if (brushed && !listener && Math.random() < dt * 9) {
      g.localToWorld(dust.copy(brushed));
      particles.glow.spawn({
        x: dust.x + rand(-0.06, 0.06), y: dust.y + rand(-0.03, 0.05), z: dust.z + rand(-0.06, 0.06),
        vx: rand(-0.08, 0.08), vy: rand(0, 0.06), vz: rand(-0.02, 0.1),
        life: rand(1.5, 3), size: rand(0.008, 0.016), sizeEnd: 0.004,
        color: col(0xe8d0b0, 0.5), colorEnd: col(0xc0a080, 0.05), gravity: -0.01, drag: 0.8,
      });
    }
  });
  liveShopDecor(b); // (his curios' spots set to show and sell: world/shopDecor.ts)
  // (the bust the day stocks, its head and stone made ahead, built a step at a time for the shop to take)
  const onPage = stockOnPage();
  return {
    *finishing() {
      if (!onPage.length) return;
      yield preloadBust();
      for (const id of onPage) yield* curioOnPageSteps(g, b.M, id);
    },
    *seatFolk() {
      if (odo) return;
      odo = yield* odoSteps(plan);
      g.add(odo.root);
      live(odo);
      yield* head.beforeShown(odo);
    },
    odo: () => odo,
  };
}
