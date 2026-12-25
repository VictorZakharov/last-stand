// What the library does as it runs, set up as its room is finished on the page (`finishSteps` in world/roomFinish.ts):
// dust drifting in the light by the front windows; Brother Hollis seated at his desk and on his rounds, the books he
// takes, the dust he wipes, his gifts and the vault his medallion comes out of; the study a hero reads a foe in; the
// chart of the Known Lands and the bestiary plate written; from the room as its builder left it
// (world/houses/library.ts, which may not load them: he talks, is heard, and his rounds walk the heroes' world).
import { Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import { HOUSE_OBJECTS, HOUSES } from '../../data/houses';
import type { VillageObject } from '../../data/village';
import { G } from '../../state';
import { scholarSteps, type Scholar } from '../../entities/models/scholar';
import { particles, col } from '../../fx/particles';
import { rand } from '../../util';
import { addressing } from '../../audio/speech';
import { offDuty } from '../../chess/villagers';
import type { Built, Room } from '../rooms';
import { libraryHearths, OPEN_HELD, scholarTalk, type LibraryBuilt } from '../houses/library';
import { buildVault } from '../hollisVault';
import { scholarRounds, type Rounds, type RoundsRoom } from '../scholarRounds';
import { liveLibraryGallery } from '../libraryGalleryLive';
import { inTower } from '../libraryTowerPlan';
import { standsAloft } from '../ground';
import { liveStudy, study, studyHidden } from '../studyBooks';
import { liveKnownLands } from '../knownLandsLive';
import { chartMap } from '../knownLands';
import { letMapGo } from '../mapLetGo';
import { hangPlate, plateMap } from '../plateShown';
import { PLATE_NAME } from '../scrollShelf';
import { openAsOf } from '../openBook';
import { writingOf } from '../rooms';

/** The vault Hollis's medallion comes out of, once the library is finished (ui/screens/artifact/handOver.ts plays
 *  it). */
export let hollisVault: ReturnType<typeof buildVault> | undefined;

/** Dust drifting in the warm light by the front windows: motes a frame, by the room's half sizes. */
function driftingDust(hx: number, hz: number): (dt: number) => void {
  let due = 0;
  return (dt) => {
    due += dt * 6;
    for (; due >= 1; due--) {
      const sx = Math.random() < 0.5 ? -1 : 1, wx = sx * hx * 0.55;
      particles.glow.spawn({
        x: wx * 0.85 + rand(-0.4, 0.4), y: rand(0.4, 1.8), z: hz - rand(0.6, 2.2),
        vx: rand(-0.02, 0.02), vy: rand(-0.01, 0.03), vz: rand(-0.02, 0.02),
        life: rand(4, 7), size: rand(0.008, 0.014), sizeEnd: 0.005,
        color: col(0xffe0b0, 0.6), colorEnd: col(0xffc080, 0.1), gravity: 0, drag: 0.2,
      });
    }
  };
}

/** A puff of dust off what he wipes (`at`, the room's frame `g`): a few grey motes drifting down and out. */
function puffIn(g: Node): (at: Vec3) => void {
  return (at) => {
    const w = g.localToWorld(at.clone());
    for (let k = 0; k < 3; k++) {
      particles.glow.spawn({
        x: w.x + rand(-0.05, 0.05), y: w.y + rand(-0.03, 0.03), z: w.z + rand(-0.05, 0.05),
        vx: rand(-0.06, 0.06), vy: rand(-0.04, 0.02), vz: rand(-0.06, 0.06),
        life: rand(1.2, 2.2), size: rand(0.01, 0.018), sizeEnd: 0.03,
        color: col(0xc8b8a0, 0.35), colorEnd: col(0xa89880, 0), gravity: -0.01, drag: 1.5,
      });
    }
  };
}

/** The library set to work as built. */
export function life(made: Built<LibraryBuilt>): ReturnType<import('../roomFinish').RoomLife> {
  const { b, life: built } = made;
  const { g } = b;
  const [hx, hz] = HOUSES.library.half;
  const { desk, sat, held, openHeld, cloth, gift, giftMedallion, shelfMeshes, ladder } = built;
  libraryHearths.set(g, built.mantel);
  liveKnownLands(g);
  liveLibraryGallery(b);
  hangPlate(writingOf(g.getObjectByName(PLATE_NAME) as Mesh));
  const openAs = openAsOf(openHeld, OPEN_HELD);
  const puff = puffIn(g);
  // (Brother Hollis, seated once the heroes' heads and hands are made: he reads, glances up at a hero come near, and
  // looks up from his book while he's talked to)
  let scholar: Scholar | undefined, rounds: Rounds | undefined, roundsRoom: RoundsRoom | undefined;
  const vault = buildVault(desk, built.book, giftMedallion, [gift, held, openHeld, cloth], built.ledger);
  hollisVault = vault;
  const hero = new Vec3();
  const hollis = (dt: number): void => {
    // (his circlet shown by his rounds alone: shown for a warm-up's draw before he's seated, hidden again here)
    if (!scholar || !rounds || !roundsRoom || offDuty('hollis')) {
      gift.visible = giftMedallion.visible = false;
      return;
    }
    if (vault.play) { vault.play(dt, scholarTalk.lines); return; }
    giftMedallion.visible = false;
    const me = G.player;
    // The key scene poses Hollis itself while he stands by the hearth.
    if (scholarTalk.atFire) {
      gift.visible = giftMedallion.visible = held.visible = openHeld.visible = cloth.visible = false;
      return;
    }
    // (a hero up on the gallery is over his head: neither looked up at nor waited for as one in his way)
    rounds.update(dt, me && !standsAloft() ? hero.copy(me.pos) : null, scholarTalk.talking, scholarTalk.lines, scholarTalk.offer,
      addressing('scholar'));
  };
  // (where the builder's own stood among the room's: the dust, then Hollis)
  b.updaters.splice(built.updatersAt, 0, driftingDust(hx, hz), hollis);
  // (the library's study, #964: world/studyBooks.ts, game/study.ts)
  const studyShown = liveStudy(g, shelfMeshes);
  // (a hero's studies take, read and put back their books on Brother Hollis's own beats, his rounds run on the hero:
  // from Kenneth's play, "I want EXACT animation from Hollis, not similar". The room as his, without his table's
  // things, and its obstacles without his body)
  study.cases = built.caseAt.map((at) => b.obstacles[at]);
  study.reader = (actor, k, as) => scholarRounds(actor, {
    g, desk, sat, half: [hx, hz], obstacles: b.obstacles.filter((o) => o !== rounds?.body), walled: inTower,
    cases: study.cases, shelves: shelfMeshes, stack: [], chair: new Node(), chairBody: b.obstacles[built.chairAt],
    held: study.closed[k], openHeld: study.open[k], talk: { at: [0, 0], stand: [0, 0] } as unknown as VillageObject,
    cloth: new Node(), puff: () => undefined, globe: new Node(), openAs: study.openAs[k], ladder,
  }, as);
  return {
    *seatFolk() {
      if (scholar) return;
      scholar = yield* scholarSteps(built.scholarAt);
      scholar.root.position.copy(sat);
      desk.add(scholar.root);
      const talk = HOUSE_OBJECTS.find((o) => o.id === 'scholar')!;
      const room: RoundsRoom = {
        g, desk, sat, half: [hx, hz], obstacles: b.obstacles, walled: inTower, cases: study.cases,
        shelves: shelfMeshes, stack: built.stack, chair: built.chair, chairBody: b.obstacles[built.chairAt], held, openHeld, talk, cloth, puff,
        globe: built.globe, openAs, ladder, gift,
      };
      roundsRoom = room;
      rounds = scholarRounds(scholar, room);
      // (posed once now: its first frame drawn, a warm-up's, is as he reads)
      scholar.update(0, null, false);
    },
    folk: () => scholar,
    rounds: () => rounds,
    // (after the warm-up's draw: the study's books hidden again, a closed one stood at the room's middle as a white
    // block till a study used its slot; the chart's and the plate's maps let go till the room is shown)
    warmed: () => {
      vault.root.visible = giftMedallion.visible = false;
      studyHidden();
      letMapGo(chartMap());
      letMapGo(plateMap());
    },
    finished(room: Room) {
      // (the warm-up's draw shows the page he turns too, hidden but while he turns it: a hidden mesh compiles
      // nothing, and its back's program would have been compiled at his first turn; his next pose hides it again)
      const shell = room.showAll;
      room.showAll = () => {
        shell();
        if (scholar) scholar.page.visible = true;
        gift.visible = giftMedallion.visible = vault.root.visible = true;
        // (and what he holds and wears only while he's up: shown for the warm-up's draw, hidden again by his rounds)
        held.visible = openHeld.visible = cloth.visible = true;
        studyShown();
        for (const m of scholar?.parts ?? []) if (/ standing$|^scholar robe/.test(m.name)) m.visible = true;
      };
    },
  };
}
