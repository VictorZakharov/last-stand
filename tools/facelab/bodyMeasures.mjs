// Face harness: the page's own measures of the beard, hair, shoulders and neck (beard.ts, hair.ts, shoulders.ts,
// neck.ts), taken in the studio's page (shoot.mjs) on a model of the hero built afresh at rest, and written as the
// lines the report takes in: beard.txt and body.txt.
import { writeFileSync } from 'fs';
import { join } from 'path';

const joined = (values) => values.join(' ');

/** A beard's shape over one body, in words; `i` numbers its pictures. */
function beardLines(name, beard, i) {
  return [
    `  ${name} (beard-front-${i}.png, beard-side-${i}.png): ${beard.len.toFixed(0)} mm below the chin, ` +
      `widest ${beard.flare} of the jaw, rows split ${beard.split}, full ${beard.fill}`,
    `    tapering ${joined(beard.taper)} (a quarter, half, three quarters, nine tenths down), cards hidden by the ` +
      `body ${beard.hidden}`,
    `    cheek line at 20 30 40 50 mm out: ${joined(beard.cheek)}, at the face's outline ${beard.cheekOut}; side ` +
      `(back..front) ${beard.side.join(', ')}; deepest ${beard.depth} mm`,
  ];
}

/**
 * A beard of cards: its shape at rest over each body it may lie on, and its cards the body hides (beard.txt, and its
 * masks beard-front-N.png and beard-side-N.png); nothing for a hero without one.
 * @param {import('playwright-core').Page} page the studio's
 * @param {string} cls
 * @param {string} out the tag's folder
 */
export async function measureBeard(page, cls, out) {
  const measured = await page.evaluate(async (heroClass) => {
    const { measureBeard: measure } = await import('/tools/facelab/beard.ts');
    const { buildModel } = await import('/src/entities/models/index.ts');
    const { CLASSES } = await import('/src/data/classes/index.ts');
    const { player } = __G;
    const who = CLASSES[heroClass].model;
    if (!player.model.root.getObjectByName('beard')) return null;
    const model = buildModel(who);
    const rest = [];
    for (const chest of [true, false]) {
      model.setGear({ ...player.gear, helm: false, chest, hands: true });
      rest.push({ name: chest ? 'chest item' : 'no chest item', beard: measure(model.root, who) });
    }
    model.dispose?.();
    return { rest, hidden: measure(player.model.root, who).hidden };
  }, cls);
  if (!measured) return;
  const lines = ['', "beard (beard.ts; mm in the face's frame, at rest; widths against the jaw's)"];
  for (const [i, { name, beard }] of measured.rest.entries()) {
    for (const [view, url] of [['front', beard.front], ['side', beard.sideView]]) {
      writeFileSync(join(out, `beard-${view}-${i}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
    lines.push(...beardLines(name, beard, i));
  }
  lines.push(`  as the hero stands: cards hidden by the body ${measured.hidden}`);
  writeFileSync(join(out, 'beard.txt'), `${lines.join('\n')}\n`);
}

/** How the hair lies, in words. */
function hairLines(hair) {
  return [
    `  off the skin just behind the hairline (90th percentile): forehead ${hair.edgeFront}, temples ` +
      `${hair.edgeTemple}`,
    `  locks' ends' heights (10th 50th 90th percentiles): at the sides ${joined(hair.endsSide)}, behind ` +
      `${joined(hair.endsBack)}; ears covered ${hair.ears}`,
  ];
}

/** A neck's shape in one dress, in words. */
function neckLines(name, neck) {
  if (!neck) return [`  ${name}: not measured`];
  const { seam } = neck;
  return [
    `  ${name}: head ${neck.head} mm round; neck just above the collar ${neck.base}, narrowest ${neck.min} at ` +
      `${neck.minAt} mm, under the jaw ${neck.top}, change ${neck.taper} per 10 mm; collar ${neck.c7} mm from a ` +
      "man's C7",
    `    seam into the head's skin at ${joined(seam.y)} mm (10th 50th 90th round it): step ${seam.step} mm, ` +
      `crease ${seam.turn} deg, colour dE ${seam.dE}, relief above it ${seam.relief} deg, roughness ` +
      `${seam.rough} over the neck's`,
    `    by sector (height/step/dE/L head/L neck/crease): ${seam.sectors}`,
  ];
}

/**
 * The hair (a wig's edge, a bob's hem, the ears covered), the shoulders (the slope from the neck, a coat hanger's bump)
 * and the neck (its girth up from the collar, the seam into the head's skin), on a model at rest, without armour and
 * with the chest item (body.txt).
 * @param {import('playwright-core').Page} page the studio's
 * @param {string} cls
 * @param {string} out the tag's folder
 */
export async function measureBody(page, cls, out) {
  const { hair, dressed } = await page.evaluate(async (heroClass) => {
    const { measureHair } = await import('/tools/facelab/hair.ts');
    const { measureShoulders } = await import('/tools/facelab/shoulders.ts');
    const { measureNeck } = await import('/tools/facelab/neck.ts');
    const { buildModel } = await import('/src/entities/models/index.ts');
    const { CLASSES } = await import('/src/data/classes/index.ts');
    const who = CLASSES[heroClass].model;
    const model = buildModel(who);
    const found = { hair: null, dressed: [] };
    for (const chest of [false, true]) {
      model.setGear({ ...__G.player.gear, helm: false, chest, hands: false });
      if (!chest) found.hair = measureHair(model.root, who);
      const name = chest ? 'chest item' : 'no chest item';
      found.dressed.push({ name, shoulders: measureShoulders(model), neck: measureNeck(model) });
    }
    model.dispose?.();
    return found;
  }, cls);
  const lines = ['', "hair (hair.ts; mm in the face's frame, at rest)"];
  if (hair) lines.push(...hairLines(hair));
  lines.push('shoulders (shoulders.ts; the front outline from the neck out)');
  for (const { name, shoulders } of dressed) {
    const sides = shoulders.map(({ side, slope, bump }) => `${side} slope ${slope} deg, bump ${bump} mm`);
    lines.push(`  ${name}: ${sides.join('; ')}`);
  }
  lines.push("neck (neck.ts; girth as a share of the head's: a man's 0.69, 0.76 at the base; heights above the " +
    'collar at the back)');
  for (const { name, neck } of dressed) lines.push(...neckLines(name, neck));
  writeFileSync(join(out, 'body.txt'), `${lines.join('\n')}\n`);
}
