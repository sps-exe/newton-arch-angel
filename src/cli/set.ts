import { styleText } from 'node:util';
import { Command } from 'commander';
import { UserError } from '../core/errors.js';
import { saveDetails, type Details } from '../settings.js';
import { findAssignment, withNewton } from './run.js';
import { numberBetween } from './status.js';

export const setCommand = new Command('set')
  .description('save what Newton School does not send: weight, difficulty, finished')
  .argument('<id>', 'the id shown by newton status')
  .option('--weight <percent>', 'how much it counts, 0 to 100', numberBetween(0, 100))
  .option('--difficulty <number>', 'how hard it is, 1 to 10', numberBetween(1, 10))
  .option('--done', 'you finished it, stop ranking it')
  .option('--no-done', 'rank it again')
  .action(async (id: string, details: Details) => {
    if (Object.keys(details).length === 0) {
      throw new UserError(`Say what to save. Example: newton set ${id} --weight 20`);
    }
    await withNewton(false, async (newton) => {
      const { title } = await findAssignment(newton, false, id);
      saveDetails(id, details);
      console.log(styleText('green', `Saved for "${title}".`));
      console.log('See your new order: newton status');
    });
  });
