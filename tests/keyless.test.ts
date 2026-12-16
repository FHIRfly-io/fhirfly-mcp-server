// Copyright 2026 FHIRfly.io LLC. All rights reserved.
// Licensed under the MIT License. See LICENSE file in the project root.
//
// The server starts and lists its tools without an API key, from the bundled
// snapshot; with a key, the live API wins, and the snapshot covers for it when
// it can't answer. A tool call without a key explains how to get one and never
// reaches the network.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { McpServer, NO_API_KEY_MESSAGE } from "../src/server.js";
import { TOOLS_SNAPSHOT } from "../src/tools-snapshot.js";
import { FhirflyClient } from "../src/client.js";

type Handler = (request: unknown) => Promise<any>;

function startServer(apiKey?: string): Handler {
  const server = new McpServer({ apiKey, apiUrl: "https://api.example.test", debug: false });
  const transport = (server as any).transport;
  let handler: Handler | undefined;
  transport.setHandler = (h: Handler) => {
    handler = h;
  };
  transport.start = vi.fn();
  server.start();
  return handler!;
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("without an API key", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lists every snapshot tool and makes no network call", async () => {
    const res = await startServer(undefined)({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(res.error).toBeUndefined();
    expect(res.result.tools).toHaveLength(TOOLS_SNAPSHOT.length);
    expect(res.result.tools.map((t: { name: string }) => t.name)).toContain("ndc_get");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers a tool call with plain instructions to get a key, and makes no network call", async () => {
    const res = await startServer(undefined)({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "ndc_get", arguments: { code: "0002-8215-01" } },
    });
    expect(res.error).toBeUndefined();
    expect(res.result.isError).toBe(true);
    expect(res.result.content[0].text).toBe(NO_API_KEY_MESSAGE);
    expect(res.result.content[0].text).toContain("https://fhirfly.io");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends no x-api-key header at all", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ jsonrpc: "2.0", id: 1, result: { tools: [] } }));
    await new FhirflyClient({ apiUrl: "https://api.example.test", debug: false }).request("tools/list");
    const headers = fetchMock.mock.calls[0]![1].headers as Record<string, string>;
    expect(headers).not.toHaveProperty("x-api-key");
  });
});

describe("with an API key", () => {
  const fetchMock = vi.fn();
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeEach(() => {
    fetchMock.mockReset();
    errSpy.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const liveTool = {
    name: "live_only_tool",
    description: "Exists only on the live server",
    inputSchema: { type: "object", properties: {} },
  };

  it("lists the live API's tools, not the snapshot", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ jsonrpc: "2.0", id: 1, result: { tools: [liveTool] } }));
    const res = await startServer("ffly_test_key")({ jsonrpc: "2.0", id: 3, method: "tools/list" });
    expect(res.result.tools).toEqual([liveTool]);
    const headers = fetchMock.mock.calls[0]![1].headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("ffly_test_key");
  });

  it("falls back to the snapshot when the API rejects the key", async () => {
    fetchMock.mockResolvedValue(new Response("unauthorized", { status: 401 }));
    const res = await startServer("ffly_bad_key")({ jsonrpc: "2.0", id: 4, method: "tools/list" });
    expect(res.error).toBeUndefined();
    expect(res.result.tools).toHaveLength(TOOLS_SNAPSHOT.length);
    expect(errSpy.mock.calls.flat().join(" ")).toContain("bundled snapshot");
  });

  it("falls back to the snapshot when the network fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const res = await startServer("ffly_test_key")({ jsonrpc: "2.0", id: 5, method: "tools/list" });
    expect(res.result.tools).toHaveLength(TOOLS_SNAPSHOT.length);
  });

  it("falls back to the snapshot when the API returns no tools", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ jsonrpc: "2.0", id: 1, result: { tools: [] } }));
    const res = await startServer("ffly_test_key")({ jsonrpc: "2.0", id: 6, method: "tools/list" });
    expect(res.result.tools).toHaveLength(TOOLS_SNAPSHOT.length);
  });
});

describe("the bundled snapshot", () => {
  it("is a complete, well-formed tool list", () => {
    expect(TOOLS_SNAPSHOT.length).toBeGreaterThanOrEqual(60);
    const names = new Set<string>();
    for (const tool of TOOLS_SNAPSHOT) {
      expect(tool.name, "name").toMatch(/^[a-z0-9_]+$/);
      expect(names.has(tool.name), `duplicate ${tool.name}`).toBe(false);
      names.add(tool.name);
      expect(tool.description, tool.name).toBeTruthy();
      expect(tool.inputSchema.type, tool.name).toBe("object");
    }
  });
});
