#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import logger from './observability/logger';
import { authCommand } from './cli/auth';
import { statusCommand } from './cli/status';
import { hintCommand } from './cli/hint';
import { todayCommand } from './cli/today';

const program = new Command();

program
  .name('newton')
  .description('Newton Auto-Pilot: Strategic Arch-Angel via MCP')
  .version('1.0.0');

program.addCommand(authCommand);
program.addCommand(statusCommand);
program.addCommand(hintCommand);
program.addCommand(todayCommand);

// Catch any unhandled rejections
process.on('unhandledRejection', (reason) => {
    logger.error("Unhandled promise rejection", { reason });
    process.exit(1);
});

program.parseAsync(process.argv).catch((err) => {
    logger.error("Error executing CLI command", { error: err.message });
    process.exit(1);
});
