# 👼 Newton Arch-Angel

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.0.0-green.svg)](https://nodejs.org/)
[![Anthropic](https://img.shields.io/badge/Powered_by-Anthropic_Claude-purple.svg)](https://anthropic.com/)
[![MCP](https://img.shields.io/badge/Protocol-MCP-orange.svg)](https://modelcontextprotocol.io/)

**Newton Arch-Angel** is a tactical, automated student-assistant AI. Powered by Anthropic's Claude and the [Model Context Protocol (MCP)](https://modelcontextprotocol.io/), it acts as your "Arch-Angel", automatically processing your current GPA, exam buffer safety margins, and pending assignments to algorithmically optimize your workload for maximum ROI.

## 🌟 Capabilities

- **XP Maximizer Engine:** Prioritizes pending backlog assignments via a custom algorithm weighing `(weightage / difficulty_estimate) * urgency`.
- **Strategic Safety Net:** Recognizes if your current GPA is above your target exam buffer margin and actively filters out low-impact tasks to preserve your burnout limits.
- **Contextual Tutors via MCP:** Reads strict course structures, dynamically fetches lecture material for specific assignments, and asks Claude to formulate an "Explain Like I'm 5" (ELI5) non-spoilery hint to defensively unblock you.
- **Robust Local Caching:** Automatically caches heavily requested MCP datasets preventing Newton portal network exhaustion.

---

## 🚀 Quick Start (Local Executable)

Since Arch-Angel operates as an AI-powered CLI attached to your environment, installation is simple.

### Prerequisites
* **Node.js**: v20 or higher.
* **Anthropic API Key**: A valid key with Claude 3.5 Sonnet limits.

### Installation

1. Clone this repository:
   ```bash
   git clone <repository_url>
   cd newton-arch-angel
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Setup environment variables:
   Copy `.env.example` to `.env` and fill it out:
   ```bash
   cp .env.example .env
   ```
4. Build the binary and link it to your system globally:
   ```bash
   npm run build
   npm link
   ```
5. Authenticate via the CLI:
   ```bash
   newton-arch-angel auth
   ```

---

## 🛠 Features & Commands

Once linked, you can summon your Arch-Angel from anywhere in your terminal using the `newton-arch-angel` (or `newton`) command.

### 1. `newton status`
**"What is the ultimate priority right now?"**
Fetches your current strategic GPA buffer from the MCP client. If secure, it prioritizes your Top 3 ROI tasks using the XP Maximizer. If your buffer is breached, it marks all tasks critical and runs an LLM-strategy analysis.

### 2. `newton today`
**"What is due immediately?"**
Filters your assignment backlog and exclusively lists out tasks due within the next 24 hours. Offline-friendly and lightning fast (no LLM required).

### 3. `newton hint <assignmentId>` 
*(Alias: `newton solve <assignmentId>`)*
**"I am blocked on assignment 12. Arch-Angel, assist."**
Extracts the assignment context, pulls the relevant syllabus lecture from the MCP, and streams a custom "ELI5" conceptual hint directly focused on unstucking you without revealing the direct answers.

---

## 🏭 System Architecture

A glimpse into the internal engines of Arch-Angel:

```mermaid
graph TD;
    A[Terminal CLI] -->|Arguments| B{CLI Controller};
    B -->|getScorecard| C[McpClient];
    B -->|getBacklog| C;
    C -->|JSON| D((Newton MCP Mock Server));
    C -->|Raw Assignments| E[TaskPrioritizationEngine];
    E -->|Top 3 ROI Tasks| F[StrategyAdviceEngine];
    F -->|Prompt Context| G((Anthropic API));
    G -->|Strategy String| A;
```

---

*Built for ambitious Newton School students who value leverage and time.*
