import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { problem, readState } from '../src/web/saved.js';

const item = {
  id: 'a',
  title: 'Essay',
  subject: '',
  due: '2026-01-10T12:00:00.000Z',
  questions: null,
  url: null,
  weight: 12.5,
  difficulty: 3,
};
const state = { assignments: [item], progress: '', target: '85' };

test('saved assignments come back unchanged, also with no due date or an empty list', () => {
  for (const saved of [
    state,
    { ...state, assignments: [] },
    { ...state, assignments: [{ ...item, due: null }] },
  ]) {
    assert.deepEqual(readState(JSON.stringify(saved)), saved);
  }
});

test('missing or damaged saved data is refused', () => {
  const broken = [
    { title: 5 },
    { due: 'soon' },
    { weight: 101 },
    { weight: '5' },
    { difficulty: 0 },
  ];
  for (const change of broken) {
    const text = JSON.stringify({ ...state, assignments: [{ ...item, ...change }] });
    assert.equal(readState(text), null, text);
  }
  for (const text of [
    null,
    '',
    '{',
    'null',
    '[]',
    '{"assignments":[null],"progress":"","target":""}',
  ]) {
    assert.equal(readState(text), null, String(text));
  }
});

test('a wrong value is explained in words', () => {
  const input = (type: string, valid: boolean) =>
    ({ type, min: '0', max: '100', validity: { valid } }) as HTMLInputElement;
  assert.equal(problem(input('number', false)), 'Use 0 to 100');
  assert.equal(problem(input('datetime-local', false)), 'Finish the date and time');
  assert.equal(problem(input('number', true)), '');
});

test('the built page is one file, so old and new files cannot mix', () => {
  const page = readFileSync('dist/page/index.html', 'utf8');
  assert.doesNotMatch(page, /<script[^>]*src=|rel="stylesheet"/);
  assert.match(page, /function rank\(/);
});
