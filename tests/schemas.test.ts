import {
  AssignmentSchema,
  LectureSchema,
  ScorecardSchema,
  BacklogResponseSchema,
} from "../src/types/schemas";

// ─── AssignmentSchema ────────────────────────────────────────────────────────
describe("AssignmentSchema", () => {
  const validAssignment = {
    id: "a1",
    title: "Build a Next.js App",
    status: "pending",
    dueDate: "2026-12-01T00:00:00.000Z",
    weightage: 20,
    difficultyEstimate: 7,
  };

  it("parses a fully valid assignment", () => {
    const result = AssignmentSchema.safeParse(validAssignment);
    expect(result.success).toBe(true);
  });

  it("accepts all valid statuses: pending / submitted / graded", () => {
    for (const status of ["pending", "submitted", "graded"] as const) {
      const result = AssignmentSchema.safeParse({ ...validAssignment, status });
      expect(result.success).toBe(true);
    }
  });

  it("rejects an invalid status string", () => {
    const result = AssignmentSchema.safeParse({ ...validAssignment, status: "unknown" });
    expect(result.success).toBe(false);
  });

  it("rejects weightage > 100", () => {
    const result = AssignmentSchema.safeParse({ ...validAssignment, weightage: 101 });
    expect(result.success).toBe(false);
  });

  it("rejects weightage < 0", () => {
    const result = AssignmentSchema.safeParse({ ...validAssignment, weightage: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects difficultyEstimate > 10", () => {
    const result = AssignmentSchema.safeParse({ ...validAssignment, difficultyEstimate: 11 });
    expect(result.success).toBe(false);
  });

  it("rejects difficultyEstimate < 1", () => {
    const result = AssignmentSchema.safeParse({ ...validAssignment, difficultyEstimate: 0 });
    expect(result.success).toBe(false);
  });

  it("defaults difficultyEstimate to 5 when omitted", () => {
    const { difficultyEstimate, ...withoutDiff } = validAssignment;
    const result = AssignmentSchema.safeParse(withoutDiff);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.difficultyEstimate).toBe(5);
    }
  });

  it("allows optional weightage to be omitted", () => {
    const { weightage, ...withoutWeight } = validAssignment;
    const result = AssignmentSchema.safeParse(withoutWeight);
    expect(result.success).toBe(true);
  });

  it("rejects a non-ISO dueDate string", () => {
    const result = AssignmentSchema.safeParse({ ...validAssignment, dueDate: "tomorrow" });
    expect(result.success).toBe(false);
  });

  it("rejects missing required fields (id, title, status, dueDate)", () => {
    expect(AssignmentSchema.safeParse({}).success).toBe(false);
    expect(AssignmentSchema.safeParse({ id: "x" }).success).toBe(false);
  });
});

// ─── LectureSchema ────────────────────────────────────────────────────────────
describe("LectureSchema", () => {
  it("parses a minimal valid lecture", () => {
    const result = LectureSchema.safeParse({ id: "l1", topic: "React Hooks" });
    expect(result.success).toBe(true);
  });

  it("parses a full lecture with all optional fields", () => {
    const result = LectureSchema.safeParse({
      id: "l1",
      topic: "React Hooks",
      transcript: "Full text here...",
      summary: "A short summary.",
      associatedAssignmentIds: ["a1", "a2"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects lecture with missing id or topic", () => {
    expect(LectureSchema.safeParse({ topic: "X" }).success).toBe(false);
    expect(LectureSchema.safeParse({ id: "l1" }).success).toBe(false);
  });

  it("rejects associatedAssignmentIds that is not an array", () => {
    const result = LectureSchema.safeParse({
      id: "l1",
      topic: "X",
      associatedAssignmentIds: "a1",
    });
    expect(result.success).toBe(false);
  });
});

// ─── ScorecardSchema ──────────────────────────────────────────────────────────
describe("ScorecardSchema", () => {
  const validScorecard = {
    studentId: "s-001",
    currentGPA: 88,
    targetExamBufferGPA: 85,
    xpPoints: 500,
  };

  it("parses a valid scorecard", () => {
    const result = ScorecardSchema.safeParse(validScorecard);
    expect(result.success).toBe(true);
  });

  it("defaults targetExamBufferGPA to 85 when omitted", () => {
    const { targetExamBufferGPA, ...without } = validScorecard;
    const result = ScorecardSchema.safeParse(without);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.targetExamBufferGPA).toBe(85);
    }
  });

  it("rejects GPA > 100", () => {
    expect(ScorecardSchema.safeParse({ ...validScorecard, currentGPA: 101 }).success).toBe(false);
  });

  it("rejects GPA < 0", () => {
    expect(ScorecardSchema.safeParse({ ...validScorecard, currentGPA: -5 }).success).toBe(false);
  });

  it("rejects targetExamBufferGPA below 85", () => {
    // The schema enforces minimum of 85 for the safety net
    expect(ScorecardSchema.safeParse({ ...validScorecard, targetExamBufferGPA: 84 }).success).toBe(false);
  });

  it("rejects scorecard with missing fields", () => {
    expect(ScorecardSchema.safeParse({}).success).toBe(false);
  });
});

// ─── BacklogResponseSchema ────────────────────────────────────────────────────
describe("BacklogResponseSchema", () => {
  it("parses an array of valid assignments", () => {
    const data = [
      {
        id: "a1", title: "Task 1", status: "pending",
        dueDate: "2026-12-01T00:00:00.000Z", weightage: 15, difficultyEstimate: 5,
      },
      {
        id: "a2", title: "Task 2", status: "submitted",
        dueDate: "2026-12-05T00:00:00.000Z",
      },
    ];
    const result = BacklogResponseSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  it("parses an empty array", () => {
    expect(BacklogResponseSchema.safeParse([]).success).toBe(true);
  });

  it("rejects if any element in the array is invalid", () => {
    const data = [
      { id: "a1", title: "Task 1", status: "INVALID", dueDate: "2026-12-01T00:00:00.000Z" },
    ];
    expect(BacklogResponseSchema.safeParse(data).success).toBe(false);
  });

  it("rejects non-array input", () => {
    expect(BacklogResponseSchema.safeParse("not an array").success).toBe(false);
    expect(BacklogResponseSchema.safeParse(null).success).toBe(false);
  });
});
