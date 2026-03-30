import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import NodeCache from "node-cache";
import logger from "../observability/logger";
import { AppError } from "../core/errors";

export class NewtonMcpClient {
  private client: Client;
  private transport: StdioClientTransport;
  private cache = new NodeCache({ stdTTL: 3600 });

  constructor() {
    this.client = new Client(
      { name: "newton-arch-angel", version: "1.0.0" },
      { capabilities: {} }
    );

    // Uses the official Newton MCP package.
    // Auth is handled separately by: npx @newtonschool/newton-mcp@latest login
    this.transport = new StdioClientTransport({
      command: "npx",
      args: ["-y", "@newtonschool/newton-mcp@latest"],
      env: Object.fromEntries(
        Object.entries(process.env).filter(([ , v]) => v !== undefined)
      ) as Record<string, string>,
    });
  }

  public async connect() {
    try {
      logger.info("Connecting to Newton MCP...");
      await this.client.connect(this.transport);
      logger.info("Successfully connected to Newton MCP.");
    } catch (error: any) {
      logger.error("Failed to connect to Newton MCP", { error: error.message });
      throw new AppError(
        "Failed to connect to Newton MCP. Have you run `newton auth` to log in?",
        502
      );
    }
  }

  /**
   * Returns all pending assignments with due dates.
   * Tries Newton's real tool names with fallback.
   */
  public async getBacklogAssignments(): Promise<any[]> {
    logger.info("Fetching assignments from Newton MCP...");
    for (const name of ["get_assignments", "list_assignments"]) {
      try {
        const response = await this.client.request(
          {
            method: "tools/call",
            params: { name, arguments: { status: "pending" } },
          },
          CallToolResultSchema
        );
        const data = this._parseContent(response, { assignments: [] });
        const rawAssignments: any[] = Array.isArray(data) ? data : (data.assignments || []);
        
        return rawAssignments.map((a: any) => ({
          ...a,
          id: a.hash || a.id,
          title: a.title || "Unknown Assignment",
          dueDate: a.end_timestamp ? new Date(a.end_timestamp).toISOString() : new Date().toISOString(),
          status: "pending", 
          weightage: a.total_questions ? a.total_questions * 2 : 10,
          difficultyEstimate: Math.max(1, Math.min(10, Math.floor((a.total_questions || 5) / 2)))
        }));
      } catch {
        continue;
      }
    }
    logger.warn("Could not fetch assignments from any known tool name.");
    return [];
  }

  /**
   * Returns the student's progress/scorecard.
   * Maps Newton's real MCP tool: get_course_overview
   */
  public async getScorecard(): Promise<any> {
    logger.info("Fetching student progress from Newton MCP...");
    const response = await this.client.request(
      {
        method: "tools/call",
        params: { name: "get_course_overview", arguments: {} },
      },
      CallToolResultSchema
    );
    const data = this._parseContent(response, null);
    if (!data) throw new AppError("Failed to fetch progress scorecard.", 500);
    
    // We compute a simulated GPA from performance if available
    let currentGPA = 80;
    const p = data.performance;
    if (p && p.total_assignment_questions > 0 && p.total_lectures > 0) {
      const assignmentScore = (p.completed_assignment_questions / p.total_assignment_questions) * 100;
      const lectureScore = (p.lectures_attended / p.total_lectures) * 100;
      currentGPA = Math.round((assignmentScore * 0.7) + (lectureScore * 0.3));
    }
    
    return {
      currentGPA,
      targetExamBufferGPA: 85,
      rawOverview: data
    };
  }

  /**
   * Returns recent/upcoming lectures.
   * Tries get_schedule and list_lectures with fallback.
   */
  public async getLectures(): Promise<any[]> {
    const cacheKey = "lectures_all";
    const cached = this.cache.get(cacheKey);
    if (cached) {
      logger.info("Returned lectures from cache.");
      return cached as any[];
    }

    logger.info("Fetching schedule from Newton MCP...");
    for (const name of ["get_upcoming_schedule", "get_recent_lectures"]) {
      try {
        const response = await this.client.request(
          { method: "tools/call", params: { name, arguments: {} } },
          CallToolResultSchema
        );
        const data = this._parseContent(response, []);
        let lectures = Array.isArray(data) ? data : (data.upcoming_lectures || data.recent_lectures || []);
        if (lectures && lectures.length > 0) {
          this.cache.set(cacheKey, lectures);
          return lectures;
        }
      } catch {
        continue;
      }
    }
    logger.warn("Could not fetch lectures from any known tool name.");
    return [];
  }

  /**
   * Discovers all tools exposed by Newton MCP — useful for debugging.
   */
  public async listTools(): Promise<string[]> {
    try {
      const response = await this.client.request(
        { method: "tools/list", params: {} },
        {} as any
      );
      const tools = (response as any).tools ?? [];
      return tools.map((t: any) => t.name);
    } catch (err: any) {
      logger.warn("Could not list tools", { error: err.message });
      return [];
    }
  }

  public async disconnect() {
    try {
      if (this.transport) await this.transport.close();
      logger.info("Disconnected from Newton MCP.");
    } catch (error: any) {
      logger.error("Error disconnecting from MCP", { error: error.message });
    }
  }

  private _parseContent(response: any, fallback: any): any {
    const first = response?.content?.[0];
    if (first?.type === "text") {
      try {
        return JSON.parse(first.text);
      } catch {
        return first.text;
      }
    }
    return fallback;
  }
}
