// Copyright 2026 FHIRfly.io LLC. All rights reserved.
// Licensed under the MIT License. See LICENSE file in the project root.
/**
 * FHIRfly MCP Server CLI
 * Entry point for running as an MCP server
 */

import { McpServer } from "./server.js";
import { VERSION } from "./version.js";

// Handle --version and --help flags (before config validation)
const args = process.argv.slice(2);
if (args.includes("--version") || args.includes("-v")) {
  console.log(VERSION);
  process.exit(0);
}
if (args.includes("--help") || args.includes("-h")) {
  console.log(`@fhirfly-io/mcp-server v${VERSION}`);
  console.log("");
  console.log("MCP server for connecting AI assistants to FHIRfly healthcare data.");
  console.log("");
  console.log("Environment variables:");
  console.log("  FHIRFLY_API_KEY   Your FHIRfly API key (starts with ffly_; needed to call tools)");
  console.log("  FHIRFLY_API_URL   API base URL (default: https://api.fhirfly.io)");
  console.log("  FHIRFLY_DEBUG     Enable debug logging (set to 1 or true)");
  console.log("  FHIRFLY_TIMEOUT   Fetch timeout in milliseconds (default: 30000)");
  console.log("");
  console.log("Usage with Claude Desktop:");
  console.log('  npx @fhirfly-io/mcp-server');
  console.log("");
  console.log("Flags:");
  console.log("  --version, -v     Show version number");
  console.log("  --help, -h        Show this help message");
  process.exit(0);
}

// Configuration from environment
const API_KEY = process.env.FHIRFLY_API_KEY;
const API_URL = process.env.FHIRFLY_API_URL || "https://api.fhirfly.io";
const DEBUG = process.env.FHIRFLY_DEBUG === "1" || process.env.FHIRFLY_DEBUG === "true";
const TIMEOUT = process.env.FHIRFLY_TIMEOUT ? parseInt(process.env.FHIRFLY_TIMEOUT, 10) : undefined;

// An API key is needed for tool calls, but not to start: without one the
// server still answers tools/list from its bundled snapshot, so clients and
// directories can see the tools first. Problems are reported on stderr, which
// MCP clients show in their logs; stdout carries the protocol.
if (!API_KEY) {
  console.error("FHIRfly: no FHIRFLY_API_KEY set. Tools can be listed, but calling one needs a key.");
  console.error("  Get a free key at https://fhirfly.io (Dashboard > Credentials > MCP),");
  console.error("  then set FHIRFLY_API_KEY in your MCP client's config for this server.");
} else if (!API_KEY.startsWith("ffly_")) {
  console.error("FHIRfly: FHIRFLY_API_KEY doesn't look like a FHIRfly key (they start with 'ffly_').");
  console.error("  Tool calls will fail until it's corrected.");
}

if (DEBUG) {
  console.error("=".repeat(50));
  console.error("FHIRfly MCP Server - Debug Mode");
  console.error("=".repeat(50));
  console.error("API URL:", API_URL);
  console.error("API Key:", API_KEY ? API_KEY.slice(0, 10) + "..." : "(none)");
  console.error("=".repeat(50));
}

// Create and start server
const server = new McpServer({
  apiKey: API_KEY,
  apiUrl: API_URL,
  debug: DEBUG,
  timeout: TIMEOUT,
});

server.start();
