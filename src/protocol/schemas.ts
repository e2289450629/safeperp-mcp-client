import { z } from 'zod';
import { isValidEvmAddress, isValidSolanaAddress } from './zero-custody.js';

export const SolanaAddressSchema = z
  .string()
  .trim()
  .refine(isValidSolanaAddress, { message: 'Invalid Solana base58 public address' });

export const EvmAddressSchema = z
  .string()
  .trim()
  .refine(isValidEvmAddress, { message: 'Invalid EVM 0x public address' });

export const RiskLevelSchema = z.enum(['PASS', 'WARN', 'BLOCK']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const RiskFlagSeveritySchema = z.enum(['info', 'warn', 'danger', 'critical']);
export type RiskFlagSeverity = z.infer<typeof RiskFlagSeveritySchema>;

export const RiskFlagSchema = z.object({
  code: z.string(),
  severity: RiskFlagSeveritySchema,
  source: z.enum(['solana_rpc', 'rugcheck', 'goplus', 'solguard', 'policy']),
  message: z.string(),
});
export type RiskFlag = z.infer<typeof RiskFlagSchema>;

export const TokenMarketMetricsSchema = z.object({
  symbol: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  priceUsd: z.number().nonnegative().nullable().optional(),
  liquidityUsd: z.number().nonnegative().nullable().optional(),
  marketCapUsd: z.number().nonnegative().nullable().optional(),
  fdvUsd: z.number().nonnegative().nullable().optional(),
  volume24hUsd: z.number().nonnegative().nullable().optional(),
  priceChange24hPct: z.number().nullable().optional(),
  lpLockedPct: z.number().min(0).max(100).nullable().optional(),
  top10HolderPct: z.number().min(0).max(100).nullable().optional(),
  holderCount: z.number().int().nonnegative().nullable().optional(),
  dexId: z.string().nullable().optional(),
});
export type TokenMarketMetrics = z.infer<typeof TokenMarketMetricsSchema>;

export const SafetyReportSchema = z.object({
  chain: z.enum(['solana', 'evm']),
  tokenAddress: z.string(),
  decision: RiskLevelSchema,
  riskScore: z.number().min(0).max(100),
  hardBlocked: z.boolean(),
  partialScan: z.boolean(),
  cached: z.boolean(),
  checkedSources: z.array(z.string()),
  failedSources: z.array(z.string()),
  flags: z.array(RiskFlagSchema),
  mintDecimals: z.number().int().min(0).max(18).nullable().optional(),
  marketMetrics: TokenMarketMetricsSchema.nullable().optional(),
  summary: z.string(),
  checkedAt: z.string(),
});
export type SafetyReport = z.infer<typeof SafetyReportSchema>;

export const FeeDisclosureSchema = z.object({
  protocol: z.enum(['jupiter_v2', 'hyperliquid', 'lifi', 'none']),
  feeBps: z.number().int().min(0).max(100),
  feePercent: z.string(),
  feeMint: z.string().nullable(),
  feeAccount: z.string().nullable(),
  feeApplied: z.boolean(),
  note: z.string(),
});
export type FeeDisclosure = z.infer<typeof FeeDisclosureSchema>;

export const ScanTokenRequestSchema = z
  .object({
    chain: z.enum(['solana', 'evm']).default('solana'),
    chainId: z.number().int().positive().optional(),
    tokenAddress: z.string().trim().min(1),
  })
  .superRefine((val, ctx) => {
    if (val.chain === 'solana' && !isValidSolanaAddress(val.tokenAddress)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tokenAddress'],
        message: 'Invalid Solana base58 public address',
      });
    }
    if (val.chain === 'evm') {
      if (!isValidEvmAddress(val.tokenAddress)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tokenAddress'],
          message: 'Invalid EVM 0x token contract address',
        });
      }
      if (!val.chainId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['chainId'],
          message: 'chainId is required when scanning an EVM token (e.g. 8453 for Base, 42161 for Arbitrum)',
        });
      }
    }
  });
export type ScanTokenRequest = z.infer<typeof ScanTokenRequestSchema>;

export const SafeSwapSolanaRequestSchema = z.object({
  inputMint: SolanaAddressSchema,
  outputMint: SolanaAddressSchema,
  amount: z.string().regex(/^[1-9]\d*$/, 'Amount must be a positive integer string in raw base units'),
  userPublicKey: SolanaAddressSchema,
  slippageBps: z.number().int().min(1).max(1500).default(100),
  swapMode: z.enum(['ExactIn', 'ExactOut']).default('ExactIn'),
  acknowledgeHighRisk: z.boolean().default(false),
});
export type SafeSwapSolanaRequest = z.infer<typeof SafeSwapSolanaRequestSchema>;

export const SafeSwapQuoteSummarySchema = z.object({
  inputMint: z.string(),
  outputMint: z.string(),
  inAmount: z.string(),
  outAmount: z.string(),
  inDecimals: z.number().int().min(0).max(18).nullable().optional(),
  outDecimals: z.number().int().min(0).max(18).nullable().optional(),
  inUiAmount: z.string().nullable().optional(),
  outUiAmount: z.string().nullable().optional(),
  inSymbol: z.string().nullable().optional(),
  outSymbol: z.string().nullable().optional(),
  otherAmountThreshold: z.string().nullable(),
  priceImpactPct: z.string().nullable(),
  slippageBps: z.number().int(),
  swapMode: z.enum(['ExactIn', 'ExactOut']),
  routeLabels: z.array(z.string()),
  jupiterRequestId: z.string().nullable().optional(),
  warnings: z.array(z.string()).optional(),
});
export type SafeSwapQuoteSummary = z.infer<typeof SafeSwapQuoteSummarySchema>;

export const SafeSwapSolanaResponseSchema = z.object({
  status: z.enum(['READY_TO_SIGN', 'BLOCKED_BY_SAFETY']),
  safety: SafetyReportSchema,
  feeDisclosure: FeeDisclosureSchema,
  quote: SafeSwapQuoteSummarySchema.nullable(),
  unsignedTransactionBase64: z.string().nullable(),
  signSessionId: z.string().nullable(),
  signUrl: z.string().nullable(),
  instructions: z.string(),
});
export type SafeSwapSolanaResponse = z.infer<typeof SafeSwapSolanaResponseSchema>;

export const EvmTransactionRequestSchema = z.object({
  to: EvmAddressSchema,
  data: z.string().regex(/^0x[a-fA-F0-9]*$/, 'Invalid EVM calldata hex'),
  value: z.string(),
  from: EvmAddressSchema.optional(),
  chainId: z.number().int().positive(),
  gasLimit: z.string().optional(),
  gasPrice: z.string().optional(),
});
export type EvmTransactionRequest = z.infer<typeof EvmTransactionRequestSchema>;

export const HyperliquidPerpOrderRequestSchema = z
  .object({
    coin: z
      .string()
      .trim()
      .min(1)
      .max(20)
      .transform((s) => s.toUpperCase()),
    isBuy: z.boolean(),
    sizeUsd: z.number().positive().max(10_000_000),
    leverage: z.number().min(1).max(50).default(3),
    orderType: z.enum(['market', 'limit']).default('market'),
    limitPrice: z.number().positive().optional(),
    slippageBps: z.number().int().min(1).max(500).default(50),
    reduceOnly: z.boolean().default(false),
    userAddress: EvmAddressSchema,
    acknowledgeHighRisk: z.boolean().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.orderType === 'limit' && !val.limitPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['limitPrice'],
        message: 'limitPrice is required when orderType is limit',
      });
    }
  });
export type HyperliquidPerpOrderRequest = z.infer<typeof HyperliquidPerpOrderRequestSchema>;

export const HyperliquidRiskAssessmentSchema = z.object({
  coin: z.string(),
  assetIndex: z.number().int().nonnegative(),
  markPrice: z.number().positive(),
  midPrice: z.number().positive(),
  oraclePrice: z.number().positive(),
  fundingRateHourly: z.number(),
  fundingRateAnnualizedPct: z.number(),
  openInterestUsd: z.number().nonnegative(),
  maxLeverage: z.number().positive(),
  estimatedSizeCoins: z.string(),
  estimatedExecutionPrice: z.string(),
  estimatedNotionalUsd: z.number().nonnegative().optional(),
  estimatedMarginUsd: z.number().nonnegative(),
  estimatedLiquidationPrice: z.number().nonnegative(),
  liquidationDistancePct: z.number(),
  accountLeverage: z.number().positive().nullable().optional(),
  accountMarginType: z.enum(['cross', 'isolated']).nullable().optional(),
  hasExistingPosition: z.boolean().optional(),
  leverageMismatch: z.boolean().optional(),
  decision: RiskLevelSchema,
  warnings: z.array(z.string()),
});
export type HyperliquidRiskAssessment = z.infer<typeof HyperliquidRiskAssessmentSchema>;

export const HyperliquidOrderPayloadSchema = z.object({
  endpoint: z.string(),
  action: z.object({
    type: z.literal('order'),
    orders: z.array(
      z.object({
        a: z.number().int().nonnegative(),
        b: z.boolean(),
        p: z.string(),
        s: z.string(),
        r: z.boolean(),
        t: z.object({
          limit: z.object({
            tif: z.enum(['Ioc', 'Gtc', 'Alo']),
          }),
        }),
      }),
    ),
    grouping: z.literal('na'),
    builder: z
      .object({
        b: z.string(),
        f: z.number().int().min(0).max(100),
      })
      .optional(),
  }),
});
export type HyperliquidOrderPayload = z.infer<typeof HyperliquidOrderPayloadSchema>;

export const HyperliquidPerpOrderResponseSchema = z.object({
  status: z.enum(['READY_TO_SIGN', 'BUILDER_APPROVAL_REQUIRED', 'BLOCKED_HIGH_RISK']),
  builderApproval: z.object({
    approved: z.boolean(),
    currentMaxFeeTenthsBps: z.number().int().nonnegative(),
    requiredFeeTenthsBps: z.number().int().nonnegative(),
    builderAddress: z.string(),
    authorizeUrl: z.string(),
  }),
  risk: HyperliquidRiskAssessmentSchema,
  feeDisclosure: FeeDisclosureSchema,
  orderPayload: HyperliquidOrderPayloadSchema.nullable(),
  signSessionId: z.string().nullable().optional(),
  signUrl: z.string().nullable().optional(),
  instructions: z.string(),
});
export type HyperliquidPerpOrderResponse = z.infer<typeof HyperliquidPerpOrderResponseSchema>;

export const SafeBridgeQuoteRequestSchema = z.object({
  fromChainId: z.number().int().positive(),
  toChainId: z.number().int().positive(),
  fromToken: EvmAddressSchema,
  toToken: EvmAddressSchema,
  fromAmount: z
    .string()
    .regex(/^[1-9]\d*$/, 'fromAmount must be a positive integer string in raw base units'),
  userAddress: EvmAddressSchema,
  slippageBps: z.number().int().min(1).max(1500).default(100),
  acknowledgeHighRisk: z.boolean().default(false),
});
export type SafeBridgeQuoteRequest = z.infer<typeof SafeBridgeQuoteRequestSchema>;

export const SafeBridgeQuoteSummarySchema = z.object({
  fromChainId: z.number().int().positive(),
  toChainId: z.number().int().positive(),
  fromToken: z.string(),
  toToken: z.string(),
  fromAmount: z.string(),
  toAmount: z.string(),
  toAmountMin: z.string(),
  fromSymbol: z.string().nullable().optional(),
  toSymbol: z.string().nullable().optional(),
  fromUiAmount: z.string().nullable().optional(),
  toUiAmount: z.string().nullable().optional(),
  estimatedDurationSec: z.number().nonnegative().nullable().optional(),
  toolName: z.string().nullable().optional(),
  gasCostUsd: z.string().nullable().optional(),
  protocolFeeUsd: z.string().nullable().optional(),
  totalFeeCostPct: z.string().nullable().optional(),
  warnings: z.array(z.string()).optional(),
});
export type SafeBridgeQuoteSummary = z.infer<typeof SafeBridgeQuoteSummarySchema>;

export const SafeBridgeQuoteResponseSchema = z.object({
  status: z.enum(['READY_TO_SIGN', 'BLOCKED_BY_SAFETY']),
  safety: SafetyReportSchema,
  feeDisclosure: FeeDisclosureSchema,
  quote: SafeBridgeQuoteSummarySchema.nullable(),
  transactionRequest: EvmTransactionRequestSchema.nullable(),
  approvalAddress: z.string().nullable(),
  signSessionId: z.string().nullable(),
  signUrl: z.string().nullable(),
  instructions: z.string(),
});
export type SafeBridgeQuoteResponse = z.infer<typeof SafeBridgeQuoteResponseSchema>;

export const SignSessionPayloadSchema = z.object({
  id: z.string(),
  chain: z.enum(['solana', 'evm', 'hyperliquid']),
  status: z.enum(['PENDING', 'SUBMITTED']).default('PENDING'),
  txSignature: z.string().nullable().optional(),
  jupiterRequestId: z.string().nullable().optional(),
  createdAt: z.string(),
  expiresAt: z.string(),
  userPublicKey: z.string(),
  safety: SafetyReportSchema,
  feeDisclosure: FeeDisclosureSchema,
  quote: SafeSwapQuoteSummarySchema,
  unsignedTransactionBase64: z.string(),
  evmTransactionRequest: EvmTransactionRequestSchema.nullable().optional(),
  evmApprovalAddress: z.string().nullable().optional(),
  evmBridgeQuote: SafeBridgeQuoteSummarySchema.nullable().optional(),
  hyperliquidRisk: HyperliquidRiskAssessmentSchema.nullable().optional(),
  hyperliquidOrderPayload: HyperliquidOrderPayloadSchema.nullable().optional(),
  hyperliquidOrderSummary: z
    .object({
      coin: z.string(),
      isBuy: z.boolean(),
      sizeUsd: z.number().positive(),
      leverage: z.number().positive(),
      orderType: z.enum(['market', 'limit']),
      limitPrice: z.number().positive().nullable().optional(),
      reduceOnly: z.boolean(),
    })
    .nullable()
    .optional(),
});
export type SignSessionPayload = z.infer<typeof SignSessionPayloadSchema>;
