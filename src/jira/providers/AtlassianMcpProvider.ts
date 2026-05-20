import type { McpClient } from "../mcp/McpClient.js";
import type { JiraProvider } from "./JiraProvider.js";

type TransportName = "stdio" | "streamable-http";

export class AtlassianMcpProvider implements JiraProvider {
  meta: { provider: "mcp-atlassian"; transport: TransportName };

  constructor(
    private readonly client: McpClient,
    transport: TransportName,
  ) {
    this.meta = { provider: "mcp-atlassian", transport };
  }

  async getIssue(issueKey: string) {
    return this.client.callTool("jira_get_issue", {
      issue_key: issueKey,
      fields: "summary,status,assignee,priority,description,comment",
    });
  }

  async getIssueComments(issueKey: string, maxResults = 20) {
    return this.client.callTool("jira_get_issue_comments", {
      issue_key: issueKey,
      max_results: maxResults,
    });
  }

  async createIssue(args: {
    projectKey: string;
    summary: string;
    description?: string;
    issueType?: string;
    priority?: string;
  }) {
    return this.client.callTool("jira_create_issue", {
      project_key: args.projectKey,
      summary: args.summary,
      issue_type: args.issueType ?? "Task",
      description: args.description,
      priority: args.priority,
    });
  }

  async updateIssue(args: {
    issueKey: string;
    summary?: string;
    description?: string;
    priority?: string;
  }) {
    const fields: Record<string, unknown> = {};
    if (args.summary) fields.summary = args.summary;
    if (args.description) fields.description = args.description;
    if (args.priority) fields.priority = { name: args.priority };
    if (Object.keys(fields).length === 0) throw new Error("At least one field is required");

    return this.client.callTool("jira_update_issue", {
      issue_key: args.issueKey,
      fields,
    });
  }

  async getIssueTransitions(issueKey: string) {
    return this.client.callTool("jira_get_transitions", {
      issue_key: issueKey,
    });
  }

  async transitionIssue(issueKey: string, status: string) {
    const transitionsResult = await this.getIssueTransitions(issueKey);
    const transitions = normalizeTransitions(transitionsResult);
    const transition = transitions.find((t) => t.name.toLowerCase() === status.toLowerCase());
    if (!transition) {
      throw new Error(
        `Transition '${status}' not found. Available: ${transitions.map((t) => t.name).join(", ")}`,
      );
    }

    return this.client.callTool("jira_transition_issue", {
      issue_key: issueKey,
      transition_id: transition.id,
    });
  }

  async addComment(issueKey: string, comment: string) {
    return this.client.callTool("jira_add_comment", {
      issue_key: issueKey,
      comment,
    });
  }

  async searchIssues(jql: string, maxResults = 20) {
    return this.client.callTool("jira_search", {
      jql,
      limit: maxResults,
    });
  }

  async getBoards(projectKeyOrId?: string, maxResults = 50) {
    return this.client.callTool("jira_get_agile_boards", {
      project_key: projectKeyOrId,
      limit: maxResults,
    });
  }

  async getSprints(boardId: number, state?: "future" | "active" | "closed") {
    return this.client.callTool("jira_get_sprints_from_board", {
      board_id: boardId,
      state,
    });
  }

  async getActiveSprint(boardId: number) {
    return this.getSprints(boardId, "active");
  }

  async getSprintIssues(sprintId: number, maxResults = 50) {
    return this.client.callTool("jira_get_sprint_issues", {
      sprint_id: sprintId,
      limit: maxResults,
    });
  }

  async getMyIssues(maxResults = 20) {
    return this.searchIssues("assignee = currentUser() ORDER BY updated DESC", maxResults);
  }

  async sprintDashboard(sprintId: number, maxResults = 100) {
    const result: any = await this.getSprintIssues(sprintId, maxResults);
    const issues: any[] = Array.isArray(result?.issues)
      ? result.issues
      : Array.isArray(result?.values)
        ? result.values
        : Array.isArray(result)
          ? result
          : [];

    const byStatus = Object.fromEntries(
      [...new Set(issues.map((i) => statusName(i)))].map((s) => [s, issues.filter((i) => statusName(i) === s).length]),
    );
    const byAssignee = Object.fromEntries(
      [...new Set(issues.map((i) => assigneeName(i)))].map((a) => [
        a,
        issues.filter((i) => assigneeName(i) === a).length,
      ]),
    );

    return { sprintId, total: result?.total ?? issues.length, byStatus, byAssignee, issues };
  }
}

function normalizeTransitions(input: any): Array<{ id: string; name: string }> {
  const transitions = input?.transitions ?? input?.values ?? input;
  if (!Array.isArray(transitions)) return [];
  return transitions
    .map((t) => ({ id: String(t.id ?? t.transition_id ?? ""), name: String(t.name ?? t.to?.name ?? "") }))
    .filter((t) => t.id && t.name);
}

function statusName(issue: any): string {
  return issue?.status?.name ?? issue?.fields?.status?.name ?? issue?.status ?? "Unknown";
}

function assigneeName(issue: any): string {
  return issue?.assignee?.displayName ?? issue?.fields?.assignee?.displayName ?? issue?.assignee ?? "Unassigned";
}
