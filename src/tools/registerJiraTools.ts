import type { PlatformToolServer } from "@abhinav-dev/mcp-platform-kit";
import { z } from "zod";
import { toMcpOk } from "@abhinav-dev/mcp-platform-kit";
import { jiraProvider } from "../jira/providerFactory.js";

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

const meta = (tool: string) => ({
  source: "jira",
  tool,
  provider: jiraProvider.meta.provider,
  transport: jiraProvider.meta.transport,
});

export function registerJiraTools(server: PlatformToolServer): void {
  server.tool<IssueKeyArgs>(
    "get_issue",
    "Get a Jira issue by key",
    { issueKey: z.string() },
    async (args: IssueKeyArgs) => {
      const result = await jiraProvider.getIssue(args.issueKey);
      return toMcpOk(result, undefined, meta("get_issue"));
    },
  );

  server.tool<IssueCommentsArgs>(
    "get_issue_comments",
    "Get comments for a Jira issue",
    { issueKey: z.string(), maxResults: z.number().optional().default(20) },
    async (args: IssueCommentsArgs) => {
      const result = await jiraProvider.getIssueComments(args.issueKey, args.maxResults);
      return toMcpOk(result, undefined, meta("get_issue_comments"));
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
      const result = await jiraProvider.createIssue(args);
      return toMcpOk(result, "Issue created", meta("create_issue"));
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
      const result = await jiraProvider.updateIssue(args);
      return toMcpOk(result, "Issue updated", meta("update_issue"));
    },
  );

  server.tool<IssueKeyArgs>(
    "get_issue_transitions",
    "Get available transitions for a Jira issue",
    { issueKey: z.string() },
    async (args: IssueKeyArgs) => {
      const result = await jiraProvider.getIssueTransitions(args.issueKey);
      return toMcpOk(result, undefined, meta("get_issue_transitions"));
    },
  );

  server.tool<TransitionIssueArgs>(
    "transition_issue",
    "Transition a Jira issue by transition name",
    { issueKey: z.string(), status: z.string() },
    async (args: TransitionIssueArgs) => {
      const result = await jiraProvider.transitionIssue(args.issueKey, args.status);
      return toMcpOk(result, "Issue transitioned", meta("transition_issue"));
    },
  );

  server.tool<AddCommentArgs>(
    "add_comment",
    "Add a comment to a Jira issue",
    { issueKey: z.string(), comment: z.string() },
    async (args: AddCommentArgs) => {
      const result = await jiraProvider.addComment(args.issueKey, args.comment);
      return toMcpOk(result, "Comment added", meta("add_comment"));
    },
  );

  server.tool<SearchIssuesArgs>(
    "search_issues",
    "Search Jira issues using JQL",
    { jql: z.string(), maxResults: z.number().optional().default(20) },
    async (args: SearchIssuesArgs) => {
      const result = await jiraProvider.searchIssues(args.jql, args.maxResults);
      return toMcpOk(result, undefined, meta("search_issues"));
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
      const result = await jiraProvider.getBoards(args.projectKeyOrId, args.maxResults);
      return toMcpOk(result, undefined, meta("get_boards"));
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
      const result = await jiraProvider.getSprints(args.boardId, args.state);
      return toMcpOk(result, undefined, meta("get_sprints"));
    },
  );

  server.tool<BoardIdArgs>(
    "get_active_sprint",
    "Get active sprint for a board",
    { boardId: z.number() },
    async (args: BoardIdArgs) => {
      const result = await jiraProvider.getActiveSprint(args.boardId);
      return toMcpOk(result, undefined, meta("get_active_sprint"));
    },
  );

  server.tool<SprintIssuesArgs>(
    "get_sprint_issues",
    "Get issues in a sprint",
    { sprintId: z.number(), maxResults: z.number().optional().default(50) },
    async (args: SprintIssuesArgs) => {
      const result = await jiraProvider.getSprintIssues(args.sprintId, args.maxResults);
      return toMcpOk(result, undefined, meta("get_sprint_issues"));
    },
  );

  server.tool<MyIssuesArgs>(
    "get_my_issues",
    "Get issues assigned to current Jira user",
    { maxResults: z.number().optional().default(20) },
    async (args: MyIssuesArgs) => {
      const result = await jiraProvider.getMyIssues(args.maxResults);
      return toMcpOk(result, undefined, meta("get_my_issues"));
    },
  );

  server.tool<SprintDashboardArgs>(
    "sprint_dashboard",
    "Create a deterministic sprint dashboard summary",
    { sprintId: z.number(), maxResults: z.number().optional().default(100) },
    async (args: SprintDashboardArgs) => {
      const result = await jiraProvider.sprintDashboard(args.sprintId, args.maxResults);
      return toMcpOk(result, undefined, meta("sprint_dashboard"));
    },
  );
}
