// Copyright 2026 FHIRfly.io LLC. All rights reserved.
// Licensed under the MIT License. See LICENSE file in the project root.
//
// The built CLI, started with NO API key, driven over stdio by the official MCP
// SDK client: what a directory's inspector (Glama, Smithery) or a new user does
// first. It must start, complete the handshake and list every tool. No request
// leaves the machine: listing comes from the snapshot, and the one tool call is
// answered locally.

import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { TOOLS_SNAPSHOT } from "../src/tools-snapshot.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("CLI over stdio with no API key", () => {
  let client: Client;
  let stderr = "";

  beforeAll(async () => {
    execSync("npm run build", { cwd: ROOT, stdio: "ignore" });

    // A clean environment: PATH only, so no FHIRFLY_API_KEY can leak in.
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [join(ROOT, "dist", "cli.js")],
      env: { PATH: process.env.PATH ?? "" },
      stderr: "pipe",
    });
    transport.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    client = new Client({ name: "fhirfly-e2e", version: "0.0.0" });
    await client.connect(transport);
  }, 120_000);

  afterAll(async () => {
    await client?.close();
  });

  it("completes the handshake", () => {
    expect(client.getServerVersion()?.name).toBe("fhirfly-mcp-server");
  });

  it("lists every tool with its schema", async () => {
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(TOOLS_SNAPSHOT.length);
    const ndc = tools.find((t) => t.name === "ndc_get");
    expect(ndc?.inputSchema.required).toContain("code");
    expect(ndc?.description).toContain("NDC");
  });

  it("answers a tool call with how to get a key", async () => {
    const result = await client.callTool({ name: "ndc_get", arguments: { code: "0002-8215-01" } });
    expect(result.isError).toBe(true);
    const text = (result.content as Array<{ text?: string }>)[0]?.text ?? "";
    expect(text).toContain("FHIRFLY_API_KEY");
  });

  it("tells the person on stderr that no key is set", () => {
    expect(stderr).toContain("no FHIRFLY_API_KEY set");
  });
});
