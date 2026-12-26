// `lab lobbystart`'s judgement of a slow frame: a return with one is opened once more, and held to both.

/**
 * Two returns' reports as one (`first` had a frame past the limit, `slow`): a problem only if `again` has one too. A
 * piece slow by its own work is slow on every return, where a pause of the browser's or the PC's lands in one (as
 * `hallBuiltBehind` judges the heroes built behind the village). Every other problem of either is one.
 */
export function heldToBoth(first, again) {
  const problems = [...first.problems, ...again.problems];
  if (again.slow) problems.push(`${first.slow}; opened once more, ${again.slow}`);
  const lines = [first.text, `${first.slow}: opened once more, to tell its own work from a pause`, again.text];
  return { text: lines.join('\n'), problems };
}
