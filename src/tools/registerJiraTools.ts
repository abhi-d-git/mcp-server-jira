import type { PlatformToolServer } from "@abhinav-dev/mcp-platform-kit";
import { z } from "zod";
import { toMcpOk } from "@abhinav-dev/mcp-platform-kit";
import { env } from "../config/env.js";
import { jira } from "../jira/jiraClient.js";

type IssueKeyArgs = { issueKey: string };

type IssueCommentsArgs = {
  issueKey: string;
  maxResults?: number;
};

type CreateIssueArgs = {
  projectKey: string;
  summary: string;
  description?: string;
  issueType?: string;
  priority?: string;
};

type UpdateIssueArgs = {
  issueKey: string;
  summary?: string;
  description?: string;
  priority?: string;
};

type TransitionIssueArgs = {
  issueKey: string;
  status: string;
};

type AddCommentArgs = {
  issueKey: string;
  comment: string;
};

type SearchIssuesArgs = {
  jql: string;
  maxResults?: number;
};

type GetBoardsArgs = {
  projectKeyOrId?: string;
  maxResults?: number;
};

type GetSprintsArgs = {
  boardId: number;
  state?: "future" | "active" | "closed";
};

type BoardIdArgs = {
  boardId: number;
};

type SprintIssuesArgs = {
  sprintId: number;
  maxResults?: number;
};

type MyIssuesArgs = {
  maxResults?: number;
};

type SprintDashboardArgs = {
  sprintId: number;
  maxResults?: number;
};

export function registerJiraTools(server: PlatformToolServer): void {
  server.tool<IssueKeyArgs>(
    "get_issue",
    "Get a Jira issue by key",
    { issueKey: z.string() },
    async (args: IssueKeyArgs) => {
      const issue = await jira.request<{
        key: string;
        fields: Record<string, unknown>;
      }>(
        "GET",
        `/issue/${args.issueKey}?fields=summary,status,assignee,priority,description,comment`,
      );
      return toMcpOk(jira.issueSummary(issue), undefined, {
        source: "jira",
        tool: "get_issue",
      });
    },
  );

  server.tool<IssueCommentsArgs>(
    "get_issue_comments",
    "Get comments for a Jira issue",
    { issueKey: z.string(), maxResults: z.number().optional().default(20) },
    async (args: IssueCommentsArgs) => {
      const result = await jira.request<{
        comments: Array<{
          id: string;
          body: unknown;
          author?: { displayName?: string };
          created: string;
          updated: string;
        }>;
      }>(
        "GET",
        `/issue/${args.issueKey}/comment?maxResults=${args.maxResults}`,
      );
      return toMcpOk(
        { issueKey: args.issueKey, comments: result.comments },
        undefined,
        {
          source: "jira",
          tool: "get_issue_comments",
        },
      );
    },
  );

  server.tool<CreateIssueArgs>(
    "create_issue",
    "Create a new Jira issue",
    {
      projectKey: z.string(),
      summary: z.string(),
      description: z.string().optional(),
      issueType: z.string().optional().default("Task"),
      priority: z.string().optional(),
    },
    async (args: CreateIssueArgs) => {
      const result = await jira.request<{ key: string }>("POST", "/issue", {
        fields: {
          project: { key: args.projectKey },
          summary: args.summary,
          issuetype: { name: args.issueType },
          ...(args.description && {
            description: jira.adfText(args.description),
          }),
          ...(args.priority && { priority: { name: args.priority } }),
        },
      });
      return toMcpOk(
        { key: result.key, url: `${env.JIRA_HOST}/browse/${result.key}` },
        "Issue created",
        { source: "jira", tool: "create_issue" },
      );
    },
  );

  server.tool<UpdateIssueArgs>(
    "update_issue",
    "Update Jira issue fields",
    {
      issueKey: z.string(),
      summary: z.string().optional(),
      description: z.string().optional(),
      priority: z.string().optional(),
    },
    async (args: UpdateIssueArgs) => {
      const fields: Record<string, unknown> = {};
      if (args.summary) fields.summary = args.summary;
      if (args.priority) fields.priority = { name: args.priority };
      if (args.description) fields.description = jira.adfText(args.description);
      if (Object.keys(fields).length === 0)
        throw new Error("At least one field is required");
      await jira.request("PUT", `/issue/${args.issueKey}`, { fields });
      return toMcpOk(
        { issueKey: args.issueKey, updatedFields: Object.keys(fields) },
        "Issue updated",
        { source: "jira", tool: "update_issue" },
      );
    },
  );

  server.tool<IssueKeyArgs>(
    "get_issue_transitions",
    "Get available transitions for a Jira issue",
    { issueKey: z.string() },
    async (args: IssueKeyArgs) => {
      const result = await jira.request<{
        transitions: Array<{ id: string; name: string }>;
      }>("GET", `/issue/${args.issueKey}/transitions`);
      return toMcpOk(
        { issueKey: args.issueKey, transitions: result.transitions },
        undefined,
        {
          source: "jira",
          tool: "get_issue_transitions",
        },
      );
    },
  );

  server.tool<TransitionIssueArgs>(
    "transition_issue",
    "Transition a Jira issue by transition name",
    { issueKey: z.string(), status: z.string() },
    async (args: TransitionIssueArgs) => {
      const { transitions } = await jira.request<{
        transitions: Array<{ id: string; name: string }>;
      }>("GET", `/issue/${args.issueKey}/transitions`);
      const transition = transitions.find(
        (t) => t.name.toLowerCase() === args.status.toLowerCase(),
      );
      if (!transition)
        throw new Error(
          `Transition '${args.status}' not found. Available: ${transitions.map((t) => t.name).join(", ")}`,
        );
      await jira.request("POST", `/issue/${args.issueKey}/transitions`, {
        transition: { id: transition.id },
      });
      return toMcpOk(
        { issueKey: args.issueKey, transition },
        "Issue transitioned",
        {
          source: "jira",
          tool: "transition_issue",
        },
      );
    },
  );

  server.tool<AddCommentArgs>(
    "add_comment",
    "Add a comment to a Jira issue",
    { issueKey: z.string(), comment: z.string() },
    async (args: AddCommentArgs) => {
      const result = await jira.request<{ id: string }>(
        "POST",
        `/issue/${args.issueKey}/comment`,
        { body: jira.adfText(args.comment) },
      );
      return toMcpOk(
        { issueKey: args.issueKey, commentId: result.id },
        "Comment added",
        {
          source: "jira",
          tool: "add_comment",
        },
      );
    },
  );

  server.tool<SearchIssuesArgs>(
    "search_issues",
    "Search Jira issues using JQL",
    { jql: z.string(), maxResults: z.number().optional().default(20) },
    async (args: SearchIssuesArgs) => {
      const result = await jira.request<{
        total: number;
        issues: Array<{ key: string; fields: Record<string, unknown> }>;
      }>(
        "GET",
        `/search?jql=${encodeURIComponent(args.jql)}&maxResults=${args.maxResults}&fields=summary,status,assignee,priority`,
      );
      return toMcpOk(
        { total: result.total, issues: result.issues.map(jira.issueSummary) },
        undefined,
        { source: "jira", tool: "search_issues" },
      );
    },
  );

  server.tool<GetBoardsArgs>(
    "get_boards",
    "Get Jira Agile boards",
    {
      projectKeyOrId: z.string().optional(),
      maxResults: z.number().optional().default(50),
    },
    async (args: GetBoardsArgs) => {
      const q = new URLSearchParams({ maxResults: String(args.maxResults) });
      if (args.projectKeyOrId) q.set("projectKeyOrId", args.projectKeyOrId);
      const result = await jira.request(
        "GET",
        `/board?${q.toString()}`,
        undefined,
        "agile",
      );
      return toMcpOk(result, undefined, { source: "jira", tool: "get_boards" });
    },
  );

  server.tool<GetSprintsArgs>(
    "get_sprints",
    "Get sprints for a board",
    {
      boardId: z.number(),
      state: z.enum(["future", "active", "closed"]).optional(),
    },
    async (args: GetSprintsArgs) => {
      const q = new URLSearchParams();
      if (args.state) q.set("state", args.state);
      const result = await jira.request(
        "GET",
        `/board/${args.boardId}/sprint${q.toString() ? `?${q.toString()}` : ""}`,
        undefined,
        "agile",
      );
      return toMcpOk(result, undefined, {
        source: "jira",
        tool: "get_sprints",
      });
    },
  );

  server.tool<BoardIdArgs>(
    "get_active_sprint",
    "Get active sprint for a board",
    { boardId: z.number() },
    async (args: BoardIdArgs) => {
      const result = await jira.request<{ values?: unknown[] }>(
        "GET",
        `/board/${args.boardId}/sprint?state=active`,
        undefined,
        "agile",
      );
      return toMcpOk(
        { boardId: args.boardId, activeSprints: result.values ?? [] },
        undefined,
        { source: "jira", tool: "get_active_sprint" },
      );
    },
  );

  server.tool<SprintIssuesArgs>(
    "get_sprint_issues",
    "Get issues in a sprint",
    { sprintId: z.number(), maxResults: z.number().optional().default(50) },
    async (args: SprintIssuesArgs) => {
      const result = await jira.request<{
        total: number;
        issues: Array<{ key: string; fields: Record<string, unknown> }>;
      }>(
        "GET",
        `/sprint/${args.sprintId}/issue?maxResults=${args.maxResults}&fields=summary,status,assignee,priority`,
        undefined,
        "agile",
      );
      return toMcpOk(
        {
          sprintId: args.sprintId,
          total: result.total,
          issues: result.issues.map(jira.issueSummary),
        },
        undefined,
        { source: "jira", tool: "get_sprint_issues" },
      );
    },
  );

  server.tool<MyIssuesArgs>(
    "get_my_issues",
    "Get issues assigned to current Jira user",
    { maxResults: z.number().optional().default(20) },
    async (args: MyIssuesArgs) => {
      const jql = "assignee = currentUser() ORDER BY updated DESC";
      const result = await jira.request<{
        total: number;
        issues: Array<{ key: string; fields: Record<string, unknown> }>;
      }>(
        "GET",
        `/search?jql=${encodeURIComponent(jql)}&maxResults=${args.maxResults}&fields=summary,status,assignee,priority`,
      );
      return toMcpOk(
        { total: result.total, issues: result.issues.map(jira.issueSummary) },
        undefined,
        { source: "jira", tool: "get_my_issues" },
      );
    },
  );

  server.tool<SprintDashboardArgs>(
    "sprint_dashboard",
    "Create a deterministic sprint dashboard summary",
    { sprintId: z.number(), maxResults: z.number().optional().default(100) },
    async (args: SprintDashboardArgs) => {
      const result = await jira.request<{
        total: number;
        issues: Array<{ key: string; fields: Record<string, unknown> }>;
      }>(
        "GET",
        `/sprint/${args.sprintId}/issue?maxResults=${args.maxResults}&fields=summary,status,assignee,priority`,
        undefined,
        "agile",
      );
      const issues = result.issues.map(jira.issueSummary);
      const byStatus = Object.fromEntries(
        [...new Set(issues.map((i) => i.status ?? "Unknown"))].map((s) => [
          s,
          issues.filter((i) => i.status === s).length,
        ]),
      );
      const byAssignee = Object.fromEntries(
        [...new Set(issues.map((i) => i.assignee))].map((a) => [
          a,
          issues.filter((i) => i.assignee === a).length,
        ]),
      );
      return toMcpOk(
        {
          sprintId: args.sprintId,
          total: result.total,
          byStatus,
          byAssignee,
          issues,
        },
        undefined,
        { source: "jira", tool: "sprint_dashboard" },
      );
    },
  );
}
