// What a sheet reads of its tree's own element and of the page's attributes (src/ui/kit/sheetReads.ts): the
// attributes its selectors name, the writes that change nothing drawn, and the switches, a class of the tree's own
// element whose toggling follows only the nodes a rule under it matched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runnerImport } from 'vite';
import { Switches, attributesNamed, undrawn } from '../../../src/ui/kit/sheetReads.ts';

/** An element's class list, as much of it as a switch reads. */
class ClassList extends Set {
  contains(name) {
    return this.has(name);
  }
}

/** An element with `classes`. */
const elementWith = (...classes) => ({ classList: new ClassList(classes) });

/** A sheet's node, as much of it as a switch keeps: a thing with an identity. */
const node = (name) => ({ name });

test('the attributes a sheet names are those in its selectors\' brackets', () => {
  const sheet = [
    { at: '#menu .slot[draggable="true"]' },
    { at: '.tab[aria-pressed="true"], .fold[ aria-expanded ]' },
    { at: '#menu[data-open="inventory"] #stash' },
    { at: '.plain' },
  ];
  assert.deepEqual([...attributesNamed(sheet)].sort(), ['aria-expanded', 'aria-pressed', 'data-open', 'draggable']);
});

test('a write for a screen reader or the browser\'s tip draws nothing, unless a selector names it', () => {
  const named = new Set(['aria-expanded']);
  assert.equal(undrawn('aria-hidden', named), true);
  assert.equal(undrawn('aria-label', named), true);
  assert.equal(undrawn('title', named), true);
  assert.equal(undrawn('aria-expanded', named), false);
});

test('stowing the bag preserves child matches unless a selector reads aria-hidden', async () => {
  const { module: { ownKey } } = await runnerImport('./src/ui/kit/sheetRules.ts', {
    configFile: false, logLevel: 'error',
  });
  const panel = { tagName: 'DIV', ...elementWith('panel'), attributes: [{ name: 'class', value: 'panel' }] };
  const key = (selector) => ownKey(panel, false, new Set(['panel']), attributesNamed([{ at: selector }]));
  const shown = key('.panel .slot');
  panel.attributes.push({ name: 'aria-hidden', value: 'true' });
  assert.equal(key('.panel .slot'), shown);
  assert.notEqual(key('.panel[aria-hidden] .slot'), shown);
  panel.attributes.push({ name: 'data-open', value: 'inventory' });
  assert.notEqual(key('.panel[data-open] .slot'), shown);
});

test('the flags only the page\'s stylesheet reads draw nothing, so a window resized follows no screen whole', () => {
  for (const flag of ['data-kit-modal', 'data-kit-screen', 'data-kit-charging', 'data-kit-resizing']) {
    assert.equal(undrawn(flag, new Set()), true, flag);
  }
  assert.equal(undrawn('data-kit-resizing', new Set(['data-kit-resizing'])), false);
});

test('a class, a style or any other attribute is always drawn', () => {
  const named = new Set();
  for (const attribute of ['class', 'style', 'hidden', 'draggable', 'data-open', 'titled']) {
    assert.equal(undrawn(attribute, named), false, attribute);
  }
});

test('a rule under a switch applies only while the element has its class', () => {
  const element = elementWith();
  const switches = new Switches(element);
  const [stowed, plain] = switches.compiled([{ at: '.panel', under: 'stowed' }, { at: '.panel' }]);
  assert.equal(plain.when, undefined);
  assert.equal(stowed.when(), false);
  element.classList.add('stowed');
  assert.equal(stowed.when(), true);
});

test('a rule under a switch keeps its own condition', () => {
  const element = elementWith('stowed');
  let wide = false;
  const [rule] = new Switches(element).compiled([{ at: '.panel', under: 'stowed', when: () => wide }]);
  assert.equal(rule.when(), false);
  wide = true;
  assert.equal(rule.when(), true);
});

test('a compiled sheet compiled again is as it was', () => {
  const switches = new Switches(elementWith());
  const once = switches.compiled([{ at: '.panel', under: 'stowed' }]);
  assert.equal(switches.compiled(once)[0], once[0]);
});

test('a switch toggled wakes the nodes a rule under it matched, and no other', () => {
  const element = elementWith();
  const switches = new Switches(element);
  const rules = switches.compiled([{ at: '.panel', under: 'stowed' }, { at: '.cell' }]);
  const panel = node('panel');
  const cell = node('cell');
  switches.matched(panel, [rules[0]]);
  switches.matched(cell, [rules[1]]);
  element.classList.add('stowed');
  assert.deepEqual(switches.toggled(() => true), [panel]);
  assert.deepEqual(switches.toggled(() => true), [], 'read again with nothing toggled');
  element.classList.delete('stowed');
  assert.deepEqual(switches.toggled(() => true), [panel]);
});

test('a class that is no switch has the tree follow whole', () => {
  const element = elementWith();
  const switches = new Switches(element);
  switches.compiled([{ at: '.panel', under: 'stowed' }]);
  element.classList.add('ahead');
  assert.equal(switches.toggled(() => true), null);
  element.classList.add('stowed');
  element.classList.delete('ahead');
  assert.equal(switches.toggled(() => true), null, 'a switch toggled with another class');
});

test('a node gone from the tree is forgotten', () => {
  const element = elementWith();
  const switches = new Switches(element);
  const rules = switches.compiled([{ at: '.panel', under: 'stowed' }]);
  const kept = node('kept');
  const gone = node('gone');
  switches.matched(kept, rules);
  switches.matched(gone, rules);
  element.classList.add('stowed');
  assert.deepEqual(switches.toggled((asked) => asked !== gone), [kept]);
  element.classList.delete('stowed');
  assert.deepEqual(switches.toggled(() => true), [kept]);
});
