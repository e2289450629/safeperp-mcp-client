# Dovafy SafePerp / SafeSwap MCP Server (`safeperp-mcp`)

[![npm version](https://img.shields.io/npm/v/safeperp-mcp?color=0E7C5B)](https://www.npmjs.com/package/safeperp-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-0E7C5B.svg)](./LICENSE)
[![Glama MCP](https://img.shields.io/badge/Glama-Grade%20A-0E7C5B.svg)](https://glama.ai/mcp/connectors/com.dovafy.safeperp/safeperp-mcp)
[![Zero Custody](https://img.shields.io/badge/Custody-100%25%20Zero%20Private%20Keys-18212F.svg)](./SECURITY.md)

**Open-source stdio MCP server (`McpServer` + `StdioServerTransport`) giving Claude, Cursor, Claude Code, and OpenClaw safe, pre-trade anti-rug execution across Solana, EVM bridges, and Hyperliquid perpetuals without ever exposing private keys.**

![Dovafy SafePerp MCP Overview](https://safeperp.dovafy.com/assets/og-card.svg)

- **Live Web Workbench:** [safeperp.dovafy.com](https://safeperp.dovafy.com)
- **Remote Streamable HTTP MCP (Zero Install):** `https://safeperp.dovafy.com/mcp`
- **Live Token Anti-Rug Audits:** [safeperp.dovafy.com/check](https://safeperp.dovafy.com/check)
- **Setup & Fee Guides:** [safeperp.dovafy.com/guides](https://safeperp.dovafy.com/guides)

---

## Why Use SafePerp MCP?

Most crypto trading bots charge **1.00% per swap** (2.00% round-trip) and require depositing funds into server-hosted hot wallets. Giving an AI agent raw private keys adds prompt-injection and hallucinated-address risk on top.

SafePerp separates **pre-trade security auditing & route construction** from **wallet signing**:

| Capability | Typical Custodial Telegram Bots | Dovafy SafePerp MCP |
| :--- | :--- | :--- |
| **Private Key Custody** | Server-hosted hot wallets | **100% Zero Custody** (unsigned tx signed locally in Phantom, Solflare, Backpack, MetaMask, or Rabby) |
| **Pre-Trade Rug Firewall** | Manual or warning-only | **Free (0.00%)** parallel RPC + RugCheck + GoPlus hard block on buy-side traps |
| **Solana Swap Fee** | `1.00%` (100 bps) | **`0.20%` (20 bps)** via official Jupiter Swap API v2 (`0.00%` on non-SOL/USDC/USDT pairs) |
| **EVM Bridge & Swap Fee** | Variable / custodial | **`0.15%` (15 bps)** via official LI.FI Integrator Fee across ETH, Base, Arbitrum, BSC, OP, Polygon |
| **Hyperliquid Perp Fee** | Custodial copy/bot markups | **`0.03%`** via official EIP-712 Builder Code (gasless, revocable to `0%` anytime) |
| **Escape-Sell Protection** | N/A | Hard-blocks toxic buys while keeping sells back into SOL/USDC/USDT unblocked with warnings |

*(Standard blockchain gas and underlying DEX/bridge/L1 protocol fees still apply on-chain. No accounts, no subscriptions, and no API keys required.)*

---

## Quick Start (30 Seconds)

### Option 1: Claude Desktop (Local Stdio via `npx`)

Add to your `claude_desktop_config.json` (requires Node.js 20+):

```json
{
  "mcpServers": {
    "safeperp": {
      "command": "npx",
      "args": ["-y", "safeperp-mcp"],
      "env": {
        "SAFEPERP_API_URL": "https://safeperp.dovafy.com"
      }
    }
  }
}
```

### Option 2: Cursor (Zero-Install Remote Streamable HTTP)

Add to `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "safeperp": {
      "url": "https://safeperp.dovafy.com/mcp"
    }
  }
}
```

### Option 3: Claude Code CLI

```bash
claude mcp add --transport http safeperp https://safeperp.dovafy.com/mcp
```

Or using local stdio transport:

```bash
claude mcp add safeperp -- npx -y safeperp-mcp
```

### Option 4: Windsurf / Cline / OpenClaw / Custom Streamable HTTP Clients

```json
{
  "mcpServers": {
    "safeperp": {
      "type": "http",
      "url": "https://safeperp.dovafy.com/mcp"
    }
  }
}
```

---

## Example Prompts to Try Immediately

1. **Solana Anti-Rug Scan + Safe Swap:**
   > Check if Solana token `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` is safe, and if it passes, build an unsigned 0.1 SOL swap for my public wallet `<YOUR_SOL_ADDRESS>`.

2. **Hyperliquid Perp Risk Check + Builder Order:**
   > Check BTC perpetual funding rate, open interest, liquidation buffer, and Builder Code status for a $250 3x long on Hyperliquid for my wallet `<YOUR_0X_ADDRESS>`.

3. **EVM Cross-Chain Safe Bridge (LI.FI + GoPlus):**
   > Verify Base USDC safety with GoPlus and build an unsigned LI.FI quote to bridge 25 USDC from Arbitrum (42161) to Base (8453) for `<YOUR_0X_ADDRESS>`.

4. **Free Pre-Trade Token Audit Only:**
   > Run a free rug-pull check on Solana mint `<PASTE_MINT_OR_CA>` and explain any freeze authority, Token-2022 permanent delegate, transfer fee, liquidity, or top-10 holder risks.

---

## Available MCP Tools (4 Read-Only / Unsigned-Builder Tools)

All 4 tools declare MCP `2025-03-26` annotations (`readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: true`) because they never sign or move funds on your behalf:

| Tool | Protocol | Fee | What It Does |
| :--- | :--- | :--- | :--- |
| `scan_token_safety` | Solana RPC + RugCheck + GoPlus + DexScreener | `0.00%` | Parallel anti-rug check for Solana (`freezeAuthority`, Token-2022 `PermanentDelegate`, `DefaultAccountState`, dual-epoch transfer tax) and EVM honeypot/tax checks |
| `safe_swap_solana` | Jupiter Swap API v2 | `0.20%` | Runs anti-rug checks first, then builds an unsigned v0 transaction + strict-CSP `/sign/{id}` Phantom/Solflare signing receipt |
| `safe_perp_order_hyperliquid` | Hyperliquid Builder Codes | `0.03%` | Checks funding, mark/oracle spread, account leverage & existing positions, then returns an unsigned L1 order + browser signing desk `/order/hyperliquid/{id}` |
| `safe_bridge_quote` | LI.FI + GoPlus EVM | `0.15%` | Audits destination EVM token first, then constructs an unsigned cross-chain/same-chain route + MetaMask/Rabby `/sign/{id}` receipt |

---

## Verifiable Zero-Custody MCP Server Architecture

This repository is the MIT-licensed open-source **stdio MCP server** (`src/server.ts` + `src/cli.ts`, built with `@modelcontextprotocol/sdk`'s `McpServer` and `StdioServerTransport`) that connects local MCP hosts to the zero-custody SafePerp API (`https://safeperp.dovafy.com`). No API keys or environment variables are required to start the server or inspect its tools. You can verify the local private-key leak guard directly in [`src/protocol/zero-custody.ts`](./src/protocol/zero-custody.ts):

- Recursively inspects every outgoing payload before any network call and throws `ZeroCustodyViolationError` if private keys, seed phrases, 64-hex EVM secrets, or 64-byte Solana secret arrays appear.
- All signing receipts (`/sign/{id}`, `/order/hyperliquid/{id}`, `/authorize/hyperliquid`) enforce zero `unsafe-inline` Content-Security-Policy and local wallet confirmation.
- Read [`SECURITY.md`](./SECURITY.md) for the full security boundary.

### Build & Run Locally (Node.js 20+ or Docker)

```bash
npm install
npm run build
npm start
```

Or run the containerized stdio MCP server via Docker:

```bash
docker build -t safeperp-mcp .
docker run -i --rm safeperp-mcp
```

---

## Technical Guides & Agent Discovery

- [Claude & Cursor Zero-Custody Solana MCP Setup](https://safeperp.dovafy.com/guides/claude-solana-mcp)
- [1.00% Telegram Bot Fees vs 0.20% SafeSwap Comparison](https://safeperp.dovafy.com/guides/telegram-bot-fees-vs-safeswap)
- [Solana Token-2022 & Freeze Authority Rug Check Guide](https://safeperp.dovafy.com/guides/solana-token-2022-rug-check)
- [Hyperliquid MCP & Official Builder Code Guide](https://safeperp.dovafy.com/guides/hyperliquid-mcp-agent)
- Machine-readable manifests: [llms.txt](https://safeperp.dovafy.com/llms.txt) | [OpenAPI 3.1](https://safeperp.dovafy.com/openapi.json) | [MCP Manifest](https://safeperp.dovafy.com/.well-known/mcp.json) | [A2A Agent Card](https://safeperp.dovafy.com/.well-known/agent.json)
- Legal: [Terms of Service](https://safeperp.dovafy.com/terms) | [Privacy Policy](https://safeperp.dovafy.com/privacy)

> Non-custodial software only; not financial advice. Always inspect transaction details inside your wallet before signing.
