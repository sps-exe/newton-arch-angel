import type { Assignment } from '../core/ranking.js';

export type Lecture = { title: string; subject: string; hash: string; subjectHash: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Control characters from outside could change how the terminal behaves.
const text = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\p{Cc}/gu, ' ').trim() : '';

function date(value: unknown): string | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const parsed = new Date(value);
  return value === '' || Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function readAssignments(data: unknown): Assignment[] | null {
  const list = isRecord(data) ? data.assignments : data;
  if (!Array.isArray(list)) return null;
  return list
    .filter((item) => isRecord(item) && text(item.hash))
    .map((item) => ({
      id: text(item.hash),
      title: text(item.title) || 'Untitled assignment',
      subject: text(item.subject_name),
      due: date(item.end_timestamp),
      questions:
        Number.isFinite(item.total_questions) && item.total_questions > 0
          ? item.total_questions
          : null,
      url: text(item.url) || null,
    }));
}

export function readPerformance(data: unknown): Record<string, unknown> {
  return isRecord(data) && isRecord(data.performance) ? data.performance : {};
}

export function readLectures(data: unknown): Lecture[] {
  const list = isRecord(data) ? (data.recent_lectures ?? data.lectures) : data;
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => isRecord(item) && text(item.hash) && text(item.subject_hash))
    .map((item) => ({
      title: text(item.title) || 'Untitled lecture',
      subject: text(item.subject_name),
      hash: text(item.hash),
      subjectHash: text(item.subject_hash),
    }));
}
