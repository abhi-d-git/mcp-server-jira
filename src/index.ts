import "dotenv/config";
import {
  McpBaseConfig,
  McpServerBase,
  type PlatformToolServer,
} from "@abhinav-dev/mcp-platform-kit";
import { env } from "./config/env.js";
import { registerJiraTools } from "./tools/registerJiraTools.js";

class JiraMcpServer extends McpServerBase {
  protected setupTools(server: PlatformToolServer): void {
    registerJiraTools(server);
  }
}

console.log("╔══════════════════════════════════════════╗");
console.log("║          Jira MCP  v1.0.0                ║");
console.log("╚══════════════════════════════════════════╝\n");

const config: McpBaseConfig = {
  name: env.MCP_NAME,
  version: env.MCP_VERSION,
  port: env.MCP_PORT,
  description:
    "Jira MCP server — issues, sprints, comments, transitions, dashboards",
  selfUrl: env.MCP_SELF_URL,
  gatewayUrl: env.GATEWAY_URL,
};

await new JiraMcpServer(config).start();
