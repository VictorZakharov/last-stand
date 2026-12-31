// The keeper's hands closed on what he holds (entities/models/stickGrip.ts), read by the measure his whole day is read
// by (page/keeperGrips.ts `readHand`): each handle, at every slant his palm takes, no digit in it and none off it. His
// thumb lay 3 to 5 mm in a steeply held mug, found only as his whole day was played (#1750).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

/** the slants tried, across the most a palm gives: between those solved for too */
const SLANTS_TRIED = 17;
/** the shares of a hand's closing round a thing tried */
const SHUT_TRIED = [0, 0.25, 0.5, 0.75, 1];
/** the most a thumb's root turns from an idle hand's (degrees: a person's opposes by some 80). Solved freely, it was
 *  150 to 178 degrees round behind a mug, and as he opened his hand the skin beside it was a torn sheet */
const THUMB_TURNS_MOST = 85;

let host;
let game;

before(async () => {
  host = await gameHost({ width: 640, height: 360 });
  const [hands, grip, keeper, closes, grips, api] = await Promise.all([
    host.load('/src/entities/models/hands.ts'),
    host.load('/src/entities/models/stickGrip.ts'),
    host.load('/src/entities/models/keeper.ts'),
    host.load('/src/entities/models/keeperCloses.ts'),
    host.load('/tools/lab/page/keeperGrips.ts'),
    host.load('/src/engine/api/index.ts'),
  ]);
  game = { ...hands, ...grip, ...keeper, ...closes, ...grips, api };
});

after(() => host.close());

/** One of his hands, on a joint of its own. */
function handOf(side) {
  const { api, buildHand } = game;
  const skin = new api.LitMaterial();
  const wrist = new api.Node();
  return buildHand(wrist, side, skin, skin, 1.06, skin);
}

/** What `hand` does wrong `shut` (0 open, 1 closed) on a handle of radius `r` lying `slant` across its palm. */
function closedOn(hand, r, slant, shut = 1) {
  const { api, closeOnStick, digitsBetween, openForStick, fistAxisLocal, fistWay, readHand } = game;
  closeOnStick(hand, r, slant);
  digitsBetween(hand, shut, () => openForStick(hand, slant, r), () => closeOnStick(hand, r, slant));
  hand.vis.parent.updateMatrixWorld(true);
  const from = hand.vis.localToWorld(fistAxisLocal(hand, r, new api.Vec3()));
  const way = fistWay(hand, new api.Vec3()).transformDirection(hand.vis.matrixWorld);
  return readHand(hand, { from, way, r });
}

test('his hands close on every handle he holds, none of a digit in it and none off it', () => {
  const { GRIPS, GRIP_MOST, SLANT } = game;
  const wrong = [];
  for (const side of [1, -1]) {
    const hand = handOf(side);
    for (const [thing, r] of Object.entries(GRIPS)) {
      if (thing === 'rag') continue;
      for (let k = 0; k < SLANTS_TRIED; k++) {
        const slant = (k / (SLANTS_TRIED - 1) * 2 - 1) * SLANT;
        const read = closedOn(hand, r, slant);
        const past = ['sunk', 'loose', 'thumb'].filter((name) => read[name] > GRIP_MOST[name]);
        const said = past.map((name) => `${name} ${read[name].toFixed(1)} mm`).join(', ');
        const at = `${side > 0 ? 'left' : 'right'} hand, ${thing}, ${(slant * 180 / Math.PI).toFixed(0)} degrees`;
        if (past.length) wrong.push(`${at}: ${said} (${read.deepest})`);
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test('his hand closes round each thing from open with no digit through it', () => {
  const { GRIPS, GRIP_MOST, SLANT } = game;
  const wrong = [];
  for (const side of [1, -1]) {
    const hand = handOf(side);
    for (const thing of ['mug', 'broom', 'poker']) {
      for (let k = 0; k < SLANTS_TRIED; k++) {
        const slant = (k / (SLANTS_TRIED - 1) * 2 - 1) * SLANT;
        for (const shut of SHUT_TRIED) {
          const { sunk, deepest } = closedOn(hand, GRIPS[thing], slant, shut);
          const at = `${side > 0 ? 'left' : 'right'} hand, ${thing}, ${(slant * 180 / Math.PI).toFixed(0)} degrees`;
          if (sunk > GRIP_MOST.sunk) wrong.push(`${at}, ${shut} shut: sunk ${sunk.toFixed(1)} mm (${deepest})`);
        }
      }
    }
  }
  assert.deepEqual(wrong, []);
});

/** How far `hand`'s thumb is turned at its root from an idle hand's as `posed` leaves it (degrees). */
function thumbTurned(hand, posed) {
  const root = hand.thumb.j[0].quaternion;
  game.poseHand(hand, 0.5, 0.14, 0, 0, 0);
  const idle = root.clone();
  posed();
  return idle.angleTo(root) * 180 / Math.PI;
}

test('his thumb never turns further than a thumb does, open or closed', () => {
  const { GRIPS, SLANT, closeOnStick, openForStick } = game;
  const wrong = [];
  for (const side of [1, -1]) {
    const hand = handOf(side);
    for (const [thing, r] of Object.entries(GRIPS)) {
      for (let k = 0; k < SLANTS_TRIED; k++) {
        const slant = (k / (SLANTS_TRIED - 1) * 2 - 1) * SLANT;
        const turned = {
          closed: thumbTurned(hand, () => closeOnStick(hand, r, slant)),
          open: thumbTurned(hand, () => openForStick(hand, slant, r)),
        };
        for (const [how, by] of Object.entries(turned)) {
          const at = `${side > 0 ? 'left' : 'right'} hand, ${thing}, ${((slant * 180) / Math.PI).toFixed(0)}` +
            ` degrees, ${how}`;
          if (by > THUMB_TURNS_MOST) wrong.push(`${at}: turned ${by.toFixed(0)} degrees`);
        }
      }
    }
  }
  assert.deepEqual(wrong, []);
});
