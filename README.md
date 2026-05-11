# jira-mcp

Standalone MCP server for Jira. Implements the [MCP Platform Spec](../MCP-SPEC.md).
Works independently or registered with mcp-gateway.

---

## Quickstart

```bash
cp .env.example .env
# Fill in JIRA_HOST, JIRA_EMAIL, JIRA_API_TOKEN

docker compose up --build
curl http://localhost:3001/health
```

Run locally:

```bash
npm install && npm run dev
```

---

## Tools

| Tool                | Description                                                        |
| ------------------- | ------------------------------------------------------------------ |
| `get_issue`         | Fetch a Jira issue by key (summary, status, assignee, description) |
| `create_issue`      | Create a new issue with type, priority, description                |
| `update_issue`      | Update fields or transition status                                 |
| `search_issues`     | JQL search with configurable result limit                          |
| `add_comment`       | Add a comment to an issue                                          |
| `get_sprint_issues` | Get all issues in the active sprint for a board                    |

---

## Environment Variables

| Variable         | Description                                    |
| ---------------- | ---------------------------------------------- |
| `MCP_NAME`       | Server name (default: `jira`)                  |
| `MCP_PORT`       | Port (default: `3001`)                         |
| `MCP_SELF_URL`   | URL the gateway uses to reach this server      |
| `GATEWAY_URL`    | Gateway URL — omit to skip auto-registration   |
| `JIRA_HOST`      | Jira base URL e.g. `https://org.atlassian.net` |
| `JIRA_EMAIL`     | Atlassian account email                        |
| `JIRA_API_TOKEN` | Jira API token                                 |

---

## Testing Standalone

```bash
# Health
curl http://localhost:3001/health

# MCP initialize
curl -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}'

# List tools
curl -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'

```

### Connect directly in VS Code (bypass gateway)

```json
{
	"mcp": {
		"servers": {
			"jira": { "type": "http", "url": "http://localhost:3001/mcp" }
		}
	}
}
```
