import { styleText } from 'node:util';
import { Command } from 'commander';
import { askClaude, NO_KEY } from '../ai.js';
import { formatDate } from '../core/ranking.js';
import { getApiKey } from '../settings.js';
import { DEMO_FLAG, findAssignment, withNewton } from './run.js';

const MAX_NOTES = 20_000;

export const hintCommand = new Command('hint')
  .description('show one assignment, its related lectures and an AI hint')
  .argument('<id>', 'the id shown by newton status')
  .option(...DEMO_FLAG)
  .action(async (id: string, { demo }) => {
    await withNewton(demo, async (newton) => {
      const assignment = await findAssignment(newton, demo, id);
      const lectures = (await newton.lectures())
        .filter(({ subject }) => subject !== '' && subject === assignment.subject)
        .slice(0, 3);

      console.log(styleText('bold', assignment.title));
      if (assignment.subject) console.log(`Subject: ${assignment.subject}`);
      if (assignment.due) console.log(`Due: ${formatDate(assignment.due)}`);
      if (assignment.questions) console.log(`Questions: ${assignment.questions}`);
      if (assignment.url) console.log(`Open it: ${assignment.url}`);
      if (lectures.length > 0) {
        console.log('\nRecent lectures in this subject:');
        lectures.forEach(({ title }) => console.log(`- ${title}`));
      }

      if (!getApiKey()) {
        console.log(styleText('dim', `\n${NO_KEY}`));
        return;
      }
      console.log(styleText('dim', '\nAsking Claude for a hint...'));
      const notes = await Promise.all(lectures.map((lecture) => newton.lectureNotes(lecture)));
      const hint = await askClaude(
        'Give a short hint, at most 3 short paragraphs, that helps the student get started on this assignment. Explain the idea simply and do not give the answer. If the lecture notes do not cover it, use general knowledge.',
        {
          assignment: { title: assignment.title, subject: assignment.subject },
          lecture_notes: notes.join('\n').slice(0, MAX_NOTES),
        }
      );
      console.log(`\n${hint}`);
    });
  });
