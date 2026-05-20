import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { McpClient } from "./McpClient.js";
import { unwrapMcpToolResult } from "./McpClient.js";

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
  timeout: NodeJS.Timeout;
};

export class StdioMcpClient implements McpClient {
  private child?: ChildProcessWithoutNullStreams;
  private initialized = false;
  private nextId = 1;
  private buffer = Buffer.alloc(0);
  private pending = new Map<number, PendingRequest>();

  constructor(
    private readonly command: string,
    private readonly args: string[] = [],
    private readonly extraEnv: NodeJS.ProcessEnv = {},
  ) {
    if (!command) throw new Error("ATLASSIAN_MCP_COMMAND is required for stdio transport");
  }

  async connect(): Promise<void> {
    if (this.initialized) return;
    if (!this.child) this.startProcess();

    await this.request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "mcp-server-jira", version: "1.0.0" },
    });
    this.initialized = true;
    this.notify("notifications/initialized", {});
  }

  async disconnect(): Promise<void> {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error("MCP stdio client disconnected"));
    }
    this.pending.clear();
    this.child?.kill();
    this.child = undefined;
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

  private startProcess(): void {
    this.child = spawn(this.command, this.args, {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, ...this.extraEnv },
      shell: process.platform === "win32",
    });

    this.child.stdout.on("data", (chunk) => this.onStdout(chunk));
    this.child.stderr.on("data", (chunk) => {
      const msg = chunk.toString().trim();
      if (msg) console.error(`[mcp-atlassian:stderr] ${msg}`);
    });
    this.child.on("exit", (code, signal) => {
      const err = new Error(`mcp-atlassian stdio process exited code=${code} signal=${signal}`);
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timeout);
        pending.reject(err);
      }
      this.pending.clear();
      this.child = undefined;
      this.initialized = false;
    });
  }

  private request(method: string, params: Record<string, unknown>): Promise<unknown> {
    const id = this.nextId++;
    this.writeMessage({ jsonrpc: "2.0", id, method, params });

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`MCP stdio request timed out: ${method}`));
      }, Number(process.env.ATLASSIAN_MCP_TIMEOUT_MS ?? 60000));

      this.pending.set(id, { resolve, reject, timeout });
    });
  }

  private notify(method: string, params: Record<string, unknown>): void {
    this.writeMessage({ jsonrpc: "2.0", method, params });
  }

  private writeMessage(message: unknown): void {
    if (!this.child) throw new Error("MCP stdio process is not running");
    const body = Buffer.from(JSON.stringify(message), "utf8");
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, "utf8");
    this.child.stdin.write(Buffer.concat([header, body]));
  }

  private onStdout(chunk: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, chunk]);

    while (true) {
      const headerEnd = this.buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) return;

      const header = this.buffer.slice(0, headerEnd).toString("utf8");
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) {
        this.buffer = this.buffer.slice(headerEnd + 4);
        continue;
      }

      const length = Number(match[1]);
      const messageStart = headerEnd + 4;
      const messageEnd = messageStart + length;
      if (this.buffer.length < messageEnd) return;

      const body = this.buffer.slice(messageStart, messageEnd).toString("utf8");
      this.buffer = this.buffer.slice(messageEnd);
      this.handleMessage(JSON.parse(body));
    }
  }

  private handleMessage(message: any): void {
    if (typeof message?.id !== "number") return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timeout);

    if (message.error) pending.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
    else pending.resolve(message.result);
  }
}
