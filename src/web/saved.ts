import type { Assignment } from '../core/ranking.js';

export type EditedAssignment = Assignment & { weight: number; difficulty: number };
export type State = { assignments: EditedAssignment[]; progress: string; target: string };

const isNumber = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && value >= min && value <= max;

/** Reads what the page saved. Returns null for anything the page could not have written itself. */
export function readState(text: string | null): State | null {
  let state: State;
  try {
    state = JSON.parse(text ?? '');
  } catch {
    return null;
  }
  const usable =
    Array.isArray(state?.assignments) &&
    typeof state.progress === 'string' &&
    typeof state.target === 'string' &&
    state.assignments.every(
      (item) =>
        typeof item?.title === 'string' &&
        (item.due === null || !Number.isNaN(Date.parse(item.due))) &&
        isNumber(item.weight, 0, 100) &&
        isNumber(item.difficulty, 1, 10)
    );
  return usable ? state : null;
}

/** What is wrong with a field, in words, or '' when it is fine. */
export function problem(
  input: Pick<HTMLInputElement, 'type' | 'min' | 'max' | 'validity'>
): string {
  if (input.validity.valid) return '';
  return input.type === 'number' ? `Use ${input.min} to ${input.max}` : 'Finish the date and time';
}
