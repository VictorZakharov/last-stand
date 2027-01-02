// What the Hall of Records does as it runs, set up as its room is finished on the page (`finishSteps` in
// world/roomFinish.ts): its builder (world/houses/records.ts, which a worker may run) lays the room; here its boards,
// the great ledger's pages and the trophies' plates are written from the game, the trophies live while shown, one
// pointed at shows its card, the war table's hourglass runs and its sea takes its waves, and the circlet and the
// medallion are the game's to refresh (#1506).
import { Vec3, type LitMaterial, type Mesh, type Node } from '../../engine/api/index.ts';
import { deliveryCases } from '../../furniture/world/deliveryCases';
import { rustLook } from '../../engine/custom';
import { warTableSea } from '../../engine/looks/warTableSea';
import { TROPHY_PLACES } from '../../data/houses/records';
import { artifactCardOf, medallionCardOf } from '../../ui/artifactCard';
import { trophyCardOf, watchTrophies } from '../../ui/trophyCard';
import { liveGlass } from '../decor/hourglass';
import { plateOf, writeBoard, writePlates, type RecordsBuilt } from '../houses/records';
import type { Updater } from '../props';
import type { RoomLife } from '../roomFinish';
import { writingOf, type Built, type RecordsShown, type Room, type TrophyPlaceShown } from '../rooms';
import { adoptCirclet, circletPlaced, showCircletForWarmUp } from '../trophies/circlet';
import { adoptMedallion, medallionPlaced, showMedallionForWarmUp } from '../trophies/medallion';
import type { TrophyLife } from '../trophyKit';
import { WAR_TABLE_SEA } from '../warTableMap';

/** each living trophy's life by its boss (world/trophies/lives/), what's built of it found by name */
const LIVES = import.meta.glob<(trophy: Node) => TrophyLife>('../trophies/lives/*.ts', { eager: true, import: 'live' });

/** The delivery cases by the living room's door, built before the room's life in pieces of their own. */
export function before(made: Built<RecordsBuilt>): Generator<void, void, undefined> {
  return deliveryCases(made.b);
}

export function life(made: Built<RecordsBuilt>): ReturnType<RoomLife> {
  const { b, life: built } = made;
  const { places, livesAt, glassAt, cardsAt } = built;
  seaLooks(b.g);
  const glass = liveGlass(named(b.g, 'turning hourglass'));
  adoptCirclet(named(b.g, 'hollis-circlet'));
  adoptMedallion(named(b.g, 'challenge medallion'));
  // (what moves on a trophy lives only while it's shown: its boss beaten, the room shown)
  const lives: Updater[] = [];
  for (const place of places) {
    const trophy = place.trophy, alive = place.boss && LIVES[`../trophies/lives/${place.boss}.ts`];
    if (!trophy || !alive) continue;
    const life = alive(trophy);
    lives.push((dt, t) => { if (trophy.visible) life(dt, t); });
  }
  // (each where it stood among the room's updaters as built: the latest first, so the earlier places hold)
  b.updaters.splice(cardsAt, 0, cards(places));
  b.updaters.splice(glassAt, 0, glass.advance);
  b.updaters.splice(livesAt, 0, ...lives);
  const shown = recordsShown(built);
  const trophyPlacesShown = (): TrophyPlaceShown[] => places.map((p) => ({
    place: p.id, kind: p.kind, boss: p.boss, shown: p.trophy?.visible ?? false,
    at: p.frame.localToWorld(p.at.clone()), out: new Vec3(0, 0, 1).transformDirection(p.frame.matrixWorld),
    trophy: p.trophy, plate: p.plate, label: p.plate.visible ? p.label : undefined,
  }));
  return {
    showRecords: shown,
    trophyPlaces: trophyPlacesShown,
    hourglass: glass,
    finished(room: Room) {
      const showAll = room.showAll;
      room.showAll = () => {
        showAll();
        for (const p of places) {
          if (p.trophy) p.trophy.visible = true;
          p.plate.visible = true;
        }
        showCircletForWarmUp();
        showMedallionForWarmUp();
      };
    },
  };
}

/** The part of the room named `name`. */
function named(root: Node, name: string): Node {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`the Hall of Records has no ${name}`);
  return found;
}

/** The war table's sea given its waves, the engine's look (its material named for it by its builder). */
function seaLooks(root: Node): void {
  root.traverse((part) => {
    const material = (part as Mesh).isMesh ? (part as Mesh).material as LitMaterial : null;
    if (material?.name === WAR_TABLE_SEA) rustLook(material, warTableSea);
  });
}

/** A beaten boss's trophy, Hollis's circlet or the Marshal's Medallion pointed at or tapped: a card of what it was
 *  (ui/trophyCard.ts). */
function cards(places: RecordsBuilt['places']): Updater {
  return watchTrophies(() => {
    const circlet = circletPlaced(), medallion = medallionPlaced();
    return [
      ...places.flatMap((p) => {
        if (!p.boss || !p.trophy?.visible) return [];
        const boss = p.boss, trophy = p.trophy, slain = p.slain;
        return [{ id: boss, trophy, card: () => trophyCardOf(boss, slain) }];
      }),
      // (Hollis's circlet, issue #1188: pointed at, its card as a trophy's)
      ...(circlet ? [{ id: 'circlet', trophy: circlet, card: () => artifactCardOf() }] : []),
      // (the Marshal's Medallion, the same way)
      ...(medallion ? [{ id: 'medallion', trophy: medallion, card: () => medallionCardOf() }] : []),
    ];
  });
}

/** The room as the game shows it: its boards and the ledger's pages written, each trophy shown once its boss is
 *  beaten and its plate under it, the plates written again only as a count changes. */
function recordsShown(built: RecordsBuilt): (s: RecordsShown) => void {
  const { places } = built;
  const bests = writingOf(built.writings.bests), feats = writingOf(built.writings.feats);
  const left = writingOf(built.writings.left), right = writingOf(built.writings.right);
  const wallPlates = writingOf(built.writings.wallPlates);
  const cabinetPlates = writingOf(built.writings.cabinetPlates);
  let written = false;
  return (s) => {
    bests.write((cx, w, h) => writeBoard(cx, w, h, s.bests, 3));
    feats.write((cx, w, h) => writeBoard(cx, w, h, s.feats, 5));
    left.write((cx, w, h) => writeBoard(cx, w, h, s.left, 7, false));
    right.write((cx, w, h) => writeBoard(cx, w, h, s.right, 9, false));
    let changed = false;
    for (const place of places) {
      if (!place.trophy || !place.boss) continue;
      const slain = s.slain[place.boss] ?? 0;
      place.trophy.visible = slain > 0;
      if (slain !== place.slain) { place.slain = slain; changed = true; }
    }
    // (every time, as the trophies' own: a warm-up's `showAll` showed every plate)
    for (const place of places) {
      place.label = plateOf(place)?.title;
      place.plate.visible = place.label !== undefined;
    }
    if (!changed && written) return;
    written = true;
    writePlates(wallPlates, TROPHY_PLACES.wall.length, places.filter((p) => p.kind === 'wall').map(plateOf));
    writePlates(cabinetPlates, TROPHY_PLACES.cabinet.length, places.filter((p) => p.kind === 'cabinet').map(plateOf));
  };
}
