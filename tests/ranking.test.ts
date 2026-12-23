import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dueWithin24Hours,
  estimateDifficulty,
  progressScore,
  rank,
  timeLeft,
  workThrough,
  type Assignment,
} from '../src/core/ranking.js';

const now = Date.parse('2026-01-10T12:00:00Z');
const HOUR = 3_600_000;

function task(id: string, hours: number | null, extra: Partial<Assignment> = {}): Assignment {
  const due = hours === null ? null : new Date(now + hours * HOUR).toISOString();
  return { id, title: id, subject: '', due, questions: null, url: null, ...extra };
}

const order = (tasks: Assignment[], progress: number | null = 50, target = 85) =>
  rank(tasks, { progress, target, now }).ranked.map(({ id }) => id);

test('score is weight / difficulty / days left', () => {
  const { ranked } = rank([task('a', 48, { weight: 20, difficulty: 4 })], {
    progress: 50,
    target: 85,
    now,
  });
  assert.equal(ranked[0].score, 2.5);
});

test('weight, difficulty and due date each change the order', () => {
  const base = { weight: 10, difficulty: 5 };
  assert.deepEqual(order([task('a', 48, base), task('b', 48, { ...base, weight: 20 })]), [
    'b',
    'a',
  ]);
  assert.deepEqual(order([task('a', 48, base), task('b', 48, { ...base, difficulty: 2 })]), [
    'b',
    'a',
  ]);
  assert.deepEqual(order([task('a', 48, base), task('b', 24, base)]), ['b', 'a']);
});

test('with only Newton data, a shorter assignment beats a longer one due at the same time', () => {
  assert.deepEqual(
    order([task('long', 48, { questions: 12 }), task('short', 48, { questions: 2 })]),
    ['short', 'long']
  );
});

test('past due work is reported but never ranked first', () => {
  const { ranked, overdue } = rank([task('late', -1), task('next', 24)], {
    progress: 50,
    target: 85,
    now,
  });
  assert.deepEqual([ranked[0].id, overdue[0].id, ranked.length], ['next', 'late', 1]);
});

test('tasks inside the last 0.1 day keep their due order', () => {
  assert.deepEqual(order([task('two-hours', 2), task('one-hour', 1)]), ['one-hour', 'two-hours']);
});

test('no due date counts as 30 days, finished work is dropped', () => {
  assert.deepEqual(order([task('none', null), task('later', 40 * 24), task('soon', 24)]), [
    'soon',
    'none',
    'later',
  ]);
  assert.deepEqual(order([task('a', 24, { done: true }), task('b', null), task('c', null)]), [
    'b',
    'c',
  ]);
});

test('work under 5% is left out only once the target is reached', () => {
  const tasks = [
    task('tiny', 24, { weight: 4 }),
    task('edge', 24, { weight: 5 }),
    task('plain', 24),
  ];
  assert.equal(order(tasks, 84).length, 3);
  assert.equal(order(tasks, null).length, 3);
  assert.deepEqual(order(tasks, 85), ['plain', 'edge']);
});

test('ranking does not change the list it was given', () => {
  const tasks = [task('later', 48), task('sooner', 24)];
  order(tasks);
  assert.deepEqual(
    tasks.map(({ id }) => id),
    ['later', 'sooner']
  );
});

test('difficulty is half the questions, from 1 to 10', () => {
  assert.deepEqual([1, 3, 11, 50, null].map(estimateDifficulty), [1, 2, 6, 10, 5]);
});

test('progress is 70% questions and 30% attendance, or unknown', () => {
  const performance = {
    completed_assignment_questions: 90,
    total_assignment_questions: 120,
    lectures_attended: 40,
    total_lectures: 50,
  };
  assert.equal(progressScore(performance), 77);
  assert.equal(progressScore({ ...performance, total_lectures: 0 }), null);
  assert.equal(progressScore({}), null);
});

test('the 24 hour list is sorted and includes both ends of the day only', () => {
  const tasks = [task('b', 24), task('late', 0), task('a', 1), task('c', 25), task('none', null)];
  assert.deepEqual(
    dueWithin24Hours(tasks, now).map(({ id }) => id),
    ['a', 'b']
  );
});

test('time left is never rounded up to more than there is', () => {
  const left = (hours: number) => timeLeft(new Date(now + hours * HOUR).toISOString(), now);
  assert.deepEqual([0.001, 0.9, 1, 23.9, 47.9, 48].map(left), [
    '1 minute',
    '54 minutes',
    '1 hour',
    '23 hours',
    '47 hours',
    '2 days',
  ]);
});

test('playing the work through shows what a wrong start costs', () => {
  const list = [
    task('big', 100, { weight: 25, difficulty: 6 }),
    task('small', 9, { weight: 5, difficulty: 2 }),
    task('open', null, { weight: 10, difficulty: 5 }),
  ];
  const { ranked } = rank(list, { progress: null, target: 85, now });
  assert.deepEqual(
    ranked.map(({ id }) => id),
    ['small', 'big', 'open']
  );
  const good = workThrough(ranked, now);
  assert.equal(good.lost, 0);
  assert.deepEqual(
    good.steps.map(({ from, until, due }) => [from, until, due]),
    [
      [0, 4, 9],
      [4, 16, 100],
      [16, 26, null],
    ]
  );
  const bad = workThrough([ranked[1], ranked[0], ranked[2]], now);
  assert.equal(bad.lost, 5);
  assert.deepEqual(
    bad.steps.filter(({ late }) => late).map((step) => step.task.id),
    ['small']
  );
  assert.deepEqual(workThrough([], now), { steps: [], lost: 0 });
});
