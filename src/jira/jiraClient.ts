import { env } from "../config/env.js";

const authHeader = () =>
  `Basic ${Buffer.from(`${env.JIRA_EMAIL}:${env.JIRA_TOKEN}`).toString("base64")}`;

export type JiraApiArea = "core" | "agile";

export class JiraClient {
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    area: JiraApiArea = "core",
  ): Promise<T> {
    if (!env.JIRA_HOST) throw new Error("JIRA_HOST env var not set");
    if (!env.JIRA_EMAIL || !env.JIRA_TOKEN)
      throw new Error("JIRA_EMAIL and JIRA_API_TOKEN are required");
    const basePath = area === "agile" ? "/rest/agile/1.0" : "/rest/api/3";
    const res = await fetch(`${env.JIRA_HOST}${basePath}${path}`, {
      method,
      headers: {
        Authorization: authHeader(),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Jira API ${res.status}: ${await res.text()}`);
    if (res.status === 204) return {} as T;
    return res.json() as Promise<T>;
  }

  adfText(text: string) {
    return {
      type: "doc",
      version: 1,
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    };
  }

  docToText(doc: unknown): string {
    if (!doc || typeof doc !== "object") return "";
    const walk = (node: unknown): string => {
      if (!node || typeof node !== "object") return "";
      const n = node as { text?: string; content?: unknown[] };
      return (
        (n.text ?? "") +
        (Array.isArray(n.content) ? n.content.map(walk).join("") : "")
      );
    };
    return walk(doc).trim();
  }

  issueSummary(issue: { key: string; fields: Record<string, unknown> }) {
    const f = issue.fields;
    return {
      key: issue.key,
      summary: f.summary,
      status: (f.status as { name?: string } | undefined)?.name,
      assignee:
        (f.assignee as { displayName?: string } | null | undefined)
          ?.displayName ?? "Unassigned",
      priority: (f.priority as { name?: string } | undefined)?.name,
      description: this.docToText(f.description),
    };
  }
}

export const jira = new JiraClient();
