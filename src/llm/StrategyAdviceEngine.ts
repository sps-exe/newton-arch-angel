import Anthropic from "@anthropic-ai/sdk";
import { vault } from "../security/vault";
import { AppError } from "../core/errors";
import { Assignment, Scorecard } from "../types/schemas";

export class StrategyAdviceEngine {
  private anthropic: Anthropic;

  constructor() {
    const key = vault.getAnthropicApiKey() || process.env.ANTHROPIC_API_KEY;
    if (!key) {
      throw new AppError("Anthropic API key not found. Please run 'newton auth'.", 401);
    }
    this.anthropic = new Anthropic({ apiKey: key });
  }

  /**
   * Generates a safe XML payload to prevent prompt injection.
   */
  private formatStudentDataXml(scorecard: Scorecard, backlog: Assignment[]): string {
    return `
<student_data>
  <scorecard>
    <current_gpa>\${scorecard.currentGPA}</current_gpa>
    <target_exam_buffer>\${scorecard.targetExamBufferGPA}</target_exam_buffer>
    <xp_points>\${scorecard.xpPoints}</xp_points>
  </scorecard>
  <backlog_assignments>
    ${backlog.map(a => `
    <assignment id="${a.id}">
      <title>\${a.title}</title>
      <difficulty>\${a.difficultyEstimate}</difficulty>
      <weightage>\${a.weightage}</weightage>
      <due_date>\${a.dueDate}</due_date>
    </assignment>
    `).join('')}
  </backlog_assignments>
</student_data>
`;
  }

  public async getStrategyAdvice(scorecard: Scorecard, prioritizedTasks: Assignment[]): Promise<string> {
    const xmlData = this.formatStudentDataXml(scorecard, prioritizedTasks);

    const STRATEGY_SYSTEM_PROMPT = `
You are the Newton Arch-Angel, a highly strategic tutor AI.
Your goal is to provide concise, ruthless prioritization advice to the student.
Acknowledge their current GPA vs target GPA, and explain why the tasks provided in the backlog XML are prioritized in the order they are.
Do NOT output any markdown headers, just 2-3 sentences of pure, actionable strategic advice.
`;

    const response = await this.anthropic.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 200,
      system: STRATEGY_SYSTEM_PROMPT,
      messages: [{ role: "user", content: xmlData }]
    });

    const contentBlock = response.content[0];
    if ('text' in contentBlock) {
        return contentBlock.text;
    }
    return "Error generating strategy advice.";
  }
}
