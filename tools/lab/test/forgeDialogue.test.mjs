import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ForgeDialogue } from '../../../src/audio/forgeDialogue.ts';

test('forge voices follow the exchange and stay local to the listener', t => {
  const heard = [];
  let stopped = 0;
  const voice = name => ({ name, lang: 'en-US', localService: true });
  const engine = {
    getVoices: () => [{ ...voice('David remote'), localService: false }, voice('Mark'), voice('David')],
    speak: line => heard.push(line),
    cancel: () => stopped++,
  };
  const globals = {
    window: { speechSynthesis: engine }, document: { hidden: false },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  const scene = new ForgeDialogue();
  scene.say('odo', 'Too heavy for one! Take a side?', 2.1, 1);
  scene.say('smith', 'Aye.', 1.2, .5);
  assert.equal(stopped, 1);
  assert.deepEqual(heard.map(line => line.voice.name), ['Mark', 'David']);
  assert.equal(heard[1].volume, heard[0].volume * .5);
  heard[0].onend();
  assert.equal(scene.active, true);
  scene.step(.1, false);
  assert.equal(scene.active, false);
  scene.say('odo', 'Hello there!', 2, 0);
  engine.getVoices = () => [];
  scene.say('smith', 'Bye, Odo.', 1, 1);
  assert.equal(heard.length, 2);
});
