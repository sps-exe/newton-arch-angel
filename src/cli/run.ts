import { styleText } from 'node:util';
import { UserError } from '../core/errors.js';
import type { Assignment } from '../core/ranking.js';
import { sampleAssignments } from '../core/sample.js';
import { NewtonClient } from '../mcp/client.js';
import { getDetails } from '../settings.js';

export const DEMO_FLAG = [
  '--demo',
  'use invented sample data, no Newton School account needed',
] as const;

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function printError(error: unknown): void {
  const message = error instanceof UserError ? error.message : `Something went wrong: ${error}`;
  console.error(styleText('red', message, { stream: process.stderr }));
}

export async function withNewton(
  demo: boolean | undefined,
  action: (newton: NewtonClient) => Promise<void>
): Promise<void> {
  if (demo) console.log(styleText('dim', 'Sample data. None of this is real coursework.\n'));
  else console.log(styleText('dim', 'Getting your work from Newton School...\n'));

  const newton = new NewtonClient();
  try {
    await newton.connect(Boolean(demo));
    await action(newton);
  } finally {
    await newton.close();
  }
}

// Newton School does not send weights or say what is finished, so add what the student saved.
export async function loadAssignments(
  newton: NewtonClient,
  demo: boolean | undefined
): Promise<Assignment[]> {
  const details = demo
    ? Object.fromEntries(sampleAssignments(0).map(({ id, weight }) => [id, { weight }]))
    : getDetails();
  return (await newton.assignments()).map((assignment) => ({
    ...assignment,
    ...details[assignment.id],
  }));
}

export async function findAssignment(
  newton: NewtonClient,
  demo: boolean | undefined,
  id: string
): Promise<Assignment> {
  const found = (await loadAssignments(newton, demo)).find((assignment) => assignment.id === id);
  if (!found) {
    throw new UserError(
      `There is no assignment with the id "${id}".\nRun newton status${demo ? ' --demo' : ''} to see the ids.`
    );
  }
  return found;
}
