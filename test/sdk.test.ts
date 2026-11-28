import assert from 'node:assert/strict';
import { test } from 'node:test';
import { definePlugin } from '../src/index.js';
import { defineWebPlugin } from '../src/web.js';

test('definePlugin returns the very definition it was given', () => {
  const def = { setup() {} };
  assert.equal(definePlugin(def), def);
});

test('defineWebPlugin returns the very definition it was given', () => {
  const def = { Tab: () => null };
  assert.equal(defineWebPlugin(def), def);
  assert.deepEqual(defineWebPlugin({}), {});
});
