import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSceneControls} from '../scene.mjs';

test('scene edits coalesce per frame and preserve unrelated lighting values', () => {
  const frames = [], changes = [];
  const defaults = Object.freeze({x: -0.7, shadowWeight: 1, rimColorAlpha: 1});
  const update = createSceneControls({
    setSolidBackground: rgb => changes.push(['rgb', rgb]),
    updatePreviewLight: (light, angle) => changes.push(['light', light, angle])
  }, defaults, theme => changes.push(['theme', theme]), callback => frames.push(callback));
  update('light', null, 10, 0.2, 0.5);
  update('light', 0, -90, 0, 2);
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.deepEqual(changes.splice(0), [
    ['theme', 'light'], ['rgb', 0],
    ['light', {x: -0.7, shadowWeight: 0, rimColorAlpha: 2}, -90]
  ]);
  update('dark', 0xffffff, -90, 0, 2);
  frames.shift()();
  assert.deepEqual(changes.splice(0), [['theme', 'dark'], ['rgb', 0xffffff]]);
  update('dark', null, 0, 1, 1);
  frames.shift()();
  assert.deepEqual(changes, [['rgb', null], ['light', defaults, 0]]);
});
