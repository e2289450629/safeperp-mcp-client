import {
  DEFAULT_PUBLIC_BASE_URL,
  HyperliquidPerpOrderResponseSchema,
  SafeBridgeQuoteResponseSchema,
  SafeSwapSolanaResponseSchema,
  SafetyReportSchema,
  assertNoSensitiveKeyFields,
  type HyperliquidPerpOrderRequest,
  type HyperliquidPerpOrderResponse,
  type SafeBridgeQuoteRequest,
  type SafeBridgeQuoteResponse,
  type SafeSwapSolanaRequest,
  type SafeSwapSolanaResponse,
  type SafetyReport,
  type ScanTokenRequest,
} from './protocol/index.js';

export interface SafePerpApiClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export class SafePerpApiError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.name = 'SafePerpApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class SafePerpApiClient {
  public readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: SafePerpApiClientOptions = {}) {
    const rawUrl = options.baseUrl ?? process.env.SAFEPERP_API_URL ?? DEFAULT_PUBLIC_BASE_URL;
    this.baseUrl = rawUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey ?? process.env.SAFEPERP_API_KEY;
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 22_000;
  }

  private async postJson<T>(path: string, payload: unknown): Promise<T> {
    // Client-side defense in depth: never let private keys or seed phrases leave the local machine
    assertNoSensitiveKeyFields(payload);

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
    };
    if (this.apiKey) {
      headers['x-safeperp-key'] = this.apiKey;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let res: Response;
    try {
      res = await this.fetchFn(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      throw new SafePerpApiError(
        `Unable to reach SafePerp API (${this.baseUrl}): ${err instanceof Error ? err.message : 'network error'}`,
        503,
        'NETWORK_ERROR',
      );
    } finally {
      clearTimeout(timer);
    }

    const rawText = await res.text();
    let parsed: unknown;
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new SafePerpApiError(
        `Unexpected non-JSON response from SafePerp API (HTTP ${res.status})`,
        res.status,
      );
    }

    if (!res.ok) {
      const errObj = parsed as {
        error?: string;
        code?: string;
        retryable?: boolean;
        details?: { fieldErrors?: Record<string, string[]> };
      };
      const parts: string[] = [
        `${errObj.error ?? `SafePerp API returned HTTP ${res.status}`}${errObj.code ? ` [${errObj.code}]` : ''}`,
      ];
      if (errObj.details?.fieldErrors) {
        const fieldLines = Object.entries(errObj.details.fieldErrors)
          .filter(([, msgs]) => Array.isArray(msgs) && msgs.length > 0)
          .map(([field, msgs]) => `${field}: ${msgs.join('; ')}`);
        if (fieldLines.length > 0) {
          parts.push(`Fields: ${fieldLines.join(' | ')}`);
          parts.push('Examples: 0.1 SOL => "100000000", 10 USDC => "10000000", 0.50% slippage => 50 bps.');
        }
      }
      if (res.status === 429 || errObj.retryable) {
        parts.push('Rate limited upstream: wait a few seconds and retry with the same arguments.');
      }
      throw new SafePerpApiError(parts.join(' '), res.status, errObj.code);
    }

    return parsed as T;
  }

  async scanTokenSafety(
    input: Partial<Pick<ScanTokenRequest, 'chain' | 'chainId'>> & Pick<ScanTokenRequest, 'tokenAddress'>,
  ): Promise<SafetyReport> {
    const raw = await this.postJson<unknown>('/api/v1/safety/scan', {
      chain: input.chain ?? 'solana',
      ...(input.chainId ? { chainId: input.chainId } : {}),
      tokenAddress: input.tokenAddress,
    });
    return SafetyReportSchema.parse(raw);
  }

  async buildSafeSwapSolana(
    input: Omit<SafeSwapSolanaRequest, 'slippageBps' | 'swapMode' | 'acknowledgeHighRisk'> & {
      slippageBps?: number;
      swapMode?: 'ExactIn' | 'ExactOut';
      acknowledgeHighRisk?: boolean;
    },
  ): Promise<SafeSwapSolanaResponse> {
    const raw = await this.postJson<unknown>('/api/v1/solana/swap', input);
    return SafeSwapSolanaResponseSchema.parse(raw);
  }

  async buildHyperliquidPerpOrder(
    input: Partial<Pick<HyperliquidPerpOrderRequest, 'leverage' | 'orderType' | 'limitPrice' | 'slippageBps' | 'reduceOnly' | 'acknowledgeHighRisk'>> &
      Pick<HyperliquidPerpOrderRequest, 'coin' | 'isBuy' | 'sizeUsd' | 'userAddress'>,
  ): Promise<HyperliquidPerpOrderResponse> {
    const raw = await this.postJson<unknown>('/api/v1/hyperliquid/perp-order', input);
    return HyperliquidPerpOrderResponseSchema.parse(raw);
  }

  async buildSafeBridgeQuote(
    input: Partial<Pick<SafeBridgeQuoteRequest, 'slippageBps' | 'acknowledgeHighRisk'>> &
      Pick<SafeBridgeQuoteRequest, 'fromChainId' | 'toChainId' | 'fromToken' | 'toToken' | 'fromAmount' | 'userAddress'>,
  ): Promise<SafeBridgeQuoteResponse> {
    const raw = await this.postJson<unknown>('/api/v1/evm/bridge-quote', input);
    return SafeBridgeQuoteResponseSchema.parse(raw);
  }
}
