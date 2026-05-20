import { env } from "../config/env.js";
import { StdioMcpClient } from "./mcp/StdioMcpClient.js";
import { StreamableHttpMcpClient } from "./mcp/StreamableHttpMcpClient.js";
import { AtlassianMcpProvider } from "./providers/AtlassianMcpProvider.js";
import { DirectJiraApiProvider } from "./providers/DirectJiraApiProvider.js";
import type { JiraProvider } from "./providers/JiraProvider.js";

export function createJiraProvider(): JiraProvider {
  if (env.JIRA_PROVIDER === "mcp-atlassian") {
    if (env.ATLASSIAN_MCP_TRANSPORT === "streamable-http") {
      return new AtlassianMcpProvider(
        new StreamableHttpMcpClient(env.ATLASSIAN_MCP_URL),
        "streamable-http",
      );
    }

    return new AtlassianMcpProvider(
      new StdioMcpClient(env.ATLASSIAN_MCP_COMMAND, env.ATLASSIAN_MCP_ARGS, {
        JIRA_URL: env.JIRA_HOST,
        JIRA_HOST: env.JIRA_HOST,
        JIRA_EMAIL: env.JIRA_EMAIL,
        JIRA_USERNAME: env.JIRA_EMAIL,
        JIRA_API_TOKEN: env.JIRA_TOKEN,
        JIRA_TOKEN: env.JIRA_TOKEN,
        JIRA_PERSONAL_TOKEN: env.JIRA_PERSONAL_TOKEN || env.JIRA_TOKEN,
      }),
      "stdio",
    );
  }

  return new DirectJiraApiProvider();
}

export const jiraProvider = createJiraProvider();
