// What Odo's shop does as it runs, set up as its room is finished on the page (`finishSteps` in world/roomFinish.ts):
// Odo behind his counter (entities/models/merchant.ts), told who is in his shop and whether he's trading, the dust his
// duster raises, and his shop opened as its room is shown; from the room as its builder left it
// (world/houses/merchant.ts, which may not load him: he talks, is heard and is told of over the network).
import { Vec3 } from '../../engine/api/index.ts';
import type { Built, Room } from '../rooms';
import type { MerchantBuilt } from '../houses/merchant';
import { G } from '../../state';
import { on } from '../../events';
import { odoSteps, odoTrading, ODO_FAR, type Odo } from '../../entities/models/merchant';
import { particles, col } from '../../fx/particles';
import { rand } from '../../util';
import { addressing } from '../../audio/speech';
import { offDuty, onErrand } from '../../chess/villagers';
import { liveShopDecor } from '../shopDecor';
import { curioOnPageSteps, curiosToTell } from '../curiosBuilt';
import { ON_PAGE } from '../decorPieces';
import { preloadBust } from '../bustAhead';
import type { FinishSteps } from '../roomFinish';
import '../decor/bust';

/** The day's stock built on the page alone (the Marble Bust: `ON_PAGE` in decorPieces.ts), as told the room's build. */
const stockOnPage = () => curiosToTell().filter((id) => ON_PAGE.has(id));

/** The Marble Bust's head and stone begun in their workers as the room's build begins, where the day stocks it
 *  (`beginAhead` in roomFinish.ts; the Homestead's: roomLives/home.ts). */
export const ahead = (): void => {
  if (stockOnPage().length) void preloadBust();
};

on('roomShown', (room) => {
  if (room === 'merchant') G.arena.rooms?.merchant?.odo?.()?.openShop();
});

/** Odo set to work in his shop as built. */
export function life(made: Built<MerchantBuilt>): Partial<Room> & { finishing(room: Room): FinishSteps<void> } {
  const { b, life: { plan, odoUpdaterAt } } = made;
  const g = b.g;
  // (Odo, stood once the heroes' heads and hands are made; told who is in his shop, each a customer: the hero, and any
  // partner shown in it)
  let odo: Odo | undefined;
  const customers: Vec3[] = [];
  const spots = [new Vec3(), new Vec3(), new Vec3(), new Vec3()];
  const odoAt = new Vec3(), dust = new Vec3();
  b.updaters.splice(odoUpdaterAt, 0, (dt) => {
    if (!odo || offDuty('odo') || onErrand('odo')) return;
    customers.length = 0;
    for (const p of new Set([G.player, ...G.players])) {
      if (!p || (p !== G.player && p.away) || customers.length >= spots.length) continue;
      // (the one talking to him seen where the talk's camera is, which he looks into)
      customers.push(g.worldToLocal(spots[customers.length].copy((p === G.player && G.talkEye) || p.pos)));
    }
    const far = !!G.camera && G.camera.position.distanceTo(odo.root.getWorldPosition(odoAt)) > ODO_FAR;
    const listener = addressing('odo') ? customers[0] : undefined;
    odo.update(dt, { customers, trading: odoTrading(), listener }, far);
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
      if (G.arena?.room === 'merchant') odo.openShop();
    },
    odo: () => odo,
  };
}
