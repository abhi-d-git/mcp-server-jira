export type McpToolResult = unknown;

export interface McpClient {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  callTool(toolName: string, args?: Record<string, unknown>): Promise<McpToolResult>;
}

export function unwrapMcpToolResult(result: any): unknown {
  const content = result?.content;
  if (!Array.isArray(content)) return result;

  if (content.length === 1) {
    const item = content[0];
    if (item?.type === "text" && typeof item.text === "string") {
      try {
        return JSON.parse(item.text);
      } catch {
        return item.text;
      }
    }
    return item;
  }

  return content.map((item) => {
    if (item?.type === "text" && typeof item.text === "string") {
      try {
        return JSON.parse(item.text);
      } catch {
        return item.text;
      }
    }
    return item;
  });
}
