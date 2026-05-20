export type JiraIssueSummary = {
  key: string;
  summary?: unknown;
  status?: unknown;
  assignee?: unknown;
  priority?: unknown;
  description?: string;
};

export type JiraProviderMeta = {
  provider: "direct" | "mcp-atlassian";
  transport?: "stdio" | "streamable-http";
};

export interface JiraProvider {
  meta: JiraProviderMeta;

  getIssue(issueKey: string): Promise<unknown>;
  getIssueComments(issueKey: string, maxResults?: number): Promise<unknown>;
  createIssue(args: {
    projectKey: string;
    summary: string;
    description?: string;
    issueType?: string;
    priority?: string;
  }): Promise<unknown>;
  updateIssue(args: {
    issueKey: string;
    summary?: string;
    description?: string;
    priority?: string;
  }): Promise<unknown>;
  getIssueTransitions(issueKey: string): Promise<unknown>;
  transitionIssue(issueKey: string, status: string): Promise<unknown>;
  addComment(issueKey: string, comment: string): Promise<unknown>;
  searchIssues(jql: string, maxResults?: number): Promise<unknown>;
  getBoards(projectKeyOrId?: string, maxResults?: number): Promise<unknown>;
  getSprints(boardId: number, state?: "future" | "active" | "closed"): Promise<unknown>;
  getActiveSprint(boardId: number): Promise<unknown>;
  getSprintIssues(sprintId: number, maxResults?: number): Promise<unknown>;
  getMyIssues(maxResults?: number): Promise<unknown>;
  sprintDashboard(sprintId: number, maxResults?: number): Promise<unknown>;
}
