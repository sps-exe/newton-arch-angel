import { Assignment, Scorecard } from "../types/schemas";

export class TaskPrioritizationEngine {
  public static prioritize(backlog: Assignment[], scorecard: Scorecard): Assignment[] {
    const isSafe = scorecard.currentGPA > scorecard.targetExamBufferGPA;

    // Safety Net: Filter out non-critical assignments if GPA is safe
    const criticalBacklog = backlog.filter((task) => {
      if (isSafe && (task.weightage || 0) < 5) {
          // If we are safely above the buffer and the assignment is worth less than 5%
          return false;
      }
      return task.status === 'pending';
    });

    // XP Maximizer: Algorithm to sort backlog
    // urgency: days until due
    return criticalBacklog.sort((a, b) => {
      const daysA = Math.max(0.1, (new Date(a.dueDate).getTime() - Date.now()) / (1000 * 3600 * 24));
      const daysB = Math.max(0.1, (new Date(b.dueDate).getTime() - Date.now()) / (1000 * 3600 * 24));

      const urgencyA = 1 / daysA;
      const urgencyB = 1 / daysB;

      const scoreA = ((a.weightage || 1) / a.difficultyEstimate) * urgencyA;
      const scoreB = ((b.weightage || 1) / b.difficultyEstimate) * urgencyB;

      return scoreB - scoreA; // descending order (highest score first)
    });
  }
}
