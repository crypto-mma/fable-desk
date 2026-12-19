#!/usr/bin/env node
/**
 * Local Dry-Run CLI for RISEx Builder Code Registration (READ + ABI ENCODE ONLY).
 *
 * Safety invariants:
 * - ZERO transaction signing or broadcasting.
 * - ZERO private key, mnemonic, or wallet flags accepted.
 * - External user routing only (no self-referral, no wash-trading, no linked internal accounts).
 *
 * Usage:
 *   node scripts/prepare-risex-builder.mjs --fee-recipient 0x1111111111111111111111111111111111111111 [--slug fabledesk]
 */

const RISEX_FEE_MANAGER_ADDRESS = '0x11541dc387b9C307043ea732127DF92b80bab52b';
const RISEX_BUILDERS_API_URL = 'https://api.rise.trade/v1/builders';
const RISEX_REGISTER_SIGNATURE = 'registerBuilderCode(address)';
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const DEFAULT_SLUG = 'fabledesk';
const FETCH_TIMEOUT_MS = 10_000;

const HEX_ADDRESS_REGEX = /^0x[0-9a-fA-F]{40}$/;
const SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const FORBIDDEN_FLAGS = new Set([
  '--private-key',
  '--pk',
  '--secret',
  '--mnemonic',
  '--seed',
  '--broadcast',
  '--send',
  '--sign',
]);

// Pure JS Keccak-256 (0x01 Keccak padding, identical to src/lib/risexBuilder.ts)
const KECCAK_RC = [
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

const KECCAK_ROTC = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18,
  39, 61, 20, 44,
];

const KECCAK_PILN = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22,
  9, 6, 1,
];

const MASK_64 = (1n << 64n) - 1n;

function rotl64(value, shift) {
  const s = BigInt(shift);
  return ((value << s) | (value >> (64n - s))) & MASK_64;
}

function keccakF1600(state) {
  const bc = new BigUint64Array(5);
  for (let round = 0; round < 24; round += 1) {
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
    let t = state[1];
    for (let i = 0; i < 24; i += 1) {
      const j = KECCAK_PILN[i];
      bc[0] = state[j];
      state[j] = rotl64(t, KECCAK_ROTC[i]);
      t = bc[0];
    }
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i += 1) {
        bc[i] = state[j + i];
      }
      for (let i = 0; i < 5; i += 1) {
        state[j + i] ^= ~bc[(i + 1) % 5] & bc[(i + 2) % 5];
      }
    }
    state[0] ^= KECCAK_RC[round];
  }
}

function keccak256Hex(utf8Text) {
  const input = new TextEncoder().encode(utf8Text);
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

  let hex = '0x';
  for (let i = 0; i < 4; i += 1) {
    const lane = state[i];
    for (let b = 0; b < 8; b += 1) {
      hex += Number((lane >> BigInt(8 * b)) & 0xffn)
        .toString(16)
        .padStart(2, '0');
    }
  }
  return hex;
}

function encodeRegisterBuilderCodeCalldata(feeRecipient) {
  if (typeof feeRecipient !== 'string' || !HEX_ADDRESS_REGEX.test(feeRecipient)) {
    throw new Error(
      `Invalid --fee-recipient address: expected 0x + 40 hex chars, got ${JSON.stringify(feeRecipient)}`,
    );
  }
  const normalized = `0x${feeRecipient.slice(2).toLowerCase()}`;
  if (normalized === ZERO_ADDRESS) {
    throw new Error(
      `Rejected zero address (${ZERO_ADDRESS}) for --fee-recipient.`,
    );
  }
  const selector = keccak256Hex(RISEX_REGISTER_SIGNATURE).slice(0, 10);
  const paddedAddress = normalized.slice(2).padStart(64, '0');
  return {
    normalizedAddress: normalized,
    selector,
    calldata: `${selector}${paddedAddress}`,
  };
}

function parseCliArgs(argv) {
  let feeRecipient = null;
  let slug = DEFAULT_SLUG;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const flagName = arg.includes('=') ? arg.slice(0, arg.indexOf('=')) : arg;

    if (FORBIDDEN_FLAGS.has(flagName)) {
      throw new Error(
        `Forbidden flag "${flagName}": prepare-risex-builder.mjs is strictly dry-run (read + ABI encode only) and never accepts private keys or broadcasts.`,
      );
    }

    if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/prepare-risex-builder.mjs --fee-recipient 0x<40-hex> [--slug fabledesk]',
      );
      process.exit(0);
    }

    if (arg === '--fee-recipient') {
      feeRecipient = argv[i + 1] ?? null;
      i += 1;
      continue;
    }
    if (arg.startsWith('--fee-recipient=')) {
      feeRecipient = arg.slice('--fee-recipient='.length);
      continue;
    }

    if (arg === '--slug') {
      slug = argv[i + 1] ?? '';
      i += 1;
      continue;
    }
    if (arg.startsWith('--slug=')) {
      slug = arg.slice('--slug='.length);
      continue;
    }

    throw new Error(`Unknown CLI argument: ${arg}`);
  }

  if (!feeRecipient) {
    throw new Error(
      'Missing required argument --fee-recipient 0x<40-hex>. Use --help for usage.',
    );
  }
  if (!SLUG_REGEX.test(slug)) {
    throw new Error(
      `Invalid --slug ${JSON.stringify(slug)}: expected 1-64 alphanumeric, hyphen, or underscore characters.`,
    );
  }

  return { feeRecipient, slug };
}

async function fetchLiveBuildersDirectory() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(RISEX_BUILDERS_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const json = await response.json();
    const builders = json?.data?.builders;
    if (!Array.isArray(builders)) {
      throw new Error('Unexpected response shape: missing data.builders array');
    }
    return {
      ok: true,
      httpStatus: response.status,
      builders,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: null,
      builders: [],
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const { feeRecipient, slug } = parseCliArgs(process.argv.slice(2));
  const encoded = encodeRegisterBuilderCodeCalldata(feeRecipient);
  const directory = await fetchLiveBuildersDirectory();

  const lowerSlug = slug.toLowerCase();
  const slugMatch = directory.builders.find(
    (b) => typeof b?.slug === 'string' && b.slug.toLowerCase() === lowerSlug,
  );
  const recipientMatch = directory.builders.find(
    (b) =>
      typeof b?.fee_recipient === 'string' &&
      b.fee_recipient.toLowerCase() === encoded.normalizedAddress,
  );

  const summary = {
    mode: 'dry_run_read_and_encode_only',
    broadcastExecuted: false,
    privateKeyHandled: false,
    policy: {
      externalUserRoutingOnly: true,
      selfReferralAllowed: false,
      washTradingAllowed: false,
      maxBuilderFeeBps: 10,
      defaultBuilderFeePpm: 100,
    },
    contract: {
      name: 'FeeManager',
      address: RISEX_FEE_MANAGER_ADDRESS,
      functionSignature: RISEX_REGISTER_SIGNATURE,
      selector: encoded.selector,
      feeRecipient: encoded.normalizedAddress,
      calldata: encoded.calldata,
    },
    slugCheck: {
      endpoint: RISEX_BUILDERS_API_URL,
      requestedSlug: slug,
      liveQueryOk: directory.ok,
      httpStatus: directory.httpStatus,
      totalRegisteredBuilders: directory.ok ? directory.builders.length : null,
      slugAvailable: directory.ok ? !slugMatch : null,
      existingSlugBuilder: slugMatch
        ? {
            builder_id: slugMatch.builder_id,
            slug: slugMatch.slug,
            name: slugMatch.name,
            is_active: slugMatch.is_active,
          }
        : null,
      feeRecipientAlreadyRegistered: directory.ok ? Boolean(recipientMatch) : null,
      error: directory.error,
    },
    nextManualSteps: [
      'Review calldata and FeeManager address before any manual wallet execution.',
      'Submit registerBuilderCode(feeRecipient) manually from your chosen external builder wallet (never via this CLI).',
      'After on-chain confirmation and RISEx builder metadata approval, set VITE_RISEX_BUILDER_ID and VITE_RISEX_BUILDER_SLUG.',
    ],
  };

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(
    `prepare-risex-builder error: ${err instanceof Error ? err.message : String(err)}`,
  );
  process.exit(1);
});
