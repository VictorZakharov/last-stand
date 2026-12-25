// Face harness: the figures the page's own measures give (beard.ts, hair.ts, neck.ts): a list's percentiles, and
// numbers rounded for the report.

/** The value `share` (0 to 1) of the way up the sorted `values`, one of them as it stands; NaN of none. */
export function percentile(values: number[], share: number): number {
  if (!values.length) return NaN;
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(share * (sorted.length - 1))];
}

/** The 10th, 50th and 90th percentiles. */
export const spread = (values: number[]): number[] => [0.1, 0.5, 0.9].map((share) => percentile(values, share));

/** `value` to the nearest one in `parts` (10: to a tenth). */
export const toNearest = (value: number, parts: number): number => Math.round(value * parts) / parts;

/** How many of `values` pass. */
export const countOf = <T>(values: T[], passes: (value: T) => boolean): number => values.filter(passes).length;

/** The sum of what `read` gives of each. */
export const sumOf = <T>(values: T[], read: (value: T) => number): number =>
  values.reduce((sum, value) => sum + read(value), 0);
