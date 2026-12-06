const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const EVM_PRIVATE_KEY_RE = /^0x[a-fA-F0-9]{64}$/;
const SOLANA_BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MNEMONIC_WORD_RE = /^[a-z]{3,8}$/;
const MNEMONIC_WORD_COUNTS = new Set([12, 15, 18, 21, 24]);
const MAX_PAYLOAD_DEPTH = 12;

const FORBIDDEN_FIELD_KEY_PATTERNS: RegExp[] = [
  /private[_-]?key/i,
  /secret[_-]?key/i,
  /mnemonic/i,
  /seed[_-]?phrase/i,
  /recovery[_-]?phrase/i,
  /wallet[_-]?secret/i,
  /keystore/i,
  /passphrase/i,
];

const FORBIDDEN_ENV_KEY_PATTERNS: RegExp[] = [
  /PRIVATE[_-]?KEY/i,
  /SECRET[_-]?KEY/i,
  /MNEMONIC/i,
  /SEED[_-]?PHRASE/i,
  /RECOVERY[_-]?PHRASE/i,
  /WALLET[_-]?SECRET/i,
  /SIGNER[_-]?KEY/i,
  /SOLANA[_-]?SECRET/i,
  /EVM[_-]?PRIVATE/i,
];

export class ZeroCustodyViolationError extends Error {
  public readonly code = 'ZERO_CUSTODY_VIOLATION';

  constructor(message: string) {
    super(message);
    this.name = 'ZeroCustodyViolationError';
  }
}

export function isValidEvmAddress(value: string): boolean {
  return EVM_ADDRESS_RE.test(value);
}

export function isValidSolanaAddress(value: string): boolean {
  return SOLANA_BASE58_RE.test(value);
}

function isSolana64ByteSecretArray(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== 64) {
    return false;
  }
  return value.every(
    (item) => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item <= 255,
  );
}

function looksLikeSeedPhrase(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 40 || trimmed.length > 260) {
    return false;
  }
  // Normal prose has uppercase letters or punctuation; raw BIP-39 phrases are lowercase space-delimited words
  if (/[A-Z0-9.,!?:;/\\"'()[\]{}_-]/.test(trimmed)) {
    return false;
  }
  const words = trimmed.split(/\s+/);
  if (!MNEMONIC_WORD_COUNTS.has(words.length)) {
    return false;
  }
  return words.every((w) => MNEMONIC_WORD_RE.test(w));
}

export interface ZeroCustodyScanOptions {
  /**
   * Exact dotted payload paths where a 32-byte 0x-prefixed hex value is a public
   * cryptographic artifact (for example ECDSA signature components `signature.r`
   * and `signature.s`) rather than a private key.
   */
  allowedHex64Paths?: ReadonlySet<string>;
}

function scanValue(
  value: unknown,
  path: string,
  seen: WeakSet<object>,
  depth: number,
  options?: ZeroCustodyScanOptions,
): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new ZeroCustodyViolationError(
      `Zero-custody policy violation: payload nesting exceeded maximum allowed depth (${MAX_PAYLOAD_DEPTH}).`,
    );
  }

  if (value === null || value === undefined) {
    return;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (EVM_PRIVATE_KEY_RE.test(trimmed) && !options?.allowedHex64Paths?.has(path)) {
      throw new ZeroCustodyViolationError(
        `Zero-custody policy violation: rejected 64-hex secret key value at "${path || 'root'}". Never transmit private keys.`,
      );
    }
    if (looksLikeSeedPhrase(trimmed)) {
      throw new ZeroCustodyViolationError(
        `Zero-custody policy violation: rejected potential mnemonic seed phrase at "${path || 'root'}". Never transmit recovery phrases.`,
      );
    }
    return;
  }

  if (typeof value !== 'object') {
    return;
  }

  if (seen.has(value)) {
    return;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    if (isSolana64ByteSecretArray(value)) {
      throw new ZeroCustodyViolationError(
        `Zero-custody policy violation: rejected potential 64-byte secret key array at "${path || 'root'}".`,
      );
    }
    value.forEach((item, index) => scanValue(item, `${path}[${index}]`, seen, depth + 1, options));
    return;
  }

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_FIELD_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
      throw new ZeroCustodyViolationError(
        `Zero-custody policy violation: sensitive field "${nextPath}" is strictly forbidden. Never send private keys or seed phrases.`,
      );
    }
    scanValue(nested, nextPath, seen, depth + 1, options);
  }
}

export function assertNoSensitiveKeyFields(
  payload: unknown,
  options?: ZeroCustodyScanOptions,
): void {
  scanValue(payload, '', new WeakSet<object>(), 0, options);
}

export function assertNoForbiddenSecretEnvVars(
  env: Record<string, string | undefined>,
): void {
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined || value.trim() === '') {
      continue;
    }
    if (FORBIDDEN_ENV_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
      throw new ZeroCustodyViolationError(
        `Zero-custody server startup aborted: forbidden private-key/mnemonic env var "${key}" detected. This server must hold zero private keys.`,
      );
    }
  }
}
