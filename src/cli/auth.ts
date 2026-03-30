import { Command } from 'commander';
import chalk from 'chalk';
import * as readline from 'readline';
import { execSync } from 'child_process';
import { vault } from '../security/vault';
import logger from '../observability/logger';

export const authCommand = new Command('auth')
  .description('Log in to Newton School and store your Anthropic API key')
  .action(async () => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const question = (query: string): Promise<string> =>
      new Promise((resolve) => rl.question(query, resolve));

    console.log(chalk.bold.blue('\n--- Newton Arch-Angel: Authentication Setup ---\n'));

    try {
      // ── Step 1: Newton School login via browser OAuth ──────────────────────
      console.log(chalk.bold('Step 1 of 2 — Newton School Login'));
      console.log(chalk.gray('This will open a browser window. Enter the code shown to log in.'));
      console.log(chalk.gray('(Powered by @newtonschool/newton-mcp)\n'));

      try {
        execSync('npx -y @newtonschool/newton-mcp@latest login', {
          stdio: 'inherit', // shows browser prompt directly in terminal
        });
        console.log(chalk.green('\n✔ Newton School login successful.\n'));
      } catch (err: any) {
        console.log(chalk.yellow('⚠  Newton login may not have completed. You can retry with:'));
        console.log(chalk.gray('   npx -y @newtonschool/newton-mcp@latest login\n'));
      }

      // ── Step 2: Anthropic API key ──────────────────────────────────────────
      console.log(chalk.bold('Step 2 of 2 — Anthropic API Key'));
      console.log(chalk.gray('Get your key at: https://console.anthropic.com/\n'));

      const anthropicKey = await question('Enter your Anthropic API Key (sk-ant-...): ');
      if (anthropicKey.trim()) {
        vault.setAnthropicApiKey(anthropicKey.trim());
        console.log(chalk.green('✔ Anthropic key securely stored.\n'));
      } else {
        console.log(chalk.yellow('⚠  Skipped. AI strategy advice will be unavailable.\n'));
      }

      console.log(chalk.bold.green('✅  Setup complete! Run `newton status` to see your study plan.'));

    } catch (err: any) {
      logger.error('Authentication process failed', { error: err.message });
      console.error(chalk.red('Authentication failed. Please try again.'));
    } finally {
      rl.close();
    }
  });
