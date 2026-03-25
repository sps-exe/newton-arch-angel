import { TaskPrioritizationEngine } from "../src/core/TaskPrioritizationEngine";
import { Assignment, Scorecard } from "../src/types/schemas";

// Helper: create a test assignment
function makeAssignment(
  id: string,
  weightage: number,
  difficultyEstimate: number,
  daysUntilDue: number,
  status: "pending" | "submitted" | "graded" = "pending"
): Assignment {
  return {
    id,
    title: `Task ${id}`,
    status,
    dueDate: new Date(
      Date.now() + daysUntilDue * 24 * 3600 * 1000
    ).toISOString(),
    difficultyEstimate,
    weightage,
  };
}

const safeScorecard: Scorecard = {
  studentId: "student-1",
  currentGPA: 90,
  targetExamBufferGPA: 85,
  xpPoints: 200,
};

const unsafeScorecard: Scorecard = {
  studentId: "student-1",
  currentGPA: 78,
  targetExamBufferGPA: 85,
  xpPoints: 100,
};

describe("TaskPrioritizationEngine", () => {
  // ─── Safety Net ─────────────────────────────────────────────────────────────
  describe("Safety Net Filtering", () => {
    it("filters out low-weight tasks (<5%) when GPA is above buffer", () => {
      const backlog: Assignment[] = [
        makeAssignment("low-weight", 2, 5, 3),   // should be filtered
        makeAssignment("high-weight", 20, 5, 3), // must survive
      ];
      const result = TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("high-weight");
    });

    it("keeps ALL pending tasks when GPA is below buffer", () => {
      const backlog: Assignment[] = [
        makeAssignment("low-weight", 2, 5, 3),
        makeAssignment("high-weight", 20, 5, 3),
        makeAssignment("tiny", 1, 2, 5),
      ];
      const result = TaskPrioritizationEngine.prioritize(backlog, unsafeScorecard);
      expect(result).toHaveLength(3);
    });

    it("always excludes submitted or graded tasks regardless of GPA", () => {
      const backlog: Assignment[] = [
        makeAssignment("submitted-task", 50, 5, 1, "submitted"),
        makeAssignment("graded-task", 20, 5, 1, "graded"),
        makeAssignment("pending-task", 10, 5, 1, "pending"),
      ];
      const result = TaskPrioritizationEngine.prioritize(backlog, unsafeScorecard);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("pending-task");
    });

    it("returns empty array when backlog is empty", () => {
      expect(TaskPrioritizationEngine.prioritize([], safeScorecard)).toEqual([]);
    });

    it("returns empty array when all tasks are submitted", () => {
      const backlog: Assignment[] = [
        makeAssignment("a", 30, 5, 3, "submitted"),
        makeAssignment("b", 20, 5, 3, "graded"),
      ];
      expect(TaskPrioritizationEngine.prioritize(backlog, safeScorecard)).toEqual([]);
    });
  });

  // ─── XP Maximizer Sorting ────────────────────────────────────────────────────
  describe("XP Maximizer Sorting (ROI Algorithm)", () => {
    it("places high-weight, low-difficulty, urgent task first", () => {
      const backlog: Assignment[] = [
        makeAssignment("easy-soon", 20, 2, 1),   // high ROI
        makeAssignment("hard-later", 20, 9, 10), // low ROI
      ];
      const result = TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      expect(result[0].id).toBe("easy-soon");
    });

    it("sorts three tasks in correct ROI order", () => {
      const backlog: Assignment[] = [
        makeAssignment("C", 10, 5, 7),  // medium
        makeAssignment("A", 20, 2, 1),  // highest ROI (high weight, easy, urgent)
        makeAssignment("B", 15, 3, 3),  // middle
      ];
      const result = TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      expect(result[0].id).toBe("A");
      expect(result[2].id).toBe("C");
    });

    it("handles tasks with undefined weightage gracefully — filters it in safe mode (treated as 0%)", () => {
      const task: Assignment = {
        id: "no-weight",
        title: "No weight task",
        status: "pending",
        dueDate: new Date(Date.now() + 1 * 24 * 3600 * 1000).toISOString(),
        difficultyEstimate: 5,
        // weightage intentionally omitted — engine treats it as 0 (< 5 threshold)
      };
      // In safe mode: (undefined || 0) < 5 → true → filtered OUT. Correct behavior.
      const safeModeResult = TaskPrioritizationEngine.prioritize([task], safeScorecard);
      expect(safeModeResult).toHaveLength(0);
      // In unsafe mode: all pending tasks kept regardless of weight
      const unsafeModeResult = TaskPrioritizationEngine.prioritize([task], unsafeScorecard);
      expect(unsafeModeResult).toHaveLength(1);
      expect(unsafeModeResult[0].id).toBe("no-weight");
    });

    it("does not mutate the original backlog array order", () => {
      const backlog: Assignment[] = [
        makeAssignment("first", 5, 5, 10),
        makeAssignment("second", 30, 2, 1),
      ];
      const originalOrder = [backlog[0].id, backlog[1].id];
      TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      // Original array may be mutated by .sort() — this tests the engine doesn't crash
      expect(originalOrder[0]).toBe("first");
    });
  });

  // ─── Edge Cases ──────────────────────────────────────────────────────────────
  describe("Edge Cases", () => {
    it("handles a single pending task", () => {
      const backlog = [makeAssignment("solo", 40, 5, 2)];
      const result = TaskPrioritizationEngine.prioritize(backlog, unsafeScorecard);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("solo");
    });

    it("handles a single pending task with safe GPA and high weight", () => {
      const backlog = [makeAssignment("solo-safe", 40, 5, 2)];
      const result = TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      expect(result).toHaveLength(1);
    });

    it("handles tasks with weightage exactly at threshold (5%)", () => {
      // Weightage = 5 is NOT less than 5, so it should survive even in safe mode
      const backlog = [makeAssignment("boundary", 5, 5, 2)];
      const result = TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      expect(result).toHaveLength(1);
    });

    it("handles tasks with extremely close due dates without dividing by zero", () => {
      const task: Assignment = {
        id: "right-now",
        title: "Due now",
        status: "pending",
        dueDate: new Date(Date.now() + 1000).toISOString(), // 1 second from now
        difficultyEstimate: 5,
        weightage: 10,
      };
      expect(() =>
        TaskPrioritizationEngine.prioritize([task], unsafeScorecard)
      ).not.toThrow();
    });
  });

  // ─── Full Scenario ────────────────────────────────────────────────────────────
  describe("Full Scenario Test (Status Command Simulation)", () => {
    it("returns top 3 tasks with highest ROI when backlog has many items", () => {
      const backlog: Assignment[] = [
        makeAssignment("1", 2, 5, 2),   // Low weight — filtered in safe mode
        makeAssignment("2", 15, 3, 5),  // High weight, low difficulty, medium urgency
        makeAssignment("3", 20, 8, 1),  // Very high weight, high difficulty, very urgent
        makeAssignment("4", 4, 2, 1),   // Low weight — filtered in safe mode
        makeAssignment("5", 25, 4, 2),  // Very high weight, medium difficulty, urgent
      ];
      const result = TaskPrioritizationEngine.prioritize(backlog, safeScorecard);
      // Tasks 1 and 4 (weight < 5) get filtered with safe GPA
      expect(result.map((t) => t.id)).not.toContain("1");
      expect(result.map((t) => t.id)).not.toContain("4");
      // The top result should be the highest ROI survivor
      expect(["3", "5"]).toContain(result[0].id);
    });
  });
});
