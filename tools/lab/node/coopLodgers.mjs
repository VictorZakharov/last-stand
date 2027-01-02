// `lab coop --scenarios lodgers`: the Ember & Oak's upper floor shared (from Kenneth's list of 24 Dec 2026: beds lain
// on and stools sat on upstairs, which must show right for the other player). Both go into the tavern; the guest lies
// on a bed upstairs, then sits on a stool there. The host, upstairs too, must see him down, laid back on the bed alone,
// and on that floor; from the hall below, the host must not see him. `--canary` has the host
// stand downstairs for the first reading, which must read as the guest not shown.

/** how far off the upper floor a sat or lain body may be drawn (m) */
const OFF = 0.15;
/** frames for the tavern to be gone into, for him to sit or lie (six seconds idle first, and the Warrior's sword and
 *  shield laid by: down on the stool by the 875th), for it to be heard, and for him to get up */
const ENTER_FRAMES = 240;
const USE_FRAMES = 1000;
const HEARD_FRAMES = 60;
/** how far down, and how far laid back, counts as there (a share) */
const WHOLE = 0.97;

/**
 * Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`.
 */
export async function lodgersShared(pair, callPage, lines, { canary = false, pictures = false }) {
  const problems = [];
  const [host, guest] = pair.pages;
  await Promise.all([host, guest].map((page) => callPage(page, 'coopEnterHouse', { id: 'tavern' })));
  await pair.run(ENTER_FRAMES);
  for (const kind of ['bed', 'stool']) {
    await callPage(host, 'coopLodgersWatch', { kind, up: !canary });
    await callPage(guest, 'coopLodgersUse', { kind });
    await pair.run(USE_FRAMES);
    await pair.run(HEARD_FRAMES);
    const own = await callPage(guest, 'coopLodgersSeen', { own: true });
    if (own.down < WHOLE || (kind === 'bed' && own.laid < WHOLE)) {
      problems.push(`lodgers: the guest never got onto the ${kind} (${said(own)})`);
      continue;
    }
    const seen = await callPage(host, 'coopLodgersSeen', { own: false });
    lines.push(`the guest on the ${kind}: ${said(own)}; as the host shows him: ${said(seen)}`);
    if (pictures) lines.push(`pictured ${(await pair.picture(`lodgers-${kind}`)).join(', ')}`);
    problems.push(...faultsOf(kind, seen).map((fault) => `lodgers: ${fault}`));
    if (canary) return canaryRead(problems, lines);
    await callPage(host, 'coopLodgersWatch', { kind, up: false });
    await pair.run(HEARD_FRAMES);
    const below = await callPage(host, 'coopLodgersSeen', { own: false });
    lines.push(`  from the hall below: ${below.shown ? 'shown' : 'not shown'}`);
    if (below.shown) problems.push(`lodgers: the guest on the ${kind} upstairs is shown to the host in the hall`);
    await callPage(guest, 'coopStandUp');
    await pair.run(HEARD_FRAMES);
  }
  return problems;
}

/** What's wrong with how the host shows the guest on the `kind` seat. */
function faultsOf(kind, { down, laid, high, floor, shown }) {
  const faults = [];
  if (!shown) faults.push(`the guest on the ${kind} isn't shown to the host`);
  if (down < WHOLE) faults.push(`the host shows the guest ${percent(down)} down on the ${kind}`);
  if (kind === 'bed' && laid < WHOLE) faults.push(`the host shows the guest ${percent(laid)} laid back on the bed`);
  if (kind === 'stool' && laid > 1 - WHOLE) faults.push('the host shows the guest laid back on a stool');
  if (Math.abs(high - floor) > OFF) faults.push(`the host shows the guest ${high.toFixed(2)} m up on the ${kind}`);
  return faults;
}

/** The canary's reading: the guest upstairs must have read as not shown to the host downstairs. */
function canaryRead(problems, lines) {
  const caught = problems.some((problem) => problem.includes("isn't shown"));
  lines.push(`canary: the host stood in the hall ${caught ? 'caught' : 'went unseen'}`);
  return caught ? [] : ['lodgers: canary: the host stood in the hall went unseen'];
}

const percent = (share) => `${Math.round(share * 100)}%`;

const said = ({ down, laid, high, shown }) =>
  `${percent(down)} down, ${percent(laid)} laid back, ${high.toFixed(2)} m up${shown ? '' : ', not shown'}`;
