export const DEFAULT_PUBLIC_BASE_URL = 'https://safeperp.dovafy.com';
export const DEFAULT_EVM_BUILDER_ADDRESS = '0x1519E99078EBaB798ef52326b67E5b28603A20ec';

export const SOLANA_MINTS = {
  WSOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
} as const;

export const DEFAULT_JUPITER_PLATFORM_FEE_BPS = 20;
export const MAX_ALLOWED_PLATFORM_FEE_BPS = 100;

export const DEFAULT_HYPERLIQUID_BUILDER_FEE_TENTHS_BPS = 30;
export const MAX_HYPERLIQUID_BUILDER_FEE_TENTHS_BPS = 100;

export const DEFAULT_LIFI_INTEGRATOR = 'safeperp-mcp';
export const DEFAULT_LIFI_FEE_BPS = 15;
export const MAX_LIFI_FEE_BPS = 100;

export const EVM_NATIVE_TOKEN_ADDRESS = '0x0000000000000000000000000000000000000000';

export const SUPPORTED_EVM_CHAINS: Record<number, { name: string; symbol: string; explorer: string }> = {
  1: { name: 'Ethereum', symbol: 'ETH', explorer: 'https://etherscan.io' },
  8453: { name: 'Base', symbol: 'ETH', explorer: 'https://basescan.org' },
  42161: { name: 'Arbitrum', symbol: 'ETH', explorer: 'https://arbiscan.io' },
  56: { name: 'BNB Chain', symbol: 'BNB', explorer: 'https://bscscan.com' },
  10: { name: 'Optimism', symbol: 'ETH', explorer: 'https://optimistic.etherscan.io' },
  137: { name: 'Polygon', symbol: 'POL', explorer: 'https://polygonscan.com' },
};
