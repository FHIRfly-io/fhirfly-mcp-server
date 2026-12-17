# Changelog

All notable changes to this project will be documented in this file.

## [0.9.4] - 2026-12-17

### Changed
- Tool snapshot refreshed from the live API. `ncci_validate` now describes its `result` field (`no_edit`, `modifier_allowed`, `not_allowed`) and the column 1 / column 2 codes. `jcode_by_hcpcs` takes `limit` (1-100, default 25) and `offset`, and returns one page of NDCs at a time.

## [0.9.3] - 2026-12-16

### Changed
- The server now starts without `FHIRFLY_API_KEY`. `tools/list` answers from a bundled snapshot of the live tool definitions, so MCP clients and directories (Glama, Smithery and others) can see every tool before a key is configured. A tool call without a key returns plain instructions for getting a free one, and never reaches the network.
- With a key, `tools/list` still comes from the live API. If the API can't answer (network, outage, a rejected key), the snapshot is listed instead and the reason is logged on stderr.
- A key that doesn't start with `ffly_` is now a warning on stderr instead of a startup failure.

### Fixed
- Notifications (messages with no `id`, such as `notifications/initialized`) no longer get a JSON-RPC response, as the protocol requires.

### Added
- `Dockerfile` for directories that build and inspect the server.
- `scripts/snapshot-tools.mjs` regenerates the snapshot from the live API; `release.sh` runs it when `FHIRFLY_API_KEY` is set.

## [0.9.2] - 2026-12-16

### Added
- MCP Registry: `server.json` now has a `title` ("FHIRfly"), a `websiteUrl` (https://fhirfly.io/docs/mcp/overview) and `icons` (the FHIRfly logo, 512x512 and 192x192 PNG, served from fhirfly.io), so directories that mirror the Registry show the FHIRfly name and logo instead of "MCP Server"

## [0.9.1] - 2026-12-15

### Added
- MCP Registry: `server.json` lists the hosted remote endpoint (`streamable-http`, `https://api.fhirfly.io/mcp`), which signs in with OAuth so no API key or install is needed
- README: "Hosted connector (no install)" section for Claude, ChatGPT and other remote MCP clients

### Changed
- `release.sh registry` no longer defaults `AWS_PROFILE`; it requires one and checks the credentials before fetching the signing key
- Documented tool count: 62 (tools have been added on the server since 0.9.0; this package proxies to it, so no code change was needed)

## [0.9.0] - 2026-03-25

### Added
- DDI Reference tool: `check_drug_interactions` — multi-drug interaction check using FDA label text + RxNorm enrichment
- Total tools increased from 55 to 56

## [0.8.0] - 2026-03-24

### Added
- UCUM tools: `ucum_get`, `ucum_search`, `ucum_validate`, `ucum_convert` (NLM/Regenstrief)
- RxClass tools: `rxclass_get`, `rxclass_search`, `rxclass_members` (NLM MED-RT)
- HCPCS tools: `hcpcs_get`, `hcpcs_modifier_get`, `hcpcs_search` (CMS)
- MS-DRG tools: `msdrg_get`, `msdrg_search` (CMS)
- POS tool: `pos_get` (CMS)
- J-Code tools: `jcode_by_hcpcs`, `jcode_by_ndc` (CMS)
- Total tools increased from 46 to 55

## [0.7.0] - 2026-03-18

### Added
- dm+d (UK Dictionary of Medicines and Devices) tools: `dmd_get`, `dmd_search` (NHS England / NHSBSA, OGL v3.0)
- Total tools increased from 44 to 46

## [0.6.0] - 2026-03-17

### Added
- HCC risk adjustment tools: `hcc_get`, `hcc_reverse`, `hcc_search` (CMS ICD-10 to HCC crosswalk, models V21/V22/V24/V28)
- OPCS-4 procedure tools: `opcs4_get`, `opcs4_search` (UK NHS procedure classification, OGL v3.0)
- Total tools increased from 39 to 44

## [0.5.0] - 2026-03-10

### Added
- 8 batch lookup tools: `ndc_batch`, `npi_batch`, `icd10_batch`, `rxnorm_batch`, `loinc_batch`, `cvx_batch`, `mvx_batch`, `fda_label_batch`
- Total tools increased from 31 to 39

## [0.2.3] - 2026-03-03

### Added
- Fetch timeout with `AbortSignal.timeout()` (default 30s, configurable via `McpServerConfig.timeout`)
- Rate-limit retry tests: successful retry, Retry-After header, max retries, non-retryable errors, timeout abort
- `release.sh` now auto-syncs `src/version.ts` with `package.json` version

### Fixed
- `src/version.ts` now matches `package.json` (was stuck at 0.2.0 since v0.2.1)

## [0.2.2] - 2026-02-28

### Fixed
- Corrected `server.json` schema for MCP registry compliance

### Added
- MCP registry metadata (`server.json`)

## [0.2.1] - 2026-02-25

### Changed
- Migrated repository URLs from GitHub to GitLab

## [0.2.0] - 2026-02-23

### Added
- Claims Intelligence tools: `ncci_validate`, `mue_lookup`, `pfs_lookup`, `coverage_check`
- SNOMED CT tools: `snomed_get`, `snomed_search`, `snomed_mappings`
- Connectivity tool: `npi_connectivity`
- `--version` / `-v` and `--help` / `-h` CLI flags
- Single retry on HTTP 429 with `Retry-After` header parsing
- Monotonically incrementing request IDs (replaces `Date.now()`)
- `VERSION` export from package entry point
- Behavioral test suite for server message handling
- Client test suite with mocked fetch
- Node.js 18/20/22 CI test matrix
- Data Sources & Licensing section in README
- This changelog

### Fixed
- Deduplicated MCP error codes (was defined in both `server.ts` and `types.ts`)
- Server version now tracks package version via `version.ts`
- Debug mode API key logging capped to 10 characters (was 15)

### Changed
- Total available tools: 20 → 28

## [0.1.7] - 2026-02-21

### Added
- Initial public release
- 20 MCP tools (NDC, NPI, RxNorm, LOINC, ICD-10, CVX, MVX, FDA Labels)
- Claude Desktop integration via stdio transport
- Debug mode via `FHIRFLY_DEBUG` environment variable

[0.9.0]: https://github.com/FHIRfly-io/fhirfly-mcp-server/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/FHIRfly-io/fhirfly-mcp-server/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/FHIRfly-io/fhirfly-mcp-server/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/FHIRfly-io/fhirfly-mcp-server/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/FHIRfly-io/fhirfly-mcp-server/compare/v0.2.3...v0.5.0
[0.2.3]: https://gitlab.com/fhirfly-io/fhirfly-mcp-server/-/compare/v0.2.2...v0.2.3
[0.2.2]: https://gitlab.com/fhirfly-io/fhirfly-mcp-server/-/compare/v0.2.1...v0.2.2
[0.2.1]: https://gitlab.com/fhirfly-io/fhirfly-mcp-server/-/compare/v0.2.0...v0.2.1
[0.2.0]: https://gitlab.com/fhirfly-io/fhirfly-mcp-server/-/compare/v0.1.7...v0.2.0
[0.1.7]: https://gitlab.com/fhirfly-io/fhirfly-mcp-server/-/releases/v0.1.7
