import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "path";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import NodeCache from "node-cache";
import { vault } from "../security/vault";
import logger from "../observability/logger";
import { AppError } from "../core/errors";
import { z } from "zod";
import { BacklogResponseSchema, ScorecardSchema, LectureSchema } from "../types/schemas";

export class NewtonMcpClient {
  private client: Client;
  private transport: StdioClientTransport;
  private cache = new NodeCache({ stdTTL: 3600 });

  constructor() {
    this.client = new Client(
      {
        name: "newton-autopilot",
        version: "1.0.0",
      },
      {
        capabilities: {},
      }
    );

    const token = vault.getMcpToken() || process.env.NEWTON_TOKEN;
    if (!token) {
        // Warning log only, we throw down the line if strict checking is needed
      logger.warn("No MCP token found. Will attempt to run if local server ignores auth.");
    }

    this.transport = new StdioClientTransport({
      command: "node",
      args: [path.join(__dirname, "mock-server.js")],
      env: {
        ...process.env,
        NEWTON_TOKEN: token || '',
      },
    });
  }

  public async connect() {
    try {
      logger.info("Connecting to Newton MCP...");
      await this.client.connect(this.transport);
      logger.info("Successfully connected to Newton MCP.");
    } catch (error: any) {
      logger.error("Failed to connect to Newton MCP", { error: error.message });
      throw new AppError("Failed to connect to MCP server.", 502);
    }
  }

  public async getBacklogAssignments() {
    logger.info("Fetching backlog assignments from MCP...");
    const response = await this.client.request(
      {
        method: "tools/call",
        params: {
          name: "get_backlog_assignments",
          arguments: {},
        },
      },
      CallToolResultSchema
    );

    const firstContent = response.content[0];
    if (firstContent && firstContent.type === "text") {
      const data = JSON.parse(firstContent.text);
      return BacklogResponseSchema.parse(data);
    }
    return [];
  }

  public async getScorecard() {
    logger.info("Fetching student scorecard from MCP...");
    const response = await this.client.request(
      {
        method: "tools/call",
        params: {
          name: "get_student_scorecard",
          arguments: {},
        },
      },
      CallToolResultSchema
    );

    const firstContent = response.content[0];
    if (firstContent && firstContent.type === "text") {
        const data = JSON.parse(firstContent.text);
        return ScorecardSchema.parse(data);
    }
    throw new AppError("Failed to fetch scorecard.", 500);
  }

  public async getLectures() {
    const cacheKey = "lectures_all";
    const cached = this.cache.get(cacheKey);
    if (cached) {
      logger.info("Returned lectures from cache.");
      return cached as any[];
    }

    logger.info("Fetching lectures from MCP...");
    const response = await this.client.request(
      {
        method: "tools/call",
        params: {
          name: "get_lectures",
          arguments: {},
        },
      },
      CallToolResultSchema
    );

    const firstContent = response.content[0];
    if (firstContent && firstContent.type === "text") {
        const data = JSON.parse(firstContent.text);
        this.cache.set(cacheKey, data);
        return z.array(LectureSchema).parse(data);
    }
    return [];
  }

  public async disconnect() {
    try {
      if (this.transport) {
        await this.transport.close();
      }
      logger.info("Successfully disconnected from Newton MCP.");
    } catch (error: any) {
      logger.error("Error disconnecting from MCP", { error: error.message });
    }
  }
}
