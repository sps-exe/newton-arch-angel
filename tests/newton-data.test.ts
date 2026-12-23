import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readAssignments, readLectures, readPerformance } from '../src/mcp/newton-data.js';

test('reads an assignment in the form Newton School sends', () => {
  assert.deepEqual(
    readAssignments({
      assignments: [
        {
          hash: 'abc',
          title: 'Loops',
          subject_name: 'Maths',
          end_timestamp: Date.UTC(2026, 0, 1),
          total_questions: 4,
          url: 'https://example.com/abc',
        },
      ],
    }),
    [
      {
        id: 'abc',
        title: 'Loops',
        subject: 'Maths',
        due: '2026-01-01T00:00:00.000Z',
        questions: 4,
        url: 'https://example.com/abc',
      },
    ]
  );
});

test('keeps an assignment whose optional fields are missing or broken', () => {
  const [assignment] = readAssignments([
    { hash: 'a', end_timestamp: 'soon', total_questions: -2 },
  ])!;
  assert.equal(assignment.title, 'Untitled assignment');
  assert.equal(assignment.due, null);
  assert.equal(assignment.questions, null);
});

test('skips items it cannot use and rejects answers without a list', () => {
  assert.deepEqual(readAssignments({ assignments: [null, 'x', {}, { title: 'no id' }] }), []);
  for (const bad of [null, 'text', 5, {}, { assignments: null }]) {
    assert.equal(readAssignments(bad), null);
  }
});

test('removes control characters that could change the terminal', () => {
  const [assignment] = readAssignments([{ hash: 'a', title: '\u001b[2JHello\n' }])!;
  assert.equal(assignment.title, '[2JHello');
});

test('missing progress and lectures are empty, not errors', () => {
  assert.deepEqual(readPerformance({ performance: null }), {});
  assert.deepEqual(readLectures({}), []);
  assert.deepEqual(readLectures({ recent_lectures: [{ hash: 'only-one-id' }] }), []);
});
