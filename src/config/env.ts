type JiraProviderMode = "direct" | "mcp-atlassian";
type AtlassianMcpTransport = "stdio" | "streamable-http";

function enumValue<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function splitArgs(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  return value
    .split(" ")
    .map((arg) => arg.trim())
    .filter(Boolean);
}

export const env = {
  MCP_NAME: process.env.MCP_NAME ?? "jira",
  MCP_VERSION: process.env.MCP_VERSION ?? "1.0.0",
  MCP_PORT: parseInt(process.env.MCP_PORT ?? "3001", 10),
  MCP_SELF_URL: process.env.MCP_SELF_URL ?? `http://localhost:${process.env.MCP_PORT ?? "3001"}`,
  GATEWAY_URL: process.env.GATEWAY_URL,

  JIRA_PROVIDER: enumValue<JiraProviderMode>(
    process.env.JIRA_PROVIDER,
    ["direct", "mcp-atlassian"],
    "direct",
  ),

  JIRA_HOST: process.env.JIRA_HOST ?? process.env.JIRA_URL ?? "",
  JIRA_EMAIL: process.env.JIRA_EMAIL ?? process.env.JIRA_USERNAME ?? "",
  JIRA_TOKEN: process.env.JIRA_API_TOKEN ?? process.env.JIRA_TOKEN ?? "",
  JIRA_PERSONAL_TOKEN: process.env.JIRA_PERSONAL_TOKEN ?? "",

  ATLASSIAN_MCP_TRANSPORT: enumValue<AtlassianMcpTransport>(
    process.env.ATLASSIAN_MCP_TRANSPORT,
    ["stdio", "streamable-http"],
    "stdio",
  ),
  ATLASSIAN_MCP_COMMAND: process.env.ATLASSIAN_MCP_COMMAND ?? "uvx",
  ATLASSIAN_MCP_ARGS: splitArgs(process.env.ATLASSIAN_MCP_ARGS ?? "mcp-atlassian"),
  ATLASSIAN_MCP_URL: process.env.ATLASSIAN_MCP_URL ?? "http://localhost:9000/mcp",
};
