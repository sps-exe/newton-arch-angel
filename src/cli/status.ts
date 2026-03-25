import { Command } from "commander";
import chalk from "chalk";
import { NewtonMcpClient } from "../mcp/client";
import { TaskPrioritizationEngine } from "../core/TaskPrioritizationEngine";
import { StrategyAdviceEngine } from "../llm/StrategyAdviceEngine";
import logger from "../observability/logger";

export const statusCommand = new Command("status")
  .description("Show current strategic GPA buffer and Top 3 ROI tasks")
  .action(async () => {
    console.log(chalk.bold.blue("========================================"));
    console.log(chalk.bold.white(" 👼 Newton Arch-Angel // Status Report"));
    console.log(chalk.bold.blue("========================================"));

    try {
      const mcp = new NewtonMcpClient();
      await mcp.connect();

      const scorecard = await mcp.getScorecard();
      console.log(chalk.yellow(`\n📈 Current GPA: `) + chalk.bold(`${scorecard.currentGPA}%`));
      console.log(chalk.cyan(`🎯 Target Exam Buffer: `) + chalk.bold(`${scorecard.targetExamBufferGPA}%`));

      const isSafe = scorecard.currentGPA > scorecard.targetExamBufferGPA;
      if (isSafe) {
        console.log(chalk.green("✔ You are currently in the safe zone. Low-priority tasks will be aggressively filtered."));
      } else {
        console.log(chalk.red("⚠ You are below your safety net buffer. All pending tasks are critical!"));
      }

      const backlog = await mcp.getBacklogAssignments();
      const prioritized = TaskPrioritizationEngine.prioritize(backlog, scorecard);

      console.log(chalk.bold.magenta(`\n🏆 Top ROI Tasks (XP Maximizer Engine):`));
      
      if (prioritized.length === 0) {
        console.log(chalk.gray("No pending assignments! Rest easy, Arch-Angel."));
      }

      prioritized.slice(0, 3).forEach((task, index) => {
        console.log(chalk.white(`\n${index + 1}. [${task.id}] ${task.title}`));
        console.log(chalk.gray(`   Due: ${new Date(task.dueDate).toLocaleDateString()} | Weightage: ${task.weightage || '?'}% | Est. Difficulty: ${task.difficultyEstimate}/10`));
      });

      console.log("");
      
      try {
        const engine = new StrategyAdviceEngine();
        console.log(chalk.gray("Thinking of a strategy..."));
        const advice = await engine.getStrategyAdvice(scorecard, prioritized.slice(0, 3));
        console.log(chalk.bold.cyan("\n💡 Arch-Angel Strategy:\n"));
        console.log(chalk.cyan(advice));
      } catch (err: any) {
        if (err.status === 401 || err.statusCode === 401 || (err.message && err.message.includes("401"))) {
            console.log(chalk.yellow("\n(Skipping LLM strategy advice - Anthropic API key is invalid or not configured)"));
        } else {
            logger.error("Failed to generate strategy advice", { error: err.message });
            console.log(chalk.red("\nFailed to generate AI advice. Check logs for details."));
        }
      }
      
      console.log("\n");
      await mcp.disconnect();
      process.exit(0);

    } catch (error: any) {
      logger.error("Error executing status command", { error: error.message });
      if (error.name === 'ZodError') {
        console.log(chalk.red("\nFailed to parse Newton MCP data. Their API format might have changed."));
      } else {
        console.log(chalk.red("\nFailed to retrieve status. Are you authenticated? Run `newton auth`."));
      }
      process.exit(1);
    }
  });

