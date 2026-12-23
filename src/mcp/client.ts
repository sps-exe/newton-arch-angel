import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { UserError } from '../core/errors.js';
import { progressScore, type Assignment } from '../core/ranking.js';
import { readAssignments, readLectures, readPerformance, type Lecture } from './newton-data.js';

export const NEWTON_PACKAGE = '@newtonschool/newton-mcp@latest';

export const newtonRunsHere = () => process.platform === 'darwin' && process.arch === 'arm64';

export const UNSUPPORTED_COMPUTER =
  "Newton School's connector only runs on Macs with Apple Silicon, so it cannot start on this computer.\nYou can still try the planner with sample data: newton status --demo";

export class NewtonClient {
  private client = new Client({ name: 'newton-arch-angel', version: '1.0.0' });

  async connect(demo: boolean): Promise<void> {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        (entry): entry is [string, string] =>
          entry[1] !== undefined && entry[0] !== 'ANTHROPIC_API_KEY'
      )
    );
    const transport = new StdioClientTransport({
      ...(demo
        ? {
            command: process.execPath,
            args: [fileURLToPath(new URL('./mock-server.js', import.meta.url))],
          }
        : { command: 'npx', args: ['-y', NEWTON_PACKAGE] }),
      env,
      stderr: 'pipe',
    });
    let log = '';
    transport.stderr?.on('data', (chunk) => (log += chunk));

    try {
      await this.client.connect(transport, { timeout: 120_000 });
    } catch {
      await this.close();
      if (!demo && !newtonRunsHere()) throw new UserError(UNSUPPORTED_COMPUTER);
      const reason = log.trim().split('\n')[0];
      throw new UserError(
        `Could not start the Newton School connector. Check your internet connection and try again.${reason ? `\nIt said: ${reason}` : ''}`
      );
    }
  }

  async assignments(): Promise<Assignment[]> {
    const assignments = readAssignments(
      await this.call('get_assignments', { include_contests: false, limit: 50 })
    );
    if (!assignments)
      throw new UserError('Newton School sent assignments in a form we cannot read.');
    return assignments;
  }

  async progress(): Promise<number | null> {
    return progressScore(readPerformance(await this.call('get_course_overview')));
  }

  async lectures(): Promise<Lecture[]> {
    return readLectures(await this.call('get_recent_lectures', { limit: 20 }));
  }

  async lectureNotes(lecture: Lecture): Promise<string> {
    return JSON.stringify(
      await this.call('get_lecture_details', {
        lecture_hash: lecture.hash,
        subject_hash: lecture.subjectHash,
      })
    );
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  private async call(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    let result;
    try {
      result = await this.client.callTool({ name, arguments: args });
    } catch (error) {
      throw newtonError((error as Error).message);
    }
    const [first] = result.content as { type: string; text?: string }[];
    const text = first?.text ?? '';
    if (result.isError) throw newtonError(text);
    try {
      return JSON.parse(text);
    } catch {
      throw newtonError(text);
    }
  }
}

function newtonError(message: string): UserError {
  if (/auth|log ?in|token/i.test(message)) {
    return new UserError('You are not logged in to Newton School. Run: newton auth');
  }
  return new UserError(
    `Newton School did not answer properly. Try again in a minute.${message ? `\nIt said: ${message.slice(0, 200)}` : ''}`
  );
}
