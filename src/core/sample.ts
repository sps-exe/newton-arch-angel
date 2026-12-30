import { HOUR, type Assignment } from './ranking.js';

// Invented coursework. Due dates are counted from now so the sample never goes stale.
const items: [string, string, string, number, number, number][] = [
  ['sample-1', 'Library book finder', 'Web Development', 50, 8, 20],
  ['sample-2', 'Sorting practice', 'Data Structures', 9, 4, 5],
  ['sample-3', 'Probability worksheet', 'Mathematics', 74, 6, 15],
  ['sample-4', 'Linked list debugging', 'Data Structures', 122, 11, 25],
  ['sample-5', 'CSS grid warm-up', 'Web Development', 34, 2, 3],
  ['sample-6', 'Essay outline', 'Communication', -20, 1, 10],
];

export function sampleAssignments(now: number): Assignment[] {
  return items.map(([id, title, subject, hours, questions, weight]) => ({
    id,
    title,
    subject,
    // A few spare minutes, so "9 hours" does not already read as "8 hours" on screen.
    due: new Date(now + hours * HOUR + 300_000).toISOString(),
    questions,
    url: null,
    weight,
  }));
}

export const samplePerformance = {
  completed_assignment_questions: 90,
  total_assignment_questions: 120,
  lectures_attended: 40,
  total_lectures: 50,
};
