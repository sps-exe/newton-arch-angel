#!/usr/bin/env node
import { Command } from 'commander';
import { authCommand } from './cli/auth.js';
import { hintCommand } from './cli/hint.js';
import { printError } from './cli/run.js';
import { setCommand } from './cli/set.js';
import { statusCommand } from './cli/status.js';
import { todayCommand } from './cli/today.js';

const program = new Command('newton')
  .description('Ranks your Newton School assignments so you know what to start first.')
  .version('1.0.0')
  .addCommand(statusCommand)
  .addCommand(todayCommand)
  .addCommand(hintCommand)
  .addCommand(setCommand)
  .addCommand(authCommand)
  .addHelpText('after', '\nTry it without an account: newton status --demo');

if (process.argv.length < 3) program.help();

try {
  await program.parseAsync();
} catch (error) {
  printError(error);
  process.exitCode = 1;
}
