// `lab cloud`'s scenarios by name, for its command line (node/commands/cloud.mjs, read at every `lab`) and its work
// (cloud.mjs, loaded as it runs).

/** Each scenario's name, in the order they run (each builds on the ones before it). */
export const CLOUD_SCENARIOS = [
  'link', 'slots', 'download', 'scenes', 'settings', 'conflict', 'merge', 'reboot', 'house', 'closed', 'expired',
  'deleted',
];
