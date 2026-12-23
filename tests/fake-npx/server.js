// Stands in for Newton School's connector. FAKE_NEWTON picks how it behaves.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';

const mode = process.env.FAKE_NEWTON;
if (mode === 'crash') {
  console.error('connector is broken');
  process.exit(1);
}

const inHours = (hours) => Date.now() + hours * 3_600_000;
const normal = {
  get_assignments: {
    assignments: [
      { hash: 'hw-1', title: 'First', end_timestamp: inHours(48), total_questions: 4 },
      { hash: 'hw-2', title: 'Second', end_timestamp: inHours(48), total_questions: 8 },
    ],
  },
  get_course_overview: {},
  get_recent_lectures: { recent_lectures: [] },
};

const reply = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });
const server = new Server({ name: 'fake', version: '1' }, { capabilities: { tools: {} } });
server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  if (process.env.ANTHROPIC_API_KEY) return reply('the key was passed on', true);
  if (mode === 'logged-out') return reply('Authentication required', true);
  if (mode === 'not-json') return reply('<html>');
  if (mode === 'empty' && params.name === 'get_assignments') return reply('{"assignments":[]}');
  return reply(JSON.stringify(normal[params.name]));
});
await server.connect(new StdioServerTransport());
