# safeperp-mcp

Zero-custody, anti-rug-pull Web3 execution MCP plugin by **Dovafy** (`https://safeperp.dovafy.com`).

## Security & Transparent Official Protocol Fees

- **100% Zero Custody / Zero Private Keys**: This thin-shell MCP client never asks for, stores, or transmits your private key or seed phrase. Every transaction is returned unsigned and signed strictly inside your own wallet (Phantom, Solflare, Backpack, MetaMask, or Rabby).
- **Pre-Trade Anti-Rug Protection (Free)**:
  - **Solana**: Parallel checks across mainnet RPC (mint/freeze authorities, Token-2022 PermanentDelegate, transfer taxes), RugCheck v1, and GoPlus.
  - **EVM**: GoPlus EVM Token Security checks across Ethereum, Base, Arbitrum, BNB Chain, Optimism, and Polygon.
- **Disclosed Native Protocol Fees** (5x cheaper than typical 1.00% custodial Telegram bots):
  - Token Safety Scans (`scan_token_safety`): `0.00%` (Free)
  - Solana Swaps (`safe_swap_solana`, Jupiter Swap API v2): `0.20%` (`20 bps`) on SOL/USDC/USDT pairs (`0.00%` on other pairs)
  - Hyperliquid Perps (`safe_perp_order_hyperliquid`, Official Builder Code): `0.03%` after one-time gasless EIP-712 approval
  - EVM Cross-Chain & Swap (`safe_bridge_quote`, LI.FI Integrator Fee): `0.15%` (`15 bps`)

## Available MCP Tools

1. `scan_token_safety` - Free Solana & EVM anti-rug token security check.
2. `safe_swap_solana` - Anti-rug scan + unsigned Jupiter Swap API v2 swap & local signing URL.
3. `safe_perp_order_hyperliquid` - Real-time Hyperliquid funding/liquidation check + unsigned L1 order with official Builder Code.
4. `safe_bridge_quote` - GoPlus EVM anti-rug check + unsigned LI.FI cross-chain/swap route & MetaMask/Rabby signing URL.

## Quick Start (Claude Desktop / Cursor / OpenClaw)

### Option A: Local stdio (`npx`)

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

### Option B: Remote Streamable HTTP MCP (Zero Install)

Connect directly to `https://safeperp.dovafy.com/mcp`.

## Legal & Zero-Custody Disclosures

- Terms of Service: `https://safeperp.dovafy.com/terms`
- Privacy Policy: `https://safeperp.dovafy.com/privacy`
- Machine-Readable Manifests: `https://safeperp.dovafy.com/.well-known/mcp.json` | `https://safeperp.dovafy.com/llms.txt`

> Non-custodial software only; not financial advice. Always verify transaction details inside your wallet before signing.
