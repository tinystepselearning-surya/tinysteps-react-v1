import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHRISTMAS_ANCHORS, CHRISTMAS_ORNAMENTS, availableChristmasAnchors, nextChristmasAnchor, nearestChristmasAnchor, moveChristmasOrnament } from '../../src/lib/christmasTreeGame.ts';

test('14 ornaments and anchors; retain original star and omit two duplicates', () => {
  assert.equal(CHRISTMAS_ORNAMENTS.length, 14);
  assert.equal(CHRISTMAS_ANCHORS.length, 14);
  assert.equal(new Set(CHRISTMAS_ORNAMENTS.map(x => x.id)).size, 14);
  assert.equal(CHRISTMAS_ORNAMENTS.some(x => x.id === 5 || x.id === 15), false);
  assert.deepEqual(availableChristmasAnchors({}, 1), [0]);
});
test('all ornaments can be placed in any order with the tree top reserved', () => {
  let placement = {};
  for (const { id } of [...CHRISTMAS_ORNAMENTS].reverse()) {
    const next = nextChristmasAnchor(placement, id); assert.notEqual(next, null);
    placement = moveChristmasOrnament(placement, id, next);
  }
  assert.equal(Object.keys(placement).length, 14);
  assert.equal(new Set(Object.values(placement)).size, 14);
  assert.equal(placement[1], 0);
});
test('occupied positions, invalid IDs and star misuse cannot overwrite or duplicate ornaments', () => {
  const placement = { 2: 1, 1: 0 };
  assert.equal(moveChristmasOrnament(placement, 3, 1), placement);
  assert.equal(moveChristmasOrnament(placement, 3, 0), placement);
  assert.equal(moveChristmasOrnament(placement, 1, 3), placement);
  assert.equal(moveChristmasOrnament(placement, 5, 3), placement);
  assert.equal(moveChristmasOrnament(placement, 2, 99), placement);
});
test('snap, rearrange and return to tray work without mutating previous state', () => {
  const initial = { 2: 1 };
  const anchor = CHRISTMAS_ANCHORS[3];
  assert.equal(nearestChristmasAnchor(initial, 2, anchor.x, anchor.y, .55), 3);
  assert.equal(nearestChristmasAnchor(initial, 2, -0.1, .5, .55), null);
  assert.equal(nearestChristmasAnchor(initial, 1, .5, .9, .55), null);
  const moved = moveChristmasOrnament(initial, 2, 3);
  assert.deepEqual(initial, { 2: 1 }); assert.deepEqual(moved, { 2: 3 });
  assert.deepEqual(moveChristmasOrnament(moved, 2, null), {});
});
