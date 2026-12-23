export type Assignment = {
  id: string;
  title: string;
  subject: string;
  due: string | null;
  questions: number | null;
  url: string | null;
  weight?: number;
  difficulty?: number;
  done?: boolean;
};

export type RankedAssignment = Assignment & {
  weight: number;
  difficulty: number;
  daysLeft: number;
  score: number;
};

export type Ranking = {
  ranked: RankedAssignment[];
  small: Assignment[];
  overdue: Assignment[];
};

export const DEFAULT_WEIGHT = 10;
export const DEFAULT_TARGET = 85;
const SMALL_WEIGHT = 5;
const DAYS_WHEN_NO_DATE = 30;
const MIN_DAYS = 0.1;
export const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function estimateDifficulty(questions: number | null): number {
  return questions === null ? 5 : clamp(Math.ceil(questions / 2), 1, 10);
}

export function reachedTarget(progress: number | null, target: number): boolean {
  return progress !== null && progress >= target;
}

export function rank(
  assignments: Assignment[],
  { progress, target, now }: { progress: number | null; target: number; now: number }
): Ranking {
  const result: Ranking = { ranked: [], small: [], overdue: [] };

  for (const assignment of assignments) {
    if (assignment.done) continue;
    const due = assignment.due === null ? null : Date.parse(assignment.due);
    if (due !== null && due <= now) {
      result.overdue.push(assignment);
      continue;
    }
    const weight = assignment.weight ?? DEFAULT_WEIGHT;
    if (reachedTarget(progress, target) && weight < SMALL_WEIGHT) {
      result.small.push(assignment);
      continue;
    }
    const difficulty = assignment.difficulty ?? estimateDifficulty(assignment.questions);
    const daysLeft = due === null ? DAYS_WHEN_NO_DATE : Math.max(MIN_DAYS, (due - now) / DAY);
    result.ranked.push({
      ...assignment,
      weight,
      difficulty,
      daysLeft,
      score: weight / difficulty / daysLeft,
    });
  }

  result.ranked.sort((a, b) => b.score - a.score || byDue(a, b));
  return result;
}

export type Step = {
  task: RankedAssignment;
  from: number;
  until: number;
  due: number | null;
  late: boolean;
};

// shortcut: a rough guess of 2 hours per point of difficulty, let people set it if they ask.
export const HOURS_PER_POINT = 2;

/** Does the work in this order without a break, and says what is late. All times are hours from now. */
export function workThrough(
  order: RankedAssignment[],
  now: number
): { steps: Step[]; lost: number } {
  let clock = 0;
  const steps = order.map((task) => {
    const from = clock;
    clock += task.difficulty * HOURS_PER_POINT;
    const due = task.due === null ? null : (Date.parse(task.due) - now) / HOUR;
    return { task, from, until: clock, due, late: due !== null && clock > due };
  });
  const lost = steps.reduce((sum, { task, late }) => sum + (late ? task.weight : 0), 0);
  return { steps, lost: Number(lost.toFixed(2)) };
}

export function dueWithin24Hours(assignments: Assignment[], now: number): Assignment[] {
  return assignments
    .filter(({ due, done }) => {
      const left = due === null ? NaN : Date.parse(due) - now;
      return !done && left > 0 && left <= DAY;
    })
    .sort(byDue);
}

function byDue(a: Assignment, b: Assignment): number {
  return (a.due ? Date.parse(a.due) : Infinity) - (b.due ? Date.parse(b.due) : Infinity) || 0;
}

// 70% share of assignment questions finished, 30% share of lectures attended.
export function progressScore(performance: Record<string, unknown>): number | null {
  const share = (part: unknown, total: unknown) =>
    typeof part === 'number' && typeof total === 'number' && total > 0
      ? clamp((part / total) * 100, 0, 100)
      : null;
  const questions = share(
    performance.completed_assignment_questions,
    performance.total_assignment_questions
  );
  const lectures = share(performance.lectures_attended, performance.total_lectures);
  if (questions === null || lectures === null) return null;
  return Math.round(questions * 0.7 + lectures * 0.3);
}

export function timeLeft(due: string, now: number): string {
  const left = Date.parse(due) - now;
  const [amount, unit] =
    left < HOUR
      ? [Math.max(1, Math.floor(left / 60_000)), 'minute']
      : left < 2 * DAY
        ? [Math.floor(left / HOUR), 'hour']
        : [Math.floor(left / DAY), 'day'];
  return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
