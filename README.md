# 👼 Newton Arch-Angel

> **Strategic study autopilot powered by the Model Context Protocol (MCP) + Claude AI**

Newton Arch-Angel is a CLI tool for students that connects to your Newton OS platform via MCP, analyses your academic backlog, calculates a "safety net" GPA buffer, and uses Claude to generate a personalised daily study strategy.

---

## ✨ Features

| Feature | Description |
|---|---|
| 📊 **GPA Buffer Engine** | Computes current vs. target GPA and flags tasks as critical when below the safety threshold |
| 🏆 **XP Maximiser** | Prioritises tasks by an ROI score (weightage / difficulty) to maximise grade gains per hour |
| 🤖 **AI Strategy Advice** | Claude generates a natural-language study plan based on your backlog and scorecard |
| 🔌 **MCP Integration** | Fetches live data (assignments, lectures, scorecard) via `@modelcontextprotocol/sdk` |
| 🔐 **Secure Vault** | Stores Newton and Anthropic credentials using OS-level encrypted key storage (`conf`) |
| ⚡ **Circuit Breaker** | Auto-disables failing services after 5 errors to prevent cascading failures |
| 📅 **Today View** | Lists only tasks due within the next 24 hours, colour-coded by how many hours remain |
| 💡 **Contextual Hints** | Provides targeted study hints for a specific assignment with AI guidance |

---

## 🚀 Installation

### From Source (Development)

```bash
git clone https://github.com/sps-exe/newton-arch-angel.git
cd newton-arch-angel
npm install
npm run build
npm link          # makes `newton` available globally
```

### Requirements

- **Node.js** ≥ 18
- An **Anthropic API key** (for AI advice): https://console.anthropic.com/
- A **Newton OS token** (for live data)

---

## 🛠️ Usage

### 1. Authenticate

```bash
newton auth
```

Prompts you for your Newton token and Anthropic API key, then stores them securely via the vault.

### 2. Check Your Status

```bash
newton status
```

Shows your current GPA vs. target buffer, lists your top 3 highest-ROI pending tasks, and generates an AI-powered strategy.

```
========================================
 👼 Newton Arch-Angel // Status Report
========================================

📈 Current GPA: 72%
🎯 Target Exam Buffer: 85%
⚠ You are below your safety net buffer. All pending tasks are critical!

🏆 Top ROI Tasks (XP Maximiser Engine):

1. [1] Build a Next.js App
   Due: 3/27/2026 | Weightage: 20% | Est. Difficulty: 8/10

💡 Arch-Angel Strategy:
Focus on "Build a Next.js App" first — highest grade impact per hour...
```

### 3. Today's Focus

```bash
newton today
```

Lists only assignments due within the next 24 hours, colour-coded by urgency.

### 4. Get a Smart Hint

```bash
newton hint --task 1
```

Fetches lectures related to that assignment and asks Claude to generate targeted study hints.

---

## 🏗️ Architecture

```
src/
├── index.ts                     — CLI entrypoint (Commander.js)
├── cli/
│   ├── auth.ts                  — newton auth
│   ├── status.ts                — newton status
│   ├── today.ts                 — newton today
│   └── hint.ts                  — newton hint
├── core/
│   ├── TaskPrioritizationEngine.ts  — XP Maximiser + Safety Net logic
│   ├── circuitBreaker.ts            — Fault-tolerance circuit breaker
│   └── errors.ts                    — Typed AppError class
├── mcp/
│   ├── client.ts                — NewtonMcpClient (StdioClientTransport)
│   └── mock-server.ts           — Local MCP server for development
├── llm/
│   ├── StrategyAdviceEngine.ts  — Claude strategy generation
│   └── ContextualHintEngine.ts  — Claude hint generation
├── security/
│   └── vault.ts                 — Credential vault (conf)
├── observability/
│   └── logger.ts                — Winston structured logger
└── types/
    └── schemas.ts               — Zod validation schemas
```

### Data Flow

```
CLI Command
    └──▶ NewtonMcpClient
             └──▶ MCP Mock Server (StdioTransport)
                      └──▶ Returns JSON: backlog / scorecard / lectures
    └──▶ TaskPrioritizationEngine.prioritize()
    └──▶ StrategyAdviceEngine / ContextualHintEngine (Anthropic Claude)
    └──▶ Console output (chalk)
```

---

## 🧪 Tests

```bash
npm test
```

**47 tests across 3 suites — all passing:**

| Suite | Tests |
|---|---|
| `schemas.test.ts` | 20 — Zod validation for all data types |
| `TaskPrioritizationEngine.test.ts` | 16 — Safety net, XP sort, edge cases |
| `CircuitBreaker.test.ts` | 11 — State transitions, fast-fail, recovery |

---

## ⚙️ Configuration

All secrets are stored securely via the vault (`newton auth`). You can also set them as environment variables:

```env
NEWTON_TOKEN=your_newton_portal_token
ANTHROPIC_API_KEY=sk-ant-...
```

---

## 📁 Project Conventions

- **Language**: TypeScript (strict mode)
- **Package Manager**: npm
- **Testing**: Jest + ts-jest
- **Linting**: ESLint + Prettier
- **Logging**: Winston (structured JSON)

---

## 📄 License

ISC — see [LICENSE](LICENSE)

---

*Built with 🧠 by the Newton Arch-Angel project — your AI-powered study co-pilot.*
