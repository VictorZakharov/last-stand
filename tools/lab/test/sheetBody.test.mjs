import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetBody } from '../../../src/ui/kit/sheetBody.ts';

test('entering and leaving the hall preserve sheet matches, including on a first visit', () => {
  assert.equal(sheetBody('in-hall'), sheetBody(''));
  assert.equal(sheetBody('loaded touch in-hall'), sheetBody('loaded touch'));
  assert.equal(sheetBody('in-hall loaded touch'), sheetBody('loaded touch'));
  assert.equal(sheetBody('unarmed loaded in-hall'), sheetBody('unarmed loaded landscape-only'));
  assert.equal(sheetBody('loaded landscape-only in-hall touch'), sheetBody('loaded touch'));
});

test('another class changing in the same batch still invalidates the sheets', () => {
  assert.notEqual(sheetBody('loaded in-hall'), sheetBody('loaded touch'));
  assert.notEqual(sheetBody('in-hall'), sheetBody('in-hallway'));
  assert.notEqual(sheetBody('landscape-only'), sheetBody('landscape-only-preview'));
  assert.notEqual(sheetBody('loaded in-hall'), sheetBody('loaded turn-asked'));
});
