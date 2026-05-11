export const env = {
  MCP_NAME: process.env.MCP_NAME ?? "jira",
  MCP_VERSION: process.env.MCP_VERSION ?? "1.0.0",
  MCP_PORT: parseInt(process.env.MCP_PORT ?? "3001", 10),
  MCP_SELF_URL: process.env.MCP_SELF_URL ?? `http://localhost:${process.env.MCP_PORT ?? "3001"}`,
  GATEWAY_URL: process.env.GATEWAY_URL,
  JIRA_HOST: process.env.JIRA_HOST ?? "",
  JIRA_EMAIL: process.env.JIRA_EMAIL ?? "",
  JIRA_TOKEN: process.env.JIRA_API_TOKEN ?? "",
};
