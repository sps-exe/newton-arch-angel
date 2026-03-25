import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  {
    name: "mock-newton-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_backlog_assignments",
        description: "Returns the student's backlog of pending assignments.",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "get_student_scorecard",
        description: "Returns the student's current GPA and targets.",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "get_lectures",
        description: "Returns a list of all course lectures.",
        inputSchema: { type: "object", properties: {} },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  switch (request.params.name) {
    case "get_backlog_assignments":
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify([
              {
                id: "1",
                title: "Build a Next.js App",
                status: "pending",
                dueDate: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
                difficultyEstimate: 8,
                weightage: 20,
              },
              {
                id: "2",
                title: "CSS Grid Exercises",
                status: "pending",
                dueDate: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
                difficultyEstimate: 3,
                weightage: 5,
              },
            ]),
          },
        ],
      };
    case "get_student_scorecard":
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              studentId: "student-123",
              currentGPA: 72,
              targetExamBufferGPA: 85,
              xpPoints: 450,
            }),
          },
        ],
      };
    case "get_lectures":
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify([
              {
                id: "lec-1",
                topic: "Introduction to React and Next.js",
                associatedAssignmentIds: ["1"],
                tags: ["react", "nextjs", "frontend"],
              },
              {
                id: "lec-2",
                topic: "Advanced CSS Layouts",
                associatedAssignmentIds: ["2"],
                tags: ["css", "design"],
              },
            ]),
          },
        ],
      };
    default:
      throw new Error("Tool not found");
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
