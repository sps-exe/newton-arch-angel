import { styleText } from 'node:util';
import { Command, InvalidArgumentError } from 'commander';
import { askClaude, NO_KEY } from '../ai.js';
import {
  DEFAULT_TARGET,
  formatDate,
  rank,
  reachedTarget,
  timeLeft,
  type RankedAssignment,
} from '../core/ranking.js';
import { getApiKey } from '../settings.js';
import { DEMO_FLAG, loadAssignments, plural, printError, withNewton } from './run.js';

export function numberBetween(min: number, max: number) {
  return (value: string): number => {
    const number = Number(value);
    if (value.trim() === '' || !(number >= min && number <= max)) {
      throw new InvalidArgumentError(`Use a number from ${min} to ${max}.`);
    }
    return number;
  };
}

export const statusCommand = new Command('status')
  .description('show your progress and the 3 assignments to start with')
  .option(...DEMO_FLAG)
  .option('--target <percent>', 'your progress target', numberBetween(0, 100), DEFAULT_TARGET)
  .option('--all', 'list every ranked assignment, not only 3')
  .action(async ({ demo, target, all }) => {
    await withNewton(demo, async (newton) => {
      const progress = await newton.progress();
      const assignments = await loadAssignments(newton, demo);
      const now = Date.now();
      const { ranked, small, overdue } = rank(assignments, { progress, target, now });

      console.log(
        progress === null
          ? 'Progress: Newton School has no numbers for you yet'
          : `Progress: ${styleText('bold', `${progress}%`)} (your target is ${target}%)`
      );
      if (reachedTarget(progress, target)) {
        console.log(styleText('green', 'You have reached your target.'));
      }

      if (ranked.length === 0) {
        console.log(styleText('green', '\nNothing to rank right now.'));
      } else {
        console.log(styleText('bold', '\nStart with these:'));
        ranked.slice(0, all ? undefined : 3).forEach((task, index) => {
          console.log(`\n${index + 1}. ${styleText('bold', task.title)}`);
          console.log(describe(task, now));
        });
      }

      const notes = [
        !all && ranked.length > 3 && `${ranked.length - 3} more ranked. See them all with --all.`,
        small.length > 0 &&
          `${plural(small.length, 'small assignment')} worth less than 5% left out, because you reached your target.`,
        overdue.length > 0 &&
          `${plural(overdue.length, 'assignment')} past the due date and not ranked.`,
      ].filter((note) => note !== false);
      if (notes.length > 0) console.log(styleText('dim', `\n${notes.join('\n')}`));

      if (ranked.length > 0) await printAdvice(progress, target, ranked.slice(0, 3));
      if (!demo && ranked.length > 0) {
        console.log(
          styleText(
            'dim',
            '\nNewton School does not send weights, so 10% is used until you set one. Difficulty is a guess from the number of questions.\nSet a weight: newton set <id> --weight 20\nFinished one: newton set <id> --done'
          )
        );
      }
    });
  });

function describe(task: RankedAssignment, now: number): string {
  return [
    task.subject,
    task.due ? `Due ${formatDate(task.due)}, in ${timeLeft(task.due, now)}` : 'No due date',
    `Weight ${task.weight}%, difficulty ${task.difficulty}/10, score ${task.score.toFixed(2)}`,
    `Id: ${task.id}`,
  ]
    .filter(Boolean)
    .map((line) => styleText('dim', `   ${line}`))
    .join('\n');
}

async function printAdvice(progress: number | null, target: number, tasks: RankedAssignment[]) {
  if (!getApiKey()) {
    console.log(styleText('dim', `\n${NO_KEY}`));
    return;
  }
  console.log(styleText('dim', '\nAsking Claude for advice...'));
  try {
    const advice = await askClaude(
      'In 2 or 3 sentences, say how to approach these assignments. They are already in the right order.',
      {
        progress_percent: progress,
        target_percent: target,
        assignments: tasks.map(({ title, subject, due, weight, difficulty, daysLeft }) => ({
          title,
          subject,
          due,
          days_left: Number(daysLeft.toFixed(1)),
          weight_percent: weight,
          difficulty_out_of_10: difficulty,
        })),
      }
    );
    console.log(`\n${advice}`);
  } catch (error) {
    printError(error);
  }
}
