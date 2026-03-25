import { z } from 'zod';

// Newton MCP schemas
export const AssignmentSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(['pending', 'submitted', 'graded']),
  dueDate: z.string().datetime(), // ISO 8601
  weightage: z.number().min(0).max(100).optional(),
  difficultyEstimate: z.number().min(1).max(10).optional().default(5),
});

export const LectureSchema = z.object({
  id: z.string(),
  topic: z.string(),
  transcript: z.string().optional(),
  summary: z.string().optional(),
  associatedAssignmentIds: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
});

export const ScorecardSchema = z.object({
  studentId: z.string(),
  currentGPA: z.number().min(0).max(100),
  xpPoints: z.number(),
  targetExamBufferGPA: z.number().min(85).default(85), // Default to 85% safety net
});

export type Assignment = z.infer<typeof AssignmentSchema>;
export type Lecture = z.infer<typeof LectureSchema>;
export type Scorecard = z.infer<typeof ScorecardSchema>;

// Array validations for bulk responses
export const BacklogResponseSchema = z.array(AssignmentSchema);
