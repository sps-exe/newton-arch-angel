import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { sampleAssignments, samplePerformance } from '../core/sample.js';

// Uses the same tool names and field names as Newton School's own server.
const answers: Record<string, () => unknown> = {
  get_assignments: () => ({
    assignments: sampleAssignments(Date.now()).map((assignment) => ({
      hash: assignment.id,
      title: assignment.title,
      subject_name: assignment.subject,
      end_timestamp: Date.parse(assignment.due!),
      total_questions: assignment.questions,
    })),
  }),
  get_course_overview: () => ({ performance: samplePerformance }),
  get_recent_lectures: () => ({
    recent_lectures: [
      {
        hash: 'lecture-1',
        subject_hash: 'data-structures',
        subject_name: 'Data Structures',
        title: 'Following pointers in a linked list',
      },
    ],
  }),
  get_lecture_details: () => ({
    notes: 'Draw every node as a box. Move one arrow at a time and check the list after each move.',
  }),
};

const server = new Server(
  { name: 'newton-sample-data', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(CallToolRequestSchema, async ({ params }) => ({
  content: [{ type: 'text', text: JSON.stringify(answers[params.name]()) }],
}));

await server.connect(new StdioServerTransport());
