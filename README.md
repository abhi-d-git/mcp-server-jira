# mcp-server-jira

Standalone MCP server for Jira. It exposes your stable Jira tools to `mcp-platform-gateway` using `@abhinav-dev/mcp-platform-kit`.

Internally it can run in two modes:

```text
mcp-platform-gateway
  → mcp-server-jira
    → Direct Jira REST API
```

or:

```text
mcp-platform-gateway
  → mcp-server-jira
    → mcp-atlassian
      → Jira Cloud / Jira Server / Jira Data Center
```

This keeps your public MCP contract stable while allowing reuse of `sooperset/mcp-atlassian` internally.

---

## Quickstart — Direct Jira REST

```bash
cp .env.example .env
```

Set:

```env
JIRA_PROVIDER=direct
JIRA_HOST=https://your-org.atlassian.net
JIRA_EMAIL=you@example.com
JIRA_API_TOKEN=your-jira-api-token
```

Run locally:

```bash
npm install
npm run dev
```

Or with Docker:

```bash
docker compose up --build
```

---

## Quickstart — mcp-atlassian over stdio

This is the best local developer setup when Docker is not available.

Install `uv` / `uvx`, then set:

```env
JIRA_PROVIDER=mcp-atlassian
ATLASSIAN_MCP_TRANSPORT=stdio
ATLASSIAN_MCP_COMMAND=uvx
ATLASSIAN_MCP_ARGS=mcp-atlassian

JIRA_HOST=https://your-org.atlassian.net
JIRA_EMAIL=you@example.com
JIRA_API_TOKEN=your-jira-api-token
```

For self-hosted Jira/Data Center PAT setups:

```env
JIRA_PROVIDER=mcp-atlassian
ATLASSIAN_MCP_TRANSPORT=stdio
JIRA_HOST=https://jira.company.com
JIRA_PERSONAL_TOKEN=your-personal-access-token
```

`mcp-server-jira` will spawn `uvx mcp-atlassian` internally and call it using MCP stdio transport.

---

## Quickstart — mcp-atlassian over streamable HTTP

This is better for shared deployment, Docker, Kubernetes, or sidecar/service setup.

Run `mcp-atlassian` separately as a service, then set:

```env
JIRA_PROVIDER=mcp-atlassian
ATLASSIAN_MCP_TRANSPORT=streamable-http
ATLASSIAN_MCP_URL=http://localhost:9000/mcp
```

Then run this Jira MCP server normally:

```bash
npm run dev
```

---

## Tools

These tool names remain stable regardless of the internal provider.

| Tool | Description |
| --- | --- |
| `get_issue` | Fetch a Jira issue by key |
| `get_issue_comments` | Get comments for a Jira issue |
| `create_issue` | Create a new issue |
| `update_issue` | Update issue fields |
| `get_issue_transitions` | Get available transitions |
| `transition_issue` | Transition an issue by transition name |
| `search_issues` | Search issues using JQL |
| `get_boards` | Get Jira Agile boards |
| `get_sprints` | Get sprints for a board |
| `get_active_sprint` | Get active sprint for a board |
| `get_sprint_issues` | Get issues in a sprint |
| `get_my_issues` | Get issues assigned to current Jira user |
| `sprint_dashboard` | Build a sprint dashboard summary |

---

## Environment Variables

| Variable | Description |
| --- | --- |
| `MCP_NAME` | Server name, default `jira` |
| `MCP_PORT` | Port, default `3001` |
| `MCP_SELF_URL` | URL the gateway uses to reach this server |
| `GATEWAY_URL` | Gateway URL; omit to skip auto-registration |
| `JIRA_PROVIDER` | `direct` or `mcp-atlassian` |
| `JIRA_HOST` | Jira base URL |
| `JIRA_EMAIL` | Atlassian account email / username |
| `JIRA_API_TOKEN` | Jira Cloud API token or fallback token |
| `JIRA_PERSONAL_TOKEN` | Self-hosted Jira/Data Center PAT |
| `ATLASSIAN_MCP_TRANSPORT` | `stdio` or `streamable-http` |
| `ATLASSIAN_MCP_COMMAND` | stdio command, default `uvx` |
| `ATLASSIAN_MCP_ARGS` | stdio args, default `mcp-atlassian` |
| `ATLASSIAN_MCP_URL` | Streamable HTTP MCP endpoint |
| `ATLASSIAN_MCP_TIMEOUT_MS` | stdio request timeout |

---

## Testing Standalone

```bash
curl http://localhost:3001/health
```

MCP initialize:

```bash
curl -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}'
```

List tools:

```bash
curl -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
```

---

## Connect directly in VS Code

```json
{
  "mcp": {
    "servers": {
      "jira": {
        "type": "http",
        "url": "http://localhost:3001/mcp"
      }
    }
  }
}
```

---

## Design Notes

Do not expose `mcp-atlassian` directly to `mcp-platform-gateway` for this project. Keep this server as the stable public Jira abstraction and use `mcp-atlassian` only as an internal provider.

Recommended modes:

```text
local dev      → mcp-atlassian via stdio
shared deploy  → mcp-atlassian via streamable-http
default/fallback → direct Jira REST
```
