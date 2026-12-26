import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindExpressions} from '../expressions.mjs';

test('only complete expressions are offered for the loaded mesh', () => {
  const mesh = {
    morphTargetDictionary: {'BS_eye.eye_close':0, 'BS_eye.eye_happy':1, 'BS_look.look_up':2},
    morphTargetInfluences: [0, 0.5, 0.25]
  };
  const face = bindExpressions({traverse: visit => visit(mesh)});
  assert.deepEqual(face.available, ['neutral', 'closed']);
  face.select('closed', 1);
  assert.deepEqual(mesh.morphTargetInfluences, [1, 0, 0.25]);
  face.select('happy', 1);
  assert.deepEqual(mesh.morphTargetInfluences, [0, 0.5, 0.25]);
  assert.deepEqual(bindExpressions({traverse: visit => visit({})}).available, []);
});

test('overlays share a single blend and auto restores the latest animation frame', () => {
  const weights = [0, 0.5];
  const mesh = {
    morphTargetDictionary: {'BS_eye.eye_close':0, 'BS_mouth.mouth_a':1},
    morphTargetInfluences: weights
  };
  const face = bindExpressions({traverse: visit => {visit(mesh); visit({...mesh});}});
  face.select('closed', 0.5);
  assert.deepEqual(weights, [0.5, 0.25]);
  for (let i=0; i<20; i++) {
    face.restore();
    assert.deepEqual(weights, [0, 0.5]);
    face.apply();
    assert.deepEqual(weights, [0.5, 0.25]);
  }
  face.restore();
  weights[0] = 0.25;
  face.apply();
  assert.deepEqual(weights, [0.625, 0.25]);
  face.select('auto', 1);
  assert.deepEqual(weights, [0.25, 0.5]);
});
