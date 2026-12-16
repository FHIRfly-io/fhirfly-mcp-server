// Copyright 2026 FHIRfly.io LLC. All rights reserved.
// Licensed under the MIT License. See LICENSE file in the project root.
/**
 * FHIRfly MCP Server
 * Main server class that handles MCP protocol messages
 */

import { StdioTransport } from "./transport.js";
import { FhirflyClient } from "./client.js";
import {
  MCP_ERROR_CODES,
  type JsonRpcRequest,
  type JsonRpcResponse,
  type McpServerConfig,
  type McpToolCallParams,
} from "./types.js";
import { VERSION } from "./version.js";
import { TOOLS_SNAPSHOT } from "./tools-snapshot.js";

// Returned for a tool call when no API key is configured. The client shows it
// to the model, which can pass it on to the person.
export const NO_API_KEY_MESSAGE =
  "This FHIRfly tool needs an API key. Get a free one at https://fhirfly.io " +
  "(sign up, then Dashboard > Credentials > Create Credential > MCP), and set it " +
  "as FHIRFLY_API_KEY in your MCP client's configuration for this server. " +
  "No install or key is needed for the hosted connector at https://api.fhirfly.io/mcp, " +
  "which signs in with your FHIRfly account.";

// Server capabilities
const SERVER_INFO = {
  name: "fhirfly-mcp-server",
  version: VERSION,
};

const SERVER_CAPABILITIES = {
  tools: {},
};

export class McpServer {
  private transport: StdioTransport;
  private client: FhirflyClient;
  private config: McpServerConfig;
  public initialized: boolean = false;

  constructor(config: McpServerConfig) {
    this.config = config;
    this.transport = new StdioTransport(config.debug);
    this.client = new FhirflyClient(config);
  }

  /**
   * Start the MCP server
   */
  start(): void {
    if (this.config.debug) {
      console.error("[MCP DEBUG] Starting FHIRfly MCP Server");
      console.error("[MCP DEBUG] API URL:", this.config.apiUrl);
      console.error(
        "[MCP DEBUG] API Key:",
        this.config.apiKey ? this.config.apiKey.slice(0, 10) + "..." : "(none: tools listed from the bundled snapshot)",
      );
    }

    this.transport.setHandler(this.handleMessage.bind(this));
    this.transport.start();
  }

  /**
   * Handle incoming JSON-RPC messages
   */
  private async handleMessage(request: JsonRpcRequest): Promise<JsonRpcResponse> {
    try {
      // Validate JSON-RPC request structure
      if (request.jsonrpc !== "2.0" || !request.method) {
        return {
          jsonrpc: "2.0",
          id: request.id ?? null,
          error: {
            code: MCP_ERROR_CODES.INVALID_REQUEST,
            message: "Invalid JSON-RPC request",
          },
        };
      }

      // Route to appropriate handler
      switch (request.method) {
        case "initialize":
          return this.handleInitialize(request);

        case "initialized":
        case "notifications/initialized":
          // Client notification that initialization is complete
          this.initialized = true;
          return {
            jsonrpc: "2.0",
            id: request.id,
            result: {},
          };

        case "tools/list":
          return this.handleToolsList(request);

        case "tools/call":
          return this.handleToolsCall(request);

        case "ping":
          return {
            jsonrpc: "2.0",
            id: request.id,
            result: {},
          };

        default:
          return {
            jsonrpc: "2.0",
            id: request.id,
            error: {
              code: MCP_ERROR_CODES.METHOD_NOT_FOUND,
              message: `Unknown method: ${request.method}`,
            },
          };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      if (this.config.debug) {
        console.error("[MCP DEBUG] Handler error:", message);
      }

      return {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: MCP_ERROR_CODES.INTERNAL_ERROR,
          message: `Internal error: ${message}`,
        },
      };
    }
  }

  /**
   * Handle initialize request
   */
  private async handleInitialize(request: JsonRpcRequest): Promise<JsonRpcResponse> {
    if (this.config.debug) {
      console.error("[MCP DEBUG] Initialize request from client");
    }

    return {
      jsonrpc: "2.0",
      id: request.id,
      result: {
        protocolVersion: "2024-11-05",
        serverInfo: SERVER_INFO,
        capabilities: SERVER_CAPABILITIES,
      },
    };
  }

  /**
   * Handle tools/list request
   */
  private async handleToolsList(request: JsonRpcRequest): Promise<JsonRpcResponse> {
    // Without a key, list the bundled snapshot: a client (or a directory that
    // inspects servers) can see every tool before anyone has signed up.
    if (!this.config.apiKey) {
      return { jsonrpc: "2.0", id: request.id, result: { tools: TOOLS_SNAPSHOT } };
    }

    // With a key, the live API is the source of truth. If it can't answer
    // (network, outage, a bad key), fall back to the snapshot so the client
    // still sees the tools; a call will then report the real problem.
    try {
      const result = await this.client.listTools();
      if (Array.isArray(result?.tools) && result.tools.length > 0) {
        return { jsonrpc: "2.0", id: request.id, result };
      }
      console.error("FHIRfly: the API returned no tools; listing the bundled snapshot instead.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`FHIRfly: couldn't list tools from the API (${message}); listing the bundled snapshot instead.`);
    }
    return { jsonrpc: "2.0", id: request.id, result: { tools: TOOLS_SNAPSHOT } };
  }

  /**
   * Handle tools/call request
   */
  private async handleToolsCall(request: JsonRpcRequest): Promise<JsonRpcResponse> {
    const params = request.params as McpToolCallParams | undefined;

    if (!params?.name) {
      return {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: MCP_ERROR_CODES.INVALID_PARAMS,
          message: "Missing tool name in params",
        },
      };
    }

    if (!this.config.apiKey) {
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: { content: [{ type: "text", text: NO_API_KEY_MESSAGE }], isError: true },
      };
    }

    try {
      const result = await this.client.callTool(params.name, params.arguments ?? {});

      return {
        jsonrpc: "2.0",
        id: request.id,
        result,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      return {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: MCP_ERROR_CODES.INTERNAL_ERROR,
          message: `Tool call failed: ${message}`,
        },
      };
    }
  }
}
