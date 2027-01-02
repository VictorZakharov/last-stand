// Pay with a real item and follow the receipt's clock. We accelerate only
// the wait before dispatch. Once the donkey sets off, a frame is 1/60 s.
import { stageCamera } from '../../../src/core/renderer';
import { heldHour, holdHour } from '../../../src/game/clock';
import { prepareCourier } from '../../../src/game/homeCourier';
import { nextHomeOrder } from '../../../src/game/homeOrders';
import { setShopClock } from '../../../src/game/shopClock';
import { objectNear, villageObject } from '../../../src/game/village';
import { idOpen } from '../../../src/ui/domCache';
import { buyDecor, orderFurniture } from '../../../src/loot/decor';
import { makeItem } from '../../../src/loot/items';
import { G } from '../../../src/state';
import { goInto, goOut, standAt } from './decorStand';
import type { Lab, Pictured, Report } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { Vec3 } from './sceneApi.ts';
import { undrawn } from './unposed';
import { toVillage } from './village';
import { wagonTrack } from './wagonTrack';

interface Trip { film: boolean; canary: boolean; furniture: boolean }

/** Check the two sides of the sill and the floor handoff at the actual destination. */
export async function followParcel(lab: Lab, { film, canary, furniture }: Trip): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const drawing = lab.drawing, hour = heldHour();
  const send = (window as Window & { __parcelFrame?: (jpeg: string) => Promise<void> }).__parcelFrame;
  let effects: Awaited<ReturnType<typeof wagonTrack>> | undefined;
  const area = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const shot = (pos: Vec3, look: Vec3, fov = 48) => stageCamera({ pos, look, fov, glide: Infinity }, true);
  const progress = (s: string) => console.info('lab: so far courier ' + s);
  const check = (ok: unknown, message: string) => {
    if (!ok && !problems.includes(message)) problems.push(message);
  };
  try {
    await toVillage(lab);
    lab.drawing = true;
    holdHour(12);
    await undrawn(() => lab.step(360));
    setShopClock(1000);
    const p = G.profile, item = makeItem({ slot: 'ring', rarity: 'legendary', ilvl: 30, cls: G.player.cls });
    p.inventory.push(item);
    const paid = furniture ? orderFurniture(p, 'trestle', [item.id], 1000, 0)
      : buyDecor(p, 'candlesticks', [item.id], 1000);
    const order = nextHomeOrder();
    if (!paid || !order || p.inventory.includes(item)) throw new Error('Odo did not take payment');
    const waiting = furniture && !film;
    if (waiting) {
      const ring = makeItem({ slot: 'ring', rarity: 'legendary', ilvl: 30, cls: G.player.cls });
      p.inventory.push(ring);
      if (!buyDecor(p, 'candlesticks', [ring.id], 1000)) throw new Error('First delivery failed');
      setShopClock(220000);
    }
    if (!film && !furniture) {
      // Its dispatch time falls in the middle of the return walk.
      const ring = makeItem({ slot: 'ring', rarity: 'legendary', ilvl: 30, cls: G.player.cls });
      p.inventory.push(ring);
      setShopClock(56000);
      if (!buyDecor(p, 'brooch', [ring.id], 56000)) throw new Error('Second payment failed');
    }
    progress('paid for ' + order.name);
    const team = await prepareCourier();
    const { courierTimes: a, worker, donkey, box } = team;
    const start = order.at - (a.landed + 1.06) * 1000;
    const parcel = villageObject('odoDelivery')!;
    const due = () => furniture ? p.furnitureOrders?.trestle : Object.values(p.curioOrders ?? {})[0]?.at;
    const stops = [
      [2.4, 'yard'], [6.2, 'lane'], [12.2, 'green'], [a.halt - 6, 'approach'],
      [a.pin + .5, 'tether'], [a.raise, 'reach'], [a.carry - .1, 'lift'], [a.carry + 2.5, 'cross'],
      [a.through - .9, 'porch'], [a.through + 1.04, 'entry'], [a.through + 2.07, 'inside'],
      [a.lower + .6, 'lower'], [a.landed + .15, 'release'], [a.leave + .9, 'waiting'],
      [a.outside + .68, 'exit'], [a.outside + 2.4, 'steps'], [a.homeward + 1, 'return'],
      [a.homeward + 6, 'loop'], [a.end - 3.6, 'shop'],
    ] as const;
    let indoors = false, index = 0, frame = 0, checks = 0, since = 0;
    const enter = a.through + 1.56, depart = a.outside + 1.55;
    const collect = async () => {
      await standAt(lab, ...parcel.stand, -Math.PI / 2);
      await lab.step(1, () => ({ keys: ['e'] }));
      await undrawn(() => lab.step(120));
      check(due() === 0 && parcel.away?.(), 'E failed to collect the delivery');
      const obstacles = G.arena.roomOf('records').obstacles;
      check(!obstacles.some(o => Math.abs(o.x - parcel.at[0]) < .01 &&
        Math.abs(o.z - parcel.at[1]) < .76 && o.r < .4), 'Pickup left a solid case');
    };
    await standAt(lab, -11.43, 6.5, -1.8);
    if (film) effects = await wagonTrack(false, 20);
    const tick = (n: number) => {
      const t = n / 60;
      setShopClock(Math.round(start + t * 1000));
      const { worker: w, donkey: d } = team.courierFrame(t, indoors);
      if (indoors) {
        shot(new Vec3(-2.31, 1.64, 6.41), new Vec3(-.24, .81, 9.23), 48);
      } else if (t >= a.halt - 3.6 && t <= a.homeward + 1.6) {
        if (t >= a.carry + 2.7 && t < a.outside + 5.5) {
          shot(new Vec3(-12.83, 2.28, 3.21), new Vec3(-15.98, 1.41, .11), 52);
        } else if (t > a.pin - 1 && t < a.carry + 2.7) {
          shot(new Vec3(-20.98, 1.68, 3.23), new Vec3(-18.05, 1.03, 2.57), 41);
        } else {
          shot(new Vec3(-21.01, 2.66, 6.88), new Vec3(-18.6, 1, 2.27), 52);
        }
      } else if (d.z > 17.6) {
        shot(new Vec3(d.x + .25, 5.62, d.z - 2.92), new Vec3(d.x, .73, d.z), 52);
      } else {
        shot(new Vec3(d.x - 2.6, 4.34, d.z + 1.84),
          new Vec3((d.x + w.x) / 2, .83, (d.z + w.z) / 2), 53);
      }
      return {};
    };
    const total = Math.ceil(a.end * 60) + 5;
    for (let n = 0; n < total; n += 3) {
      const t = n / 60;
      if (t >= enter && !indoors && t < depart) {
        stageCamera(null, true);
        await goInto(lab, 'records');
        await standAt(lab, 2.18, 7.22, -1.2);
        indoors = true;
      } else if (t >= depart && indoors) {
        stageCamera(null, true);
        if (waiting) await collect();
        await goOut(lab);
        await standAt(lab, -11.43, 6.5, -1.8);
        indoors = false;
      }
      const stop = stops[index];
      const picture = stop && t >= stop[0];
      const render = film || picture || n < 12;
      await undrawn(() => lab.step(2, f => tick(n + f)));
      if (render) await lab.step(1, () => tick(n + 2));
      else await undrawn(() => lab.step(1, () => tick(n + 2)));
      if (n && n % 300 === 0) progress(t.toFixed(1) + ' seconds');
      if (t > .1 && t < a.end - .15) {
        checks++;
        check(!!team.team.parent && worker.visible, 'Courier missing mid-step');
        check(donkey.visible !== indoors, 'The donkey entered the Homestead');
        if (canary && t > a.carry && t < a.carry + .12) box.visible = false;
        if (t < a.landed) check(box.visible, 'Parcel lost before touchdown');
        if (t > a.carry + .15 && t < a.lower - .15) {
          const dx = box.position.x - worker.position.x, dz = box.position.z - worker.position.z;
          const gap = Math.hypot(dx, dz);
          check(gap > .33 && gap < .56, 'Parcel detached from carrier');
        }
        if (Math.abs(t - enter) < .33 || Math.abs(t - depart) < .33) {
          const root = indoors ? G.arena.roomOf('home').group : G.arena.groupOf('village');
          const hinge = root.getObjectByName('Homestead hinge');
          check(hinge && hinge.rotation.y > 1.4, 'Closed door on ' + (indoors ? 'inside' : 'outside'));
        }
        if (t > a.landed + .1 && t < a.landed + .92) {
          check(Math.abs(box.position.y) < .004, 'Parcel not resting on floor');
          if (waiting) check(box.position.z > parcel.at[1] + .6, 'Box set down inside the previous delivery');
          else check(parcel.away?.(), 'Pickup appeared before the deadline');
        }
        if (t > a.leave + .18 && indoors) {
          const placed = G.arena.roomOf('home').group.getObjectByName('Delivered by hand');
          check(!box.visible && placed?.visible && !parcel.away?.(), 'Missing or duplicate case on the floor');
        }
        if (!waiting || t < depart) check(due() === order.at, 'Delivered item granted without pickup');
      }
      if (picture) {
        if (!film) moments.push(await lab.screenNow(stop[1]));
        index++;
      }
      if (film && send) {
        effects?.frame(frame++);
        const c = canvasOf(readOpaque(area));
        await send(c.toDataURL('image/jpeg', .9).split(',')[1]);
      }
      if (box.visible && !indoors && t < a.halt) since++;
    }
    check(since > 100 && checks > 900 && !team.team.parent, 'Missed dispatch or return');
    if (effects) await effects.finish(frame);
    stageCamera(null, true);
    if (waiting) {
      check(Object.values(p.curioOrders ?? {})[0]?.at === 0, 'First case not collected');
      lines.push('Shared pickup with an unclaimed curio');
    } else {
      await goInto(lab, 'records');
      if (!film && !furniture) {
        const book = villageObject('deliveryBook')!;
        await standAt(lab, ...book.stand, Math.atan2(book.at[0] - book.stand[0], book.at[1] - book.stand[1]));
        const spot = JSON.stringify({ near: objectNear()?.id, away: book.away?.(), at: book.at, stand: book.stand,
          pos: [G.player.pos.x, G.player.pos.y, G.player.pos.z], seat: G.player.sitting.takesKey, room: G.arena.room });
        check(objectNear() === book, 'Missing book prompt ' + spot);
        await lab.step(1, () => ({ keys: ['e'] }));
        await lab.step(36);
        const entries = document.querySelectorAll('#delivery-book:not(.hidden) .qm-line');
        check(entries.length === 2 && entries[0].classList.contains('qm-pending') &&
          entries[1].textContent?.includes('At home'), 'Missing orders ' + spot + ' rows ' + entries.length);
        moments.push(await lab.screenNow('delivery-book'));
        if (idOpen('delivery-book')) await lab.step(1, () => ({ keys: ['escape'] }));
        await lab.step(20);
      }
      await collect();
    }
    if (!film && !furniture) {
      const second = () => Object.values(p.curioOrders ?? {}).find(o => o.id === 'brooch')?.at;
      check(second() === order.at + 55000 && !team.team.parent, 'Early second grant or second courier');
      setShopClock(order.at + 55001);
      await lab.step(45);
      check(!parcel.away?.(), 'Batched order missing at its deadline');
      await lab.step(1, () => ({ keys: ['e'] }));
      await undrawn(() => lab.step(120));
      check(second() === 0 && parcel.away?.(), 'Another collection due after the second pickup');
      lines.push('Two curio payments, deadlines 55 s apart, one round trip');
    }
    lines.push(order.name + ', ' + checks + ' samples from dispatch to return, ' + a.end.toFixed(2) + ' s');
    lines.push('Receipt before pickup ' + order.at + ', after ' + due());
    return { text: lines.join('\n'), problems, moments };
  } finally {
    effects?.stop();
    stageCamera(null, true);
    setShopClock(null);
    lab.drawing = drawing;
    holdHour(hour);
  }
}
