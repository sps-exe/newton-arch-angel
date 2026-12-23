import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { styleText } from 'node:util';
import { Command } from 'commander';
import { NEWTON_PACKAGE, newtonRunsHere, UNSUPPORTED_COMPUTER } from '../mcp/client.js';
import { forgetApiKey, saveApiKey } from '../settings.js';

export const authCommand = new Command('auth')
  .description('log in to Newton School and save your Anthropic API key')
  .option('--forget-key', 'delete the saved Anthropic API key')
  .action(async ({ forgetKey }) => {
    if (forgetKey) {
      forgetApiKey();
      console.log(styleText('green', 'Your saved Anthropic API key is deleted.'));
      return;
    }

    console.log(styleText('bold', 'Step 1 of 2: Newton School'));
    if (newtonRunsHere()) {
      console.log('A browser window will open. Enter the code shown here.\n');
      const { status } = spawnSync('npx', ['-y', NEWTON_PACKAGE, 'login'], { stdio: 'inherit' });
      if (status !== 0) {
        console.log(styleText('yellow', 'The login did not finish. Run newton auth to try again.'));
        process.exitCode = 1;
      }
    } else {
      console.log(styleText('yellow', UNSUPPORTED_COMPUTER));
    }

    console.log(styleText('bold', '\nStep 2 of 2: Anthropic API key (optional)'));
    console.log('It adds AI advice and hints. Get one at https://platform.claude.com');
    const key = await askHidden('Paste your key, or press Enter to skip: ');
    if (key) {
      saveApiKey(key);
      console.log(styleText('green', 'Key saved on this computer.'));
    } else {
      console.log('Skipped. Everything except AI advice works without it.');
    }
    console.log(`\nNext: newton status${newtonRunsHere() ? '' : ' --demo'}`);
  });

function askHidden(question: string): Promise<string> {
  process.stdout.write(question);
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const input = createInterface({
    input: process.stdin,
    output: silent,
    terminal: process.stdin.isTTY,
  });
  return new Promise((resolve) => {
    input.once('SIGINT', () => process.exit(130));
    input.once('line', (line) => {
      resolve(line.trim());
      input.close();
    });
    input.once('close', () => {
      console.log();
      resolve('');
    });
  });
}
