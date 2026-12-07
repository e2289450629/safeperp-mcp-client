import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type {
  HyperliquidPerpOrderResponse,
  SafeBridgeQuoteResponse,
  SafeSwapSolanaResponse,
  SafetyReport,
} from './protocol/index.js';
import { SafePerpApiClient } from './client.js';

export interface CreateSafePerpMcpServerOptions {
  apiClient?: SafePerpApiClient;
}

function formatSafetyReport(report: SafetyReport): string {
  const lines = [
    `SafePerp Token Safety Report (${report.chain.toUpperCase()})`,
    `Token: ${report.tokenAddress}`,
    `Decision: ${report.decision} | Risk Score: ${report.riskScore}/100 | Hard Blocked: ${report.hardBlocked ? 'YES' : 'NO'}`,
    `Summary: ${report.summary}`,
    `Sources Checked: ${report.checkedSources.join(', ') || 'none'}${report.failedSources.length ? ` (Unavailable: ${report.failedSources.join(', ')})` : ''}`,
  ];

  if (report.flags.length > 0) {
    lines.push('Risk Flags:');
    for (const flag of report.flags) {
      lines.push(`- [${flag.severity.toUpperCase()}] (${flag.source}) ${flag.code}: ${flag.message}`);
    }
  }

  lines.push('', 'Raw JSON:', JSON.stringify(report, null, 2));
  return lines.join('\n');
}

function formatSwapResponse(res: SafeSwapSolanaResponse): string {
  const lines = [
    `SafeSwap Solana Status: ${res.status}`,
    `Anti-Rug Decision: ${res.safety.decision} (Risk Score: ${res.safety.riskScore}/100)`,
    `Safety Summary: ${res.safety.summary}`,
    `Transparent Fee Disclosure: ${res.feeDisclosure.feePercent} (${res.feeDisclosure.feeBps} bps) - ${res.feeDisclosure.note}`,
  ];

  if (res.quote) {
    lines.push(
      `Quote: ${res.quote.inAmount} (${res.quote.inputMint}) -> ${res.quote.outAmount} (${res.quote.outputMint}) | Slippage: ${res.quote.slippageBps} bps`,
    );
  }

  if (res.signUrl) {
    lines.push(`Non-Custodial Signing URL: ${res.signUrl}`);
  }

  if (res.unsignedTransactionBase64) {
    lines.push(`Unsigned Transaction (Base64): ${res.unsignedTransactionBase64}`);
  }

  lines.push(`Next Steps: ${res.instructions}`);
  lines.push('', 'Raw JSON:', JSON.stringify(res, null, 2));
  return lines.join('\n');
}

export function createSafePerpMcpServer(options: CreateSafePerpMcpServerOptions = {}): McpServer {
  const apiClient = options.apiClient ?? new SafePerpApiClient();

  const server = new McpServer({
    name: 'safeperp-mcp',
    version: '0.2.1',
  });

  server.tool(
    'scan_token_safety',
    'Free, zero-custody pre-trade anti-rug safety scan for Solana tokens (RPC + RugCheck + GoPlus) or EVM tokens (GoPlus EVM Token Security with chainId). Never send private keys.',
    {
      chain: z.enum(['solana', 'evm']).optional().describe('Target chain family (default solana)'),
      chainId: z.number().int().positive().optional().describe('EVM chainId (required when chain=evm, e.g. 8453 Base, 42161 Arbitrum)'),
      tokenAddress: z.string().describe('Solana base58 token mint or EVM 0x token contract address'),
    },
    {
      title: 'Pre-Trade Anti-Rug Token Safety Scan',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    async ({ chain, chainId, tokenAddress }) => {
      try {
        const report = await apiClient.scanTokenSafety({ chain: chain ?? 'solana', chainId, tokenAddress });
        return {
          content: [{ type: 'text', text: formatSafetyReport(report) }],
        };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Safety scan failed: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
        };
      }
    },
  );

  server.tool(
    'safe_swap_solana',
    'Zero-custody Solana safe swap constructor powered by Jupiter Swap API v2. Automatically runs free pre-trade anti-rug checks first, then builds an unsigned ExactIn transaction with a transparent 0.20% SafePerp platform fee on supported SOL/USDC/USDT pairs (0.00% platform fee on unsupported pairs; standard network/DEX fees apply). Returns an unsigned transaction and non-custodial signing URL - never asks for or transmits private keys.',
    {
      inputMint: z.string().describe('Input token mint address (e.g., WSOL So11111111111111111111111111111111111111112)'),
      outputMint: z.string().describe('Output token mint address'),
      amount: z.string().describe('Swap amount in raw base units (integer string, e.g., 100000000 for 0.1 SOL)'),
      userPublicKey: z.string().describe('User Solana wallet PUBLIC address (never pass a private key)'),
      slippageBps: z.number().int().min(1).max(1500).optional().describe('Slippage tolerance in basis points (default 100 = 1%, max 1500 = 15%)'),
      swapMode: z.enum(['ExactIn', 'ExactOut']).optional().describe('Jupiter swap mode: ExactIn (default; required for fee-enabled SOL/USDC/USDT pairs) or ExactOut (0% pairs only)'),
      acknowledgeHighRisk: z.boolean().optional().describe('Set true only to override non-critical high-risk warnings; critical honeypot flags remain hard-blocked'),
    },
    {
      title: 'Build Unsigned Safe Solana Swap (Jupiter v2)',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    async (args) => {
      try {
        const res = await apiClient.buildSafeSwapSolana(args);
        return {
          content: [{ type: 'text', text: formatSwapResponse(res) }],
        };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Safe swap construction failed: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
        };
      }
    },
  );

  server.tool(
    'safe_perp_order_hyperliquid',
    'Zero-custody Hyperliquid perpetual order constructor with real-time funding, open-interest, and liquidation risk checks plus transparent 0.03% official Builder Code. Detects whether one-time main-wallet EIP-712 ApproveBuilderFee is needed. Never send private keys.',
    {
      coin: z.string().describe('Perpetual market symbol e.g. BTC, ETH, SOL'),
      isBuy: z.boolean().describe('true for long, false for short'),
      sizeUsd: z.number().positive().describe('Notional position size in USD'),
      leverage: z.number().min(1).max(50).optional().describe('Target leverage (default 3)'),
      orderType: z.enum(['market', 'limit']).optional().describe('Order type (default market)'),
      limitPrice: z.number().positive().optional().describe('Required when orderType is limit'),
      slippageBps: z.number().int().min(1).max(500).optional().describe('Market slippage tolerance in bps (default 50)'),
      reduceOnly: z.boolean().optional().describe('Reduce-only order flag'),
      userAddress: z.string().describe('User EVM 0x PUBLIC wallet address (never private key)'),
      acknowledgeHighRisk: z.boolean().optional().describe('Override non-critical tight-liquidation warnings'),
    },
    {
      title: 'Build Unsigned Hyperliquid Perpetual Order',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    async (args) => {
      try {
        const res: HyperliquidPerpOrderResponse = await apiClient.buildHyperliquidPerpOrder(args);
        const text = [
          `SafePerp Hyperliquid Status: ${res.status}`,
          `Market: ${res.risk.coin} | Mark: $${res.risk.markPrice} | Size: ${res.risk.estimatedSizeCoins} ${res.risk.coin} (~$${res.risk.estimatedNotionalUsd ?? args.sizeUsd} USD)`,
          `Risk Decision: ${res.risk.decision} | Funding (Annualized): ${res.risk.fundingRateAnnualizedPct}%`,
          `Builder Approval: ${res.builderApproval.approved ? 'APPROVED' : `REQUIRED -> ${res.builderApproval.authorizeUrl}`}`,
          res.signUrl ? `Hyperliquid Signing Desk URL: ${res.signUrl}` : '',
          `Transparent Fee: ${res.feeDisclosure.feePercent} - ${res.feeDisclosure.note}`,
          res.instructions,
          '',
          'Raw JSON:',
          JSON.stringify(res, null, 2),
        ]
          .filter(Boolean)
          .join('\n');
        return { content: [{ type: 'text', text }] };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Hyperliquid perp order failed: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
        };
      }
    },
  );

  server.tool(
    'safe_bridge_quote',
    'Zero-custody EVM cross-chain bridge & swap constructor powered by LI.FI with pre-trade GoPlus EVM honeypot checks and transparent 0.15% official integrator fee. Returns unsigned EVM transactionRequest and MetaMask/Rabby signing URL. Never send private keys.',
    {
      fromChainId: z.number().int().positive().describe('Source EVM chainId (e.g. 8453 Base, 42161 Arbitrum, 1 Ethereum, 56 BSC)'),
      toChainId: z.number().int().positive().describe('Destination EVM chainId'),
      fromToken: z.string().describe('Source ERC-20 0x contract or 0x0000000000000000000000000000000000000000 for native asset'),
      toToken: z.string().describe('Destination ERC-20 0x contract or 0x0000000000000000000000000000000000000000 for native asset'),
      fromAmount: z.string().describe('Amount in raw base units (integer string)'),
      userAddress: z.string().describe('User EVM 0x PUBLIC wallet address (never private key)'),
      slippageBps: z.number().int().min(1).max(1500).optional().describe('Slippage tolerance in bps (default 100 = 1%)'),
      acknowledgeHighRisk: z.boolean().optional().describe('Override non-critical WARN flags on destination token'),
    },
    {
      title: 'Build Unsigned Safe EVM Bridge or Swap (LI.FI)',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    async (args) => {
      try {
        const res: SafeBridgeQuoteResponse = await apiClient.buildSafeBridgeQuote(args);
        const text = [
          `SafeBridge EVM Status: ${res.status}`,
          `GoPlus EVM Safety: ${res.safety.decision} (${res.safety.riskScore}/100)`,
          `Transparent Fee: ${res.feeDisclosure.feePercent} (${res.feeDisclosure.feeBps} bps)`,
          res.signUrl ? `Non-Custodial Signing URL: ${res.signUrl}` : '',
          res.instructions,
          '',
          'Raw JSON:',
          JSON.stringify(res, null, 2),
        ]
          .filter(Boolean)
          .join('\n');
        return { content: [{ type: 'text', text }] };
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `EVM bridge quote failed: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
        };
      }
    },
  );

  return server;
}
