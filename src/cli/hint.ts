import { Command } from "commander";
import chalk from "chalk";
import { NewtonMcpClient } from "../mcp/client";
import { ContextualHintEngine } from "../llm/ContextualHintEngine";
import logger from "../observability/logger";

export const hintCommand = new Command("hint")
  .description("Get a contextual 'Explain Like I'm 5' hint for a specific assignment")
  .argument("<assignmentId>", "The ID of the assignment to get hints for")
  .alias("solve")
  .action(async (assignmentId: string) => {
    console.log(chalk.bold.magenta(`👼 Arch-Angel is analyzing assignment: ${assignmentId}...`));

    try {
      const mcp = new NewtonMcpClient();
      await mcp.connect();

      const backlog = await mcp.getBacklogAssignments();
      const assignment = backlog.find(a => a.id === assignmentId);

      if (!assignment) {
          console.log(chalk.red(`Assignment with ID ${assignmentId} not found in pending backlog.`));
          return;
      }

      const lectures = await mcp.getLectures();
      
      const relatedLectures = lectures.filter(l => 
        l.associatedAssignmentIds && l.associatedAssignmentIds.includes(assignmentId)
      );

      if (relatedLectures.length === 0) {
        console.log(chalk.yellow("No specific lecture material found. Arch-Angel will rely on general knowledge."));
      } else {
        console.log(chalk.green(`Found ${relatedLectures.length} relevant lecture(s). Formulating hint...`));
      }

      const engine = new ContextualHintEngine();
      const hint = await engine.getHint(assignment, relatedLectures);

      console.log(chalk.bold.cyan("\n💡 Contextual Hint:\n"));
      console.log(chalk.white(hint));
      console.log("\n");
      await mcp.disconnect();
      process.exit(0);

    } catch (error: any) {
        logger.error("Error executing hint command", { error: error.message });
        console.log(chalk.red("\nFailed to retrieve hint. Check your configuration and API keys."));
        process.exit(1);
    }
  });

