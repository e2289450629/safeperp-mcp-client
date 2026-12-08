# Security Policy - safeperp-mcp

## 100% Zero-Custody Architecture

This repository contains the open-source stdio MCP server (`McpServer` + `StdioServerTransport`) for **Dovafy SafePerp / SafeSwap MCP** (`https://safeperp.dovafy.com`).

- **Zero Private Keys**: Neither this MCP server nor the hosted SafePerp API ever requests, stores, or transmits wallet private keys, recovery phrases, or 64-byte secret arrays.
- **Local Pre-Flight Guard**: `src/protocol/zero-custody.ts` inspects every outgoing request recursively before any network call is made and immediately throws `ZeroCustodyViolationError` if sensitive key material is detected.
- **Unsigned Transactions Only**: All swap, bridge, and perp order builders return unsigned payloads signed strictly inside your local wallet (Phantom, Solflare, Backpack, MetaMask, or Rabby).

## Reporting a Vulnerability

Please open a private security advisory on this GitHub repository or report via `https://dovafy.com`. Never include real private keys or seed phrases in issue reports.
