import { Command } from "commander";
import chalk from "chalk";
import { NewtonMcpClient } from "../mcp/client";
import logger from "../observability/logger";

export const todayCommand = new Command("today")
  .description("Show assignments due within the next 24 hours")
  .action(async () => {
    console.log(chalk.bold.blue("========================================"));
    console.log(chalk.bold.white(" 👼 Newton Arch-Angel // Today's Focus"));
    console.log(chalk.bold.blue("========================================"));

    try {
      const mcp = new NewtonMcpClient();
      await mcp.connect();

      const backlog = await mcp.getBacklogAssignments();
      
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      
      const dueToday = backlog.filter(task => {
          const dueDate = new Date(task.dueDate);
          return dueDate >= now && dueDate <= tomorrow;
      });

      if (dueToday.length === 0) {
        console.log(chalk.green("\n🎉 No assignments due in the next 24 hours! Take a breather."));
      } else {
        // Placeholder for AI advice generation, assuming it would go here
        // and needs its own try/catch for Anthropic API errors.
        try {
            // This is where a call to an Anthropic API for scheduling advice would typically go.
            // For example: const advice = await anthropicClient.getAdvice(dueToday);
            // If that call fails with a 401, the catch block below would handle it.
        } catch (err: any) {
            if (err.status === 401 || err.statusCode === 401 || (err.message && err.message.includes("401"))) {
                console.log(chalk.yellow("\n(Skipping AI scheduling advice - Anthropic API key is invalid or not configured)"));
            } else {
                logger.error("Failed to generate schedule advice", { error: err.message });
                console.log(chalk.red("\nFailed to generate AI advice. Check logs for details."));
            }
        }
        
        // Sort by urgency
        dueToday.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

        dueToday.forEach((task, index) => {
            const hoursLeft = Math.round((new Date(task.dueDate).getTime() - now.getTime()) / (1000 * 60 * 60));
            console.log(chalk.white(`\n${index + 1}. [${task.id}] ${chalk.bold(task.title)}`));
            
            let timeColor = chalk.yellow;
            if (hoursLeft < 6) timeColor = chalk.red.bold;
            else if (hoursLeft > 12) timeColor = chalk.green;
            
            console.log(chalk.gray(`   Due in: `) + timeColor(`${hoursLeft} hours`) + chalk.gray(` | Weightage: ${task.weightage || '?'}%`));
        });
      }

      console.log("\n");
      await mcp.disconnect();
      process.exit(0);

    } catch (error: any) {
      logger.error("Error executing today command", { error: error.message });
      console.log(chalk.red("\nFailed to retrieve today's tasks. Are you authenticated? Run `newton auth`."));
      process.exit(1);
    }
  });
