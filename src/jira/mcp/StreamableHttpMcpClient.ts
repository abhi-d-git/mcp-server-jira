import type { McpClient } from "./McpClient.js";
import { unwrapMcpToolResult } from "./McpClient.js";

type JsonRpcResponse = {
  id?: string | number | null;
  result?: unknown;
  error?: { code?: number; message?: string; data?: unknown };
};

export class StreamableHttpMcpClient implements McpClient {
  private initialized = false;
  private nextId = 1;

  constructor(private readonly url: string) {
    if (!url) throw new Error("ATLASSIAN_MCP_URL is required for streamable-http transport");
  }

  async connect(): Promise<void> {
    if (this.initialized) return;
    await this.request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "mcp-server-jira", version: "1.0.0" },
    });
    this.initialized = true;

    // MCP clients should send initialized notification after initialize.
    await this.notify("notifications/initialized", {});
  }

  async disconnect(): Promise<void> {
    this.initialized = false;
  }

  async callTool(toolName: string, args: Record<string, unknown> = {}): Promise<unknown> {
    await this.connect();
    const result = await this.request("tools/call", {
      name: toolName,
      arguments: args,
    });
    return unwrapMcpToolResult(result);
  }

  private async notify(method: string, params: Record<string, unknown>): Promise<void> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", method, params }),
    });

    // Some MCP HTTP transports return 202/204 for notifications.
    if (!res.ok) throw new Error(`MCP HTTP notification failed ${res.status}: ${await res.text()}`);
  }

  private async request(method: string, params: Record<string, unknown>): Promise<unknown> {
    const id = this.nextId++;
    const res = await fetch(this.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    });

    if (!res.ok) throw new Error(`MCP HTTP ${res.status}: ${await res.text()}`);

    const text = await res.text();
    const payload = parseHttpMcpResponse(text);
    if (payload.error) {
      throw new Error(`MCP tool error: ${payload.error.message ?? JSON.stringify(payload.error)}`);
    }
    return payload.result;
  }
}

function parseHttpMcpResponse(text: string): JsonRpcResponse {
  const trimmed = text.trim();
  if (!trimmed) return { result: {} };

  if (trimmed.startsWith("data:")) {
    const dataLines = trimmed
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    const last = dataLines[dataLines.length - 1];
    return JSON.parse(last) as JsonRpcResponse;
  }

  return JSON.parse(trimmed) as JsonRpcResponse;
}
