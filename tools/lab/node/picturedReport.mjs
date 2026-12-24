// Transfer a picture-heavy report without putting every image in one Playwright pipe message.

/** Reads the report's text and problems, then each pictured moment in order, its pictures put in `hold` as it comes
 *  (pictureHold.mjs), where one is given. */
export async function readPicturedReport(report, hold = null) {
  const result = await report.evaluate(({ moments, ...rest }) => ({ ...rest, count: moments.length }));
  const moments = [];
  for (let index = 0; index < result.count; index++) {
    const moment = await report.evaluate((value, index) => value.moments[index], index);
    moments.push(hold ? hold.take(moment) : moment);
  }
  const { count, ...rest } = result;
  return { ...rest, moments };
}
