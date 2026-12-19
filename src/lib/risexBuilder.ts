/**
 * RISEx Builder Code external user routing module (pure TypeScript, zero private keys).
 *
 * Policy & Anti-Wash-Trading Guard:
 * - External user routing ONLY: Fable Desk never stores private keys, never signs or
 *   broadcasts transactions, and never routes self-owned or linked internal accounts.
 * - No self-referral or wash-trading: builder attribution applies strictly to voluntary
 *   external users who independently approve the builder max fee on RISEx and execute
 *   from their own wallets.
 * - Unregistered / Preview mode: when VITE_RISEX_BUILDER_ID or VITE_RISEX_BUILDER_SLUG
 *   is unset, isConfigured is false and live order parameter submission is blocked.
 */

export const RISEX_FEE_MANAGER_ADDRESS =
  '0x11541dc387b9C307043ea732127DF92b80bab52b' as const;

export const RISEX_BUILDERS_API_URL =
  'https://api.rise.trade/v1/builders' as const;

export const RISEX_FEE_DENOMINATOR = 1_000_000 as const;

/** Hard cap: 1,000 ppm = 10 bps = 0.10% */
export const RISEX_MAX_BUILDER_FEE_PPM = 1_000 as const;

/** Default fee: 100 ppm = 1 bps = 0.01% */
export const RISEX_DEFAULT_BUILDER_FEE_PPM = 100 as const;

export const RISEX_REGISTER_BUILDER_SIGNATURE =
  'registerBuilderCode(address)' as const;

export const RISEX_ZERO_ADDRESS =
  '0x0000000000000000000000000000000000000000' as const;

export const RISEX_BUILDER_FETCH_TIMEOUT_MS = 5_000 as const;

export const RISEX_EXTERNAL_ROUTING_POLICY = {
  externalUserRoutingOnly: true,
  selfReferralAllowed: false,
  washTradingAllowed: false,
  linkedInternalAccountsAllowed: false,
  privateKeysInClient: false,
  maxFeePpm: RISEX_MAX_BUILDER_FEE_PPM,
  summary:
    'External user routing only. No wash-trading, no self-referral, no linked internal accounts, and no private keys.',
} as const;

// ---------------------------------------------------------------------------
// Pure TypeScript Keccak-256 (Ethereum ABI selector / 0x01 Keccak padding)
// ---------------------------------------------------------------------------

const KECCAK_RC: readonly bigint[] = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n,
];

const KECCAK_ROTC: readonly number[] = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18,
  39, 61, 20, 44,
];

const KECCAK_PILN: readonly number[] = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22,
  9, 6, 1,
];

const MASK_64 = (1n << 64n) - 1n;

function rotl64(value: bigint, shift: number): bigint {
  const s = BigInt(shift);
  return ((value << s) | (value >> (64n - s))) & MASK_64;
}

function keccakF1600(state: BigUint64Array): void {
  const bc = new BigUint64Array(5);

  for (let round = 0; round < 24; round += 1) {
    // Theta
    for (let i = 0; i < 5; i += 1) {
      bc[i] =
        state[i] ^
        state[i + 5] ^
        state[i + 10] ^
        state[i + 15] ^
        state[i + 20];
    }
    for (let i = 0; i < 5; i += 1) {
      const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
      for (let j = 0; j < 25; j += 5) {
        state[j + i] ^= t;
      }
    }

    // Rho and Pi
    let t = state[1];
    for (let i = 0; i < 24; i += 1) {
      const j = KECCAK_PILN[i];
      bc[0] = state[j];
      state[j] = rotl64(t, KECCAK_ROTC[i]);
      t = bc[0];
    }

    // Chi
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i += 1) {
        bc[i] = state[j + i];
      }
      for (let i = 0; i < 5; i += 1) {
        state[j + i] ^= ~bc[(i + 1) % 5] & bc[(i + 2) % 5];
      }
    }

    // Iota
    state[0] ^= KECCAK_RC[round];
  }
}

/** Computes raw 32-byte Ethereum Keccak-256 hash (rate = 136 bytes, 0x01 padding). */
export function keccak256Bytes(input: Uint8Array): Uint8Array {
  const rateBytes = 136;
  const state = new BigUint64Array(25);
  const block = new Uint8Array(rateBytes);

  let offset = 0;
  while (offset + rateBytes <= input.length) {
    for (let i = 0; i < rateBytes; i += 8) {
      let lane = 0n;
      for (let b = 0; b < 8; b += 1) {
        lane |= BigInt(input[offset + i + b]) << BigInt(8 * b);
      }
      state[i >>> 3] ^= lane;
    }
    keccakF1600(state);
    offset += rateBytes;
  }

  const remaining = input.length - offset;
  block.set(input.subarray(offset));
  block[remaining] = 0x01;
  block[rateBytes - 1] |= 0x80;

  for (let i = 0; i < rateBytes; i += 8) {
    let lane = 0n;
    for (let b = 0; b < 8; b += 1) {
      lane |= BigInt(block[i + b]) << BigInt(8 * b);
    }
    state[i >>> 3] ^= lane;
  }
  keccakF1600(state);

  const output = new Uint8Array(32);
  for (let i = 0; i < 4; i += 1) {
    const lane = state[i];
    for (let b = 0; b < 8; b += 1) {
      output[i * 8 + b] = Number((lane >> BigInt(8 * b)) & 0xffn);
    }
  }
  return output;
}

/** Computes 0x-prefixed lowercase hex Keccak-256 digest for a UTF-8 string. */
export function keccak256Hex(utf8Text: string): string {
  const bytes = new TextEncoder().encode(utf8Text);
  const digest = keccak256Bytes(bytes);
  let hex = '0x';
  for (let i = 0; i < digest.length; i += 1) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/** Computes 4-byte Ethereum ABI function selector: keccak256(signature)[0..4]. */
export function computeFunctionSelector(signature: string): string {
  if (typeof signature !== 'string' || signature.trim().length === 0) {
    throw new Error('ABI function signature must be a non-empty string.');
  }
  return keccak256Hex(signature).slice(0, 10);
}

export const RISEX_REGISTER_BUILDER_SELECTOR = computeFunctionSelector(
  RISEX_REGISTER_BUILDER_SIGNATURE,
);

// ---------------------------------------------------------------------------
// Validation & ABI Encoding
// ---------------------------------------------------------------------------

const HEX_ADDRESS_REGEX = /^0x[0-9a-fA-F]{40}$/;
const BUILDER_SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function validateEvmAddress(
  address: string,
  options?: { allowZero?: boolean },
): string {
  if (typeof address !== 'string' || !HEX_ADDRESS_REGEX.test(address)) {
    throw new Error(
      `Invalid EVM address: expected 0x followed by 40 hex characters, got ${JSON.stringify(address)}.`,
    );
  }
  const normalized = `0x${address.slice(2).toLowerCase()}`;
  if (!options?.allowZero && normalized === RISEX_ZERO_ADDRESS) {
    throw new Error(
      `Zero address (${RISEX_ZERO_ADDRESS}) is rejected for RISEx builder fee recipient.`,
    );
  }
  return normalized;
}

export function shortenAddress(address: string): string {
  if (!HEX_ADDRESS_REGEX.test(address)) {
    return address;
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * ABI-encodes FeeManager.registerBuilderCode(address feeRecipient).
 * Selector = keccak256("registerBuilderCode(address)")[0..4] + 32-byte left-padded address.
 * Strictly rejects zero address and malformed hex/length inputs.
 */
export function encodeRegisterBuilderCodeCalldata(feeRecipient: string): string {
  const normalized = validateEvmAddress(feeRecipient, { allowZero: false });
  const paddedAddress = normalized.slice(2).padStart(64, '0');
  return `${RISEX_REGISTER_BUILDER_SELECTOR}${paddedAddress}`;
}

export function assertValidBuilderFeePpm(ppm: number): number {
  if (typeof ppm !== 'number' || !Number.isFinite(ppm) || !Number.isInteger(ppm)) {
    throw new RangeError(
      `Builder fee ppm must be a finite integer, got ${String(ppm)}.`,
    );
  }
  if (ppm < 0 || ppm > RISEX_MAX_BUILDER_FEE_PPM) {
    throw new RangeError(
      `Builder fee ppm must be between 0 and ${RISEX_MAX_BUILDER_FEE_PPM} (0 to 10 bps), got ${ppm}.`,
    );
  }
  return ppm;
}

/**
 * Formats builder fee in ppm (denominator = 1,000,000) into human-readable bps and percent.
 * Examples: 0 -> "0 bps (0.00%)", 100 -> "1 bps (0.01%)", 200 -> "2 bps (0.02%)".
 * Hard-rejects ppm < 0, ppm > 1000 (>10 bps), or non-integer values.
 */
export function formatBuilderFeeBps(ppm: number): string {
  const validPpm = assertValidBuilderFeePpm(ppm);
  const bps = validPpm / 100;
  const pct = (validPpm / RISEX_FEE_DENOMINATOR) * 100;

  const bpsStr =
    validPpm % 100 === 0
      ? String(validPpm / 100)
      : Number(bps.toFixed(2)).toString();

  const pctStr =
    validPpm % 100 === 0
      ? pct.toFixed(2)
      : validPpm % 10 === 0
        ? pct.toFixed(3)
        : pct.toFixed(4);

  return `${bpsStr} bps (${pctStr}%)`;
}

// ---------------------------------------------------------------------------
// Environment Configuration & Order Builder Parameters
// ---------------------------------------------------------------------------

export type RisexBuilderMode = 'preview' | 'configured';

export interface RisexBuilderEnvInput {
  VITE_RISEX_BUILDER_ID?: string;
  VITE_RISEX_BUILDER_SLUG?: string;
  VITE_RISEX_BUILDER_FEE_PPM?: string;
}

export interface RisexBuilderConfig {
  mode: RisexBuilderMode;
  isConfigured: boolean;
  canSubmitLiveOrder: boolean;
  builderId: number | null;
  builderSlug: string | null;
  feePpm: number;
  feeDisplay: string;
  feeManagerAddress: typeof RISEX_FEE_MANAGER_ADDRESS;
  feeDenominator: typeof RISEX_FEE_DENOMINATOR;
  maxFeePpm: typeof RISEX_MAX_BUILDER_FEE_PPM;
}

function parseOptionalPositiveInt(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return null;
  return parsed;
}

function parseOptionalSlug(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === '' || !BUILDER_SLUG_REGEX.test(trimmed)) return null;
  return trimmed;
}

function parseFeePpmEnv(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') {
    return RISEX_DEFAULT_BUILDER_FEE_PPM;
  }
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new RangeError(
      `VITE_RISEX_BUILDER_FEE_PPM must be an integer between 0 and ${RISEX_MAX_BUILDER_FEE_PPM}, got ${JSON.stringify(raw)}.`,
    );
  }
  return assertValidBuilderFeePpm(Number(trimmed));
}

export function resolveRisexBuilderConfig(
  env?: RisexBuilderEnvInput,
): RisexBuilderConfig {
  const source: RisexBuilderEnvInput =
    env ??
    (typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env
      : {});

  const feePpm = parseFeePpmEnv(source.VITE_RISEX_BUILDER_FEE_PPM);
  const builderId = parseOptionalPositiveInt(source.VITE_RISEX_BUILDER_ID);
  const builderSlug = parseOptionalSlug(source.VITE_RISEX_BUILDER_SLUG);
  const isConfigured = builderId !== null && builderSlug !== null;

  return {
    mode: isConfigured ? 'configured' : 'preview',
    isConfigured,
    canSubmitLiveOrder: isConfigured,
    builderId: isConfigured ? builderId : null,
    builderSlug: isConfigured ? builderSlug : null,
    feePpm,
    feeDisplay: formatBuilderFeeBps(feePpm),
    feeManagerAddress: RISEX_FEE_MANAGER_ADDRESS,
    feeDenominator: RISEX_FEE_DENOMINATOR,
    maxFeePpm: RISEX_MAX_BUILDER_FEE_PPM,
  };
}

export interface RisexOrderBuilderParams {
  builderId: number;
  builderFeePpm: number;
  feeDenominator: typeof RISEX_FEE_DENOMINATOR;
  feeBps: number;
  feeDisplay: string;
  feeManagerAddress: typeof RISEX_FEE_MANAGER_ADDRESS;
  externalUserRoutingOnly: true;
}

/**
 * Builds validated RISEx order builder parameters for external user routing.
 * Rejects invalid/zero builderId or feePpm outside [0, 1000].
 */
export function buildRisexOrderBuilderParams(input: {
  builderId: number;
  feePpm: number;
}): RisexOrderBuilderParams {
  if (
    typeof input.builderId !== 'number' ||
    !Number.isSafeInteger(input.builderId) ||
    input.builderId < 1
  ) {
    throw new RangeError(
      `RISEx builderId must be a positive integer (>= 1), got ${String(input.builderId)}.`,
    );
  }
  const validFeePpm = assertValidBuilderFeePpm(input.feePpm);
  return {
    builderId: input.builderId,
    builderFeePpm: validFeePpm,
    feeDenominator: RISEX_FEE_DENOMINATOR,
    feeBps: validFeePpm / 100,
    feeDisplay: formatBuilderFeeBps(validFeePpm),
    feeManagerAddress: RISEX_FEE_MANAGER_ADDRESS,
    externalUserRoutingOnly: true,
  };
}

/**
 * Guard that blocks live order parameter construction while in unregistered Preview mode.
 */
export function buildRisexOrderParamsFromConfig(
  config: RisexBuilderConfig,
): RisexOrderBuilderParams {
  if (!config.isConfigured || config.builderId === null || !config.canSubmitLiveOrder) {
    throw new Error(
      'RISEx builder is in Preview / Unregistered mode; live order submission is blocked until VITE_RISEX_BUILDER_ID and VITE_RISEX_BUILDER_SLUG are configured.',
    );
  }
  return buildRisexOrderBuilderParams({
    builderId: config.builderId,
    feePpm: config.feePpm,
  });
}

// ---------------------------------------------------------------------------
// Live Builder Status Lookup (with Honest CORS Fallback)
// ---------------------------------------------------------------------------

export interface RisexBuilderRecord {
  builderId: number;
  slug: string;
  name: string;
  feeRecipient: string;
  isActive: boolean;
}

export type RisexBuilderStatusResult =
  | {
      status: 'active';
      slug: string;
      url: string;
      builder: RisexBuilderRecord;
      userMaxFeeBps: number | null;
      hasApproval: boolean | null;
      error: null;
    }
  | {
      status: 'not_found' | 'cors_fallback' | 'error';
      slug: string;
      url: string;
      builder: null;
      userMaxFeeBps: null;
      hasApproval: null;
      error: string;
    };

function parseBuilderStatusPayload(payload: unknown): {
  builder: RisexBuilderRecord;
  userMaxFeeBps: number | null;
  hasApproval: boolean | null;
} | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return null;
  const rec = data as Record<string, unknown>;
  const rawBuilder = rec.builder;
  if (!rawBuilder || typeof rawBuilder !== 'object') return null;
  const b = rawBuilder as Record<string, unknown>;

  const builderId = Number(b.builder_id);
  const slug = typeof b.slug === 'string' ? b.slug : '';
  const name = typeof b.name === 'string' ? b.name : '';
  const feeRecipient =
    typeof b.fee_recipient === 'string' ? b.fee_recipient : '';
  const isActive = Boolean(b.is_active);

  if (!Number.isSafeInteger(builderId) || builderId < 1 || !slug || !feeRecipient) {
    return null;
  }

  const userMaxFeeBps =
    typeof rec.user_max_fee_bps === 'number' &&
    Number.isFinite(rec.user_max_fee_bps)
      ? rec.user_max_fee_bps
      : null;
  const hasApproval =
    typeof rec.has_approval === 'boolean' ? rec.has_approval : null;

  return {
    builder: {
      builderId,
      slug,
      name,
      feeRecipient,
      isActive,
    },
    userMaxFeeBps,
    hasApproval,
  };
}

/**
 * Queries GET https://api.rise.trade/v1/builders/{slug} (optional ?account=0x...).
 * Because api.rise.trade does not expose third-party browser CORS headers, browser fetch
 * failures return status: 'cors_fallback' honestly and never spoof an active/live status.
 */
export async function fetchRisexBuilderStatus(
  slug: string,
  account?: string,
  options?: {
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<RisexBuilderStatusResult> {
  if (typeof slug !== 'string' || !BUILDER_SLUG_REGEX.test(slug.trim())) {
    throw new Error(
      `Invalid RISEx builder slug: ${JSON.stringify(slug)}.`,
    );
  }
  const cleanSlug = slug.trim();
  let url = `${RISEX_BUILDERS_API_URL}/${encodeURIComponent(cleanSlug)}`;

  if (account !== undefined && account !== '') {
    const normalizedAccount = validateEvmAddress(account, { allowZero: false });
    url = `${url}?account=${normalizedAccount}`;
  }

  const fetchFn = options?.fetchFn ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = options?.timeoutMs ?? RISEX_BUILDER_FETCH_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return {
        status: 'not_found',
        slug: cleanSlug,
        url,
        builder: null,
        userMaxFeeBps: null,
        hasApproval: null,
        error: `Builder "${cleanSlug}" not found on RISEx`,
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        slug: cleanSlug,
        url,
        builder: null,
        userMaxFeeBps: null,
        hasApproval: null,
        error: `HTTP ${response.status}`,
      };
    }

    const json: unknown = await response.json();
    const parsed = parseBuilderStatusPayload(json);
    if (!parsed) {
      return {
        status: 'error',
        slug: cleanSlug,
        url,
        builder: null,
        userMaxFeeBps: null,
        hasApproval: null,
        error: 'Malformed RISEx builder response payload',
      };
    }

    if (!parsed.builder.isActive) {
      return {
        status: 'error',
        slug: cleanSlug,
        url,
        builder: null,
        userMaxFeeBps: null,
        hasApproval: null,
        error: `Builder "${cleanSlug}" is inactive`,
      };
    }

    return {
      status: 'active',
      slug: cleanSlug,
      url,
      builder: parsed.builder,
      userMaxFeeBps: parsed.userMaxFeeBps,
      hasApproval: parsed.hasApproval,
      error: null,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        status: 'error',
        slug: cleanSlug,
        url,
        builder: null,
        userMaxFeeBps: null,
        hasApproval: null,
        error: `Timeout after ${timeoutMs}ms`,
      };
    }
    const message = err instanceof Error ? err.message : String(err);
    const isLikelyCorsOrNetwork =
      err instanceof TypeError || /cors|failed to fetch|network/i.test(message);

    return {
      status: isLikelyCorsOrNetwork ? 'cors_fallback' : 'error',
      slug: cleanSlug,
      url,
      builder: null,
      userMaxFeeBps: null,
      hasApproval: null,
      error: isLikelyCorsOrNetwork
        ? 'Browser CORS blocked api.rise.trade; showing honest preview fallback'
        : message,
    };
  } finally {
    clearTimeout(timer);
  }
}
