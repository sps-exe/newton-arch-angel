import { Command } from 'commander';
import chalk from 'chalk';
import * as readline from 'readline';
import { vault } from '../security/vault';
import logger from '../observability/logger';

export const authCommand = new Command('auth')
  .description('Authenticate with the Newton MCP server and Anthropic AI')
  .action(async () => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const question = (query: string): Promise<string> => {
      return new Promise((resolve) => rl.question(query, resolve));
    };

    console.log(chalk.bold.blue('--- Newton Auto-Pilot: Security Vault Setup ---'));
    
    try {
      const mcpToken = await question('Enter your Newton OS/Portal Token (leave blank to skip): ');
      if (mcpToken.trim()) {
        vault.setMcpToken(mcpToken.trim());
        console.log(chalk.green('✔ Newton token securely stored.'));
      }

      const anthropicKey = await question('Enter your Anthropic API Key (leave blank to skip): ');
      if (anthropicKey.trim()) {
        vault.setAnthropicApiKey(anthropicKey.trim());
        console.log(chalk.green('✔ Anthropic key securely stored.'));
      }

    } catch (err: any) {
      logger.error('Authentication process failed', { error: err.message });
      console.error(chalk.red('Failed to save credentials.'));
    } finally {
      rl.close();
      console.log(chalk.gray('Use `newton status` to test your connection.'));
    }
  });
