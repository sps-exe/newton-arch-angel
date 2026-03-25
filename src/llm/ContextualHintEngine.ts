import Anthropic from "@anthropic-ai/sdk";
import { vault } from "../security/vault";
import { AppError } from "../core/errors";
import { Lecture, Assignment } from "../types/schemas";

export class ContextualHintEngine {
  private anthropic: Anthropic;

  constructor() {
    const key = vault.getAnthropicApiKey() || process.env.ANTHROPIC_API_KEY;
    if (!key) {
      throw new AppError("Anthropic API key not found. Please run 'newton auth'.", 401);
    }
    this.anthropic = new Anthropic({ apiKey: key });
  }

  public async getHint(assignment: Assignment, relatedLectures: Lecture[]) {
    const transcripts = relatedLectures
      .map(l => `Title: ${l.topic}\nContent: ${l.transcript || l.summary || "No content"}`)
      .join("\n\n");

    const prompt = `
<assignment_data>
  <title>${assignment.title}</title>
  <difficulty>${assignment.difficultyEstimate}</difficulty>
  <weightage>${assignment.weightage || 'N/A'}</weightage>
</assignment_data>

<lecture_materials>
${transcripts}
</lecture_materials>

Based on the materials provided in <lecture_materials>, provide an "Explain Like I'm 5" hint for the assignment in <assignment_data>.
Give them just enough conceptual push to get unblocked without giving away the direct answer.
Keep it under 3 short paragraphs. Be encouraging but incredibly efficient with your words.
`;

    const response = await this.anthropic.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 300,
      system: "You are the Newton Arch-Angel Tutor. Your task is to extract concepts securely from the XML tags provided and dispense an ELI5 hint.",
      messages: [{ role: "user", content: prompt }]
    });

    const contentBlock = response.content[0];
    if ('text' in contentBlock) {
        return contentBlock.text;
    }
    return "Error generating hint.";
  }
}
