const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");

async function main() {
  const client = new Client({ name: "test", version: "1" }, { capabilities: {} });
  const transport = new StdioClientTransport({
    command: "npx",
    args: ["-y", "@newtonschool/newton-mcp@latest"],
    env: process.env
  });
  
  await client.connect(transport);
  const response = await client.request({ method: "tools/list", params: {} }, require("zod").any());
  const tools = response.tools || [];
  console.log("TOOL NAMES:\n" + tools.map(t => t.name).join("\n"));
  await transport.close();
}
main().catch(console.error);
