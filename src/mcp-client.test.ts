import { describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { SOLANA_MINTS, ZeroCustodyViolationError } from './protocol/index.js';
import { SafePerpApiClient } from './client.js';
import { createSafePerpMcpServer } from './server.js';

const CLEAN_MEME = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const USER_PUBKEY = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';

describe('SafePerpApiClient thin-shell HTTP client', () => {
  it('defaults to https://safeperp.dovafy.com', () => {
    const client = new SafePerpApiClient();
    expect(client.baseUrl).toBe('https://safeperp.dovafy.com');
  });

  it('refuses locally to transmit any payload containing a privateKey before fetch is called', async () => {
    const fetchFn = vi.fn();
    const client = new SafePerpApiClient({ fetchFn });

    await expect(
      client.buildSafeSwapSolana({
        inputMint: SOLANA_MINTS.WSOL,
        outputMint: CLEAN_MEME,
        amount: '100000000',
        userPublicKey: USER_PUBKEY,
        // @ts-expect-error testing runtime zero-custody defense
        privateKey: '0xsecret',
      }),
    ).rejects.toThrow(ZeroCustodyViolationError);

    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('safeperp-mcp MCP server protocol integration', () => {
  async function connectTestServer(fetchFn: typeof fetch) {
    const apiClient = new SafePerpApiClient({
      baseUrl: 'https://safeperp.dovafy.com',
      fetchFn,
    });
    const server = createSafePerpMcpServer({ apiClient });
    const client = new Client({ name: 'test-client', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);

    return {
      client,
      close: async () => {
        await client.close();
        await server.close();
      },
    };
  }

  it('lists scan_token_safety and safe_swap_solana tools with fee & zero-custody disclosures', async () => {
    const { client, close } = await connectTestServer(vi.fn());
    try {
      const { tools } = await client.listTools();
      const names = tools.map((t) => t.name);
      expect(names).toEqual(expect.arrayContaining(['scan_token_safety', 'safe_swap_solana']));

      const swapTool = tools.find((t) => t.name === 'safe_swap_solana');
      expect(swapTool?.description?.toLowerCase()).toContain('zero-custody');
      expect(swapTool?.description).toContain('0.20%');
    } finally {
      await close();
    }
  });

  it('invokes scan_token_safety and returns formatted anti-rug report', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(
        JSON.stringify({
          chain: 'solana',
          tokenAddress: CLEAN_MEME,
          decision: 'PASS',
          riskScore: 4,
          hardBlocked: false,
          partialScan: false,
          cached: false,
          checkedSources: ['solana_rpc', 'rugcheck', 'goplus'],
          failedSources: [],
          flags: [],
          summary: 'Token passed multi-source anti-rug checks (risk score 4/100).',
          checkedAt: '2026-12-04T00:00:00.000Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const { client, close } = await connectTestServer(fetchFn);
    try {
      const result = await client.callTool({
        name: 'scan_token_safety',
        arguments: { tokenAddress: CLEAN_MEME },
      });

      expect(result.isError).toBeFalsy();
      const text = (result.content as Array<{ type: string; text: string }>)[0]?.text ?? '';
      expect(text).toContain('PASS');
      expect(text).toContain('4/100');
    } finally {
      await close();
    }
  });

  it('invokes safe_swap_solana and returns unsigned tx, signing URL, and transparent fee disclosure', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(
        JSON.stringify({
          status: 'READY_TO_SIGN',
          safety: {
            chain: 'solana',
            tokenAddress: CLEAN_MEME,
            decision: 'PASS',
            riskScore: 4,
            hardBlocked: false,
            partialScan: false,
            cached: false,
            checkedSources: ['solana_rpc', 'rugcheck'],
            failedSources: [],
            flags: [],
            summary: 'Token passed multi-source anti-rug checks (risk score 4/100).',
            checkedAt: '2026-12-04T00:00:00.000Z',
          },
          feeDisclosure: {
            protocol: 'jupiter_v2',
            feeBps: 20,
            feePercent: '0.20%',
            feeMint: SOLANA_MINTS.WSOL,
            feeAccount: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
            feeApplied: true,
            note: 'Transparent 0.20% Jupiter official platform fee.',
          },
          quote: {
            inputMint: SOLANA_MINTS.WSOL,
            outputMint: CLEAN_MEME,
            inAmount: '100000000',
            outAmount: '5500000000',
            otherAmountThreshold: '5445000000',
            priceImpactPct: '0.08',
            slippageBps: 100,
            swapMode: 'ExactIn',
            routeLabels: ['Whirlpool'],
          },
          unsignedTransactionBase64: 'UNSIGNED_TX_BASE64',
          signSessionId: 'sess-123',
          signUrl: 'https://safeperp.dovafy.com/sign/sess-123',
          instructions: 'Sign locally or open the Web signing URL.',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const { client, close } = await connectTestServer(fetchFn);
    try {
      const result = await client.callTool({
        name: 'safe_swap_solana',
        arguments: {
          inputMint: SOLANA_MINTS.WSOL,
          outputMint: CLEAN_MEME,
          amount: '100000000',
          userPublicKey: USER_PUBKEY,
        },
      });

      expect(result.isError).toBeFalsy();
      const text = (result.content as Array<{ type: string; text: string }>)[0]?.text ?? '';
      expect(text).toContain('READY_TO_SIGN');
      expect(text).toContain('0.20%');
      expect(text).toContain('https://safeperp.dovafy.com/sign/sess-123');
      expect(text).toContain('UNSIGNED_TX_BASE64');
    } finally {
      await close();
    }
  });

  it('returns graceful MCP tool error when backend responds with HTTP 503', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(JSON.stringify({ error: 'Solana channel paused', code: 'CHANNEL_PAUSED' }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const { client, close } = await connectTestServer(fetchFn);
    try {
      const result = await client.callTool({
        name: 'safe_swap_solana',
        arguments: {
          inputMint: SOLANA_MINTS.WSOL,
          outputMint: CLEAN_MEME,
          amount: '100000000',
          userPublicKey: USER_PUBKEY,
        },
      });

      expect(result.isError).toBe(true);
      const text = (result.content as Array<{ type: string; text: string }>)[0]?.text ?? '';
      expect(text).toContain('Solana channel paused');
    } finally {
      await close();
    }
  });
});
