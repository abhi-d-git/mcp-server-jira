import { env } from "../../config/env.js";
import { jira } from "../jiraClient.js";
import type { JiraProvider } from "./JiraProvider.js";

export class DirectJiraApiProvider implements JiraProvider {
  meta = { provider: "direct" as const };

  async getIssue(issueKey: string) {
    const issue = await jira.request<{
      key: string;
      fields: Record<string, unknown>;
    }>(
      "GET",
      `/issue/${issueKey}?fields=summary,status,assignee,priority,description,comment`,
    );
    return jira.issueSummary(issue);
  }

  async getIssueComments(issueKey: string, maxResults = 20) {
    const result = await jira.request<{
      comments: Array<{
        id: string;
        body: unknown;
        author?: { displayName?: string };
        created: string;
        updated: string;
      }>;
    }>("GET", `/issue/${issueKey}/comment?maxResults=${maxResults}`);
    return { issueKey, comments: result.comments };
  }

  async createIssue(args: {
    projectKey: string;
    summary: string;
    description?: string;
    issueType?: string;
    priority?: string;
  }) {
    const result = await jira.request<{ key: string }>("POST", "/issue", {
      fields: {
        project: { key: args.projectKey },
        summary: args.summary,
        issuetype: { name: args.issueType ?? "Task" },
        ...(args.description && { description: jira.adfText(args.description) }),
        ...(args.priority && { priority: { name: args.priority } }),
      },
    });
    return { key: result.key, url: `${env.JIRA_HOST}/browse/${result.key}` };
  }

  async updateIssue(args: {
    issueKey: string;
    summary?: string;
    description?: string;
    priority?: string;
  }) {
    const fields: Record<string, unknown> = {};
    if (args.summary) fields.summary = args.summary;
    if (args.priority) fields.priority = { name: args.priority };
    if (args.description) fields.description = jira.adfText(args.description);
    if (Object.keys(fields).length === 0) throw new Error("At least one field is required");
    await jira.request("PUT", `/issue/${args.issueKey}`, { fields });
    return { issueKey: args.issueKey, updatedFields: Object.keys(fields) };
  }

  async getIssueTransitions(issueKey: string) {
    const result = await jira.request<{
      transitions: Array<{ id: string; name: string }>;
    }>("GET", `/issue/${issueKey}/transitions`);
    return { issueKey, transitions: result.transitions };
  }

  async transitionIssue(issueKey: string, status: string) {
    const { transitions } = await jira.request<{
      transitions: Array<{ id: string; name: string }>;
    }>("GET", `/issue/${issueKey}/transitions`);
    const transition = transitions.find((t) => t.name.toLowerCase() === status.toLowerCase());
    if (!transition) {
      throw new Error(
        `Transition '${status}' not found. Available: ${transitions.map((t) => t.name).join(", ")}`,
      );
    }
    await jira.request("POST", `/issue/${issueKey}/transitions`, { transition: { id: transition.id } });
    return { issueKey, transition };
  }

  async addComment(issueKey: string, comment: string) {
    const result = await jira.request<{ id: string }>("POST", `/issue/${issueKey}/comment`, {
      body: jira.adfText(comment),
    });
    return { issueKey, commentId: result.id };
  }

  async searchIssues(jql: string, maxResults = 20) {
    const result = await jira.request<{
      total: number;
      issues: Array<{ key: string; fields: Record<string, unknown> }>;
    }>(
      "GET",
      `/search?jql=${encodeURIComponent(jql)}&maxResults=${maxResults}&fields=summary,status,assignee,priority`,
    );
    return { total: result.total, issues: result.issues.map(jira.issueSummary.bind(jira)) };
  }

  async getBoards(projectKeyOrId?: string, maxResults = 50) {
    const q = new URLSearchParams({ maxResults: String(maxResults) });
    if (projectKeyOrId) q.set("projectKeyOrId", projectKeyOrId);
    return jira.request("GET", `/board?${q.toString()}`, undefined, "agile");
  }

  async getSprints(boardId: number, state?: "future" | "active" | "closed") {
    const q = new URLSearchParams();
    if (state) q.set("state", state);
    return jira.request("GET", `/board/${boardId}/sprint${q.toString() ? `?${q.toString()}` : ""}`, undefined, "agile");
  }

  async getActiveSprint(boardId: number) {
    const result = await jira.request<{ values?: unknown[] }>(
      "GET",
      `/board/${boardId}/sprint?state=active`,
      undefined,
      "agile",
    );
    return { boardId, activeSprints: result.values ?? [] };
  }

  async getSprintIssues(sprintId: number, maxResults = 50) {
    const result = await jira.request<{
      total: number;
      issues: Array<{ key: string; fields: Record<string, unknown> }>;
    }>(
      "GET",
      `/sprint/${sprintId}/issue?maxResults=${maxResults}&fields=summary,status,assignee,priority`,
      undefined,
      "agile",
    );
    return {
      sprintId,
      total: result.total,
      issues: result.issues.map(jira.issueSummary.bind(jira)),
    };
  }

  async getMyIssues(maxResults = 20) {
    return this.searchIssues("assignee = currentUser() ORDER BY updated DESC", maxResults);
  }

  async sprintDashboard(sprintId: number, maxResults = 100) {
    const result = (await this.getSprintIssues(sprintId, maxResults)) as {
      sprintId: number;
      total: number;
      issues: Array<{ status?: string; assignee?: string }>;
    };
    const byStatus = Object.fromEntries(
      [...new Set(result.issues.map((i) => i.status ?? "Unknown"))].map((s) => [
        s,
        result.issues.filter((i) => i.status === s).length,
      ]),
    );
    const byAssignee = Object.fromEntries(
      [...new Set(result.issues.map((i) => i.assignee ?? "Unassigned"))].map((a) => [
        a,
        result.issues.filter((i) => i.assignee === a).length,
      ]),
    );
    return { sprintId, total: result.total, byStatus, byAssignee, issues: result.issues };
  }
}
