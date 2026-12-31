// `npm run lab -- cloud`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { CLOUD_SCENARIOS } from '../cloudScenarios.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab cloud`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'cloud saves end to end, two devices each with a passkey against a saves service of the lab\'s own (an '
    + 'account made and slot 2 chosen as the cloud save, a slot of the class on show played at once with the other '
    + 'heroes cold (#576), a second device signed in by a code with every slot full, a '
    + 'scene played once for the save across both devices and once a save slot (a battleground\'s first visit, a '
    + 'Trials\' scene), a volume and a stash filter gone up by themselves and played as they come down, a '
    + 'hero changed on both while one was offline, different heroes changed on each, the second device opened again '
    + 'cold with a change waiting in the cloud and its play saved before its warm-up ends (#556), curios bought by '
    + 'one hero and arranged on the first device and the second\'s house redrawn as they come down, the first\'s '
    + 'page closed within a second of a change (sent as it leaves), a session refused (401) said on a card in '
    + 'the lobby, and the cloud save\'s heroes deleted, the next sign-in asked which save goes up: each device\'s '
    + 'slots and the service\'s save read back; the bar and dialogs pictured within the window at desktops\', a '
    + 'tablet\'s and a phone\'s sizes, `out/cloud`; `--canary` has slot 2 played by '
    + 'another class, drops an item from a download, the scenes seen and the volumes from '
    + 'the second device\'s downloads, the cloud\'s change from the hero played after the reboot, and has a hero '
    + 'changed on both written over with nobody asked)',
  variants: {
    '--google': 'real sign-in controls/window and lightweight callback, with local OAuth replies: no game reload, one '
      + 'nonce-bound finish, link, cancel and blocked-popup redirect; `--canary` supplies an invalid code.',
  },
  help:
    "cloud saves end to end: two devices, each with a passkey of its own, on the save slots screen's cloud bar " +
    "and dialogs against a saves service of the lab's own (server/saves): an account made and slot 2 chosen as the " +
    "cloud save, slot 2 and slot 1 played in turn with the other heroes' and the fight's programs cold (each at " +
    "once, by the hero on show, with that slot's gear and keys, #576), a second device " +
    'signed in by a code with every slot full (the slot lost named before anything ' +
    "changes), a hero changed on both while one was offline (asked, the cloud's kept, the other copy lost or " +
    'moved to a free slot as the dialog said), different heroes changed on each (no question, both kept), the ' +
    'second device opened again cold with a change waiting in the cloud and its play saved before its warm-up ' +
    'ends (the change kept in play, in its slot and in the service, #556), curios bought by a hero other than ' +
    "the one played and arranged on the first device, the second's house redrawn with them as they come down " +
    "(house), the first's page closed 0.3 s after a change, which goes up as it leaves (closed), and a " +
    'session refused (401) said on a card in the lobby, not on the save slots bar alone (expired, pictured ' +
    'trouble-<screen>.png), and slot 1 deleted while it is the cloud save (its dialog says other devices lose it ' +
    "too; signed in afresh, the device is asked which save goes up, none of its slots moved: deleted); the " +
    "lab's service and pages lift the write limits (cloudPace.ts); each " +
    "device's slots and the service's save read back, and the bar and dialogs pictured within the window at " +
    "desktops', a tablet's and a phone's sizes (out/cloud)",
  options: {
    google: {
      kind: 'switch',
      help: 'Google window sign-in/link, cancel and redirect fallback alone (local replies)',
    },
    pictures: {
      kind: 'switch',
      help: "picture the screen at each moment, and film the saves' moves (=false: the checks alone)",
    },
    scenarios: {
      kind: 'list',
      usage: 'a,b',
      choices: CLOUD_SCENARIOS,
      help: 'these alone (each builds on the ones before it: `link` stands by itself)',
    },
    canary: {
      kind: 'switch',
      help: 'slot 2 last played with another class, the mage\'s items dropped from the '
        + 'second device\'s download, the scenes seen and the volumes dropped from its '
        + 'downloads, the cloud\'s change from the hero it plays after its reboot, and a hero written over with '
        + 'nobody asked: each caught',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    if (options.google) {
      const { runGoogleWindow } = await import('../googleWindow.mjs');
      return runGoogleWindow(side, { canary: Boolean(options.canary), pictures: options.pictures !== false });
    }
    const { runCloud } = await import('../cloud.mjs');
    return runCloud(side, { canary: Boolean(options.canary), pictures: options.pictures !== false,
      scenarios: options.scenarios });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
