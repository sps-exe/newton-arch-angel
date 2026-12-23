import { styleText } from 'node:util';
import { Command } from 'commander';
import { dueWithin24Hours, formatDate, timeLeft } from '../core/ranking.js';
import { DEMO_FLAG, loadAssignments, withNewton } from './run.js';

export const todayCommand = new Command('today')
  .description('list assignments due in the next 24 hours')
  .option(...DEMO_FLAG)
  .action(async ({ demo }) => {
    await withNewton(demo, async (newton) => {
      const now = Date.now();
      const tasks = dueWithin24Hours(await loadAssignments(newton, demo), now);

      if (tasks.length === 0) {
        console.log(styleText('green', 'Nothing is due in the next 24 hours.'));
        console.log(`See what comes next: newton status${demo ? ' --demo' : ''}`);
        return;
      }
      console.log(styleText('bold', 'Due in the next 24 hours:'));
      tasks.forEach((task, index) => {
        const hours = (Date.parse(task.due!) - now) / 3_600_000;
        const color = hours < 6 ? 'red' : hours <= 12 ? 'yellow' : 'green';
        console.log(`\n${index + 1}. ${styleText('bold', task.title)}`);
        console.log(
          `   ${styleText(color, `${timeLeft(task.due!, now)} left`)} (${formatDate(task.due!)})`
        );
        console.log(styleText('dim', `   Id: ${task.id}`));
      });
    });
  });
