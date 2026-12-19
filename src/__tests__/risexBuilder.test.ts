import { describe, expect, it } from 'vitest';
import {
  buildRisexOrderBuilderParams,
  buildRisexOrderParamsFromConfig,
  computeFunctionSelector,
  encodeRegisterBuilderCodeCalldata,
  fetchRisexBuilderStatus,
  formatBuilderFeeBps,
  keccak256Hex,
  resolveRisexBuilderConfig,
  RISEX_DEFAULT_BUILDER_FEE_PPM,
  RISEX_EXTERNAL_ROUTING_POLICY,
  RISEX_FEE_DENOMINATOR,
  RISEX_FEE_MANAGER_ADDRESS,
  RISEX_MAX_BUILDER_FEE_PPM,
  RISEX_REGISTER_BUILDER_SELECTOR,
  RISEX_REGISTER_BUILDER_SIGNATURE,
  RISEX_ZERO_ADDRESS,
  shortenAddress,
} from '../lib/risexBuilder';

describe('risexBuilder Keccak-256 & ABI selector', () => {
  it('matches official Ethereum Keccak-256 test vectors', () => {
    expect(keccak256Hex('')).toBe(
      '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470',
    );
    expect(computeFunctionSelector('transfer(address,uint256)')).toBe(
      '0xa9059cbb',
    );
    expect(computeFunctionSelector('approve(address,uint256)')).toBe(
      '0x095ea7b3',
    );
    expect(computeFunctionSelector('balanceOf(address)')).toBe('0x70a08231');
  });

  it('derives deterministic 4-byte selector for registerBuilderCode(address)', () => {
    const selector = computeFunctionSelector(RISEX_REGISTER_BUILDER_SIGNATURE);
    expect(selector).toBe('0x95c94111');
    expect(selector).toBe(RISEX_REGISTER_BUILDER_SELECTOR);
    expect(selector).toMatch(/^0x[0-9a-f]{8}$/);
  });

  it('ABI-encodes registerBuilderCode(address) with 32-byte left-padded lowercase address', () => {
    const recipient = '0x1111111111111111111111111111111111111111';
    const calldata = encodeRegisterBuilderCodeCalldata(recipient);
    expect(calldata).toBe(
      `${RISEX_REGISTER_BUILDER_SELECTOR}${'0'.repeat(24)}1111111111111111111111111111111111111111`,
    );
    expect(calldata.length).toBe(74); // 0x + 8 selector + 64 padded address

    const mixedCase = '0x11541dc387b9C307043ea732127DF92b80bab52b';
    const encodedMixed = encodeRegisterBuilderCodeCalldata(mixedCase);
    expect(encodedMixed).toBe(
      `${RISEX_REGISTER_BUILDER_SELECTOR}${'0'.repeat(24)}11541dc387b9c307043ea732127df92b80bab52b`,
    );
  });

  it('HARD REVERSE: rejects zero address and malformed addresses', () => {
    expect(() =>
      encodeRegisterBuilderCodeCalldata(RISEX_ZERO_ADDRESS),
    ).toThrow(/zero address/i);
    expect(() =>
      encodeRegisterBuilderCodeCalldata(
        '0x0000000000000000000000000000000000000000',
      ),
    ).toThrow(/zero address/i);
    expect(() => encodeRegisterBuilderCodeCalldata('')).toThrow(
      /invalid evm address/i,
    );
    expect(() => encodeRegisterBuilderCodeCalldata('0x1234')).toThrow(
      /invalid evm address/i,
    );
    expect(() =>
      encodeRegisterBuilderCodeCalldata(
        '1111111111111111111111111111111111111111',
      ),
    ).toThrow(/invalid evm address/i);
    expect(() =>
      encodeRegisterBuilderCodeCalldata(
        '0xZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ',
      ),
    ).toThrow(/invalid evm address/i);
    expect(() =>
      encodeRegisterBuilderCodeCalldata(
        '0x111111111111111111111111111111111111111100',
      ),
    ).toThrow(/invalid evm address/i);
  });
});

describe('risexBuilder fee formatting & hard caps', () => {
  it('formats valid ppm fees against feeDenominator = 1_000_000', () => {
    expect(RISEX_FEE_DENOMINATOR).toBe(1_000_000);
    expect(RISEX_MAX_BUILDER_FEE_PPM).toBe(1_000);
    expect(formatBuilderFeeBps(0)).toBe('0 bps (0.00%)');
    expect(formatBuilderFeeBps(100)).toBe('1 bps (0.01%)');
    expect(formatBuilderFeeBps(200)).toBe('2 bps (0.02%)');
    expect(formatBuilderFeeBps(1000)).toBe('10 bps (0.10%)');
    expect(formatBuilderFeeBps(50)).toBe('0.5 bps (0.005%)');
  });

  it('HARD REVERSE: rejects negative, >1000 ppm (>10 bps), non-integer, NaN, and Infinity', () => {
    expect(() => formatBuilderFeeBps(-1)).toThrow(RangeError);
    expect(() => formatBuilderFeeBps(1001)).toThrow(RangeError);
    expect(() => formatBuilderFeeBps(5000)).toThrow(RangeError);
    expect(() => formatBuilderFeeBps(100.5)).toThrow(RangeError);
    expect(() => formatBuilderFeeBps(Number.NaN)).toThrow(RangeError);
    expect(() => formatBuilderFeeBps(Number.POSITIVE_INFINITY)).toThrow(
      RangeError,
    );
  });
});

describe('risexBuilder env config & order builder params', () => {
  it('defaults to Preview / Unregistered mode and blocks live order submission when env unset', () => {
    const cfg = resolveRisexBuilderConfig({});
    expect(cfg.mode).toBe('preview');
    expect(cfg.isConfigured).toBe(false);
    expect(cfg.canSubmitLiveOrder).toBe(false);
    expect(cfg.builderId).toBeNull();
    expect(cfg.builderSlug).toBeNull();
    expect(cfg.feePpm).toBe(RISEX_DEFAULT_BUILDER_FEE_PPM);
    expect(cfg.feeDisplay).toBe('1 bps (0.01%)');
    expect(cfg.feeManagerAddress).toBe(RISEX_FEE_MANAGER_ADDRESS);
    expect(shortenAddress(cfg.feeManagerAddress)).toBe('0x1154...b52b');

    expect(() => buildRisexOrderParamsFromConfig(cfg)).toThrow(
      /preview \/ unregistered/i,
    );
  });

  it('activates configured mode only when both ID and slug are valid', () => {
    const partial = resolveRisexBuilderConfig({
      VITE_RISEX_BUILDER_ID: '42',
    });
    expect(partial.isConfigured).toBe(false);
    expect(partial.mode).toBe('preview');

    const configured = resolveRisexBuilderConfig({
      VITE_RISEX_BUILDER_ID: '42',
      VITE_RISEX_BUILDER_SLUG: 'fabledesk',
      VITE_RISEX_BUILDER_FEE_PPM: '200',
    });
    expect(configured.isConfigured).toBe(true);
    expect(configured.mode).toBe('configured');
    expect(configured.builderId).toBe(42);
    expect(configured.builderSlug).toBe('fabledesk');
    expect(configured.feePpm).toBe(200);
    expect(configured.feeDisplay).toBe('2 bps (0.02%)');

    const params = buildRisexOrderParamsFromConfig(configured);
    expect(params).toEqual({
      builderId: 42,
      builderFeePpm: 200,
      feeDenominator: 1_000_000,
      feeBps: 2,
      feeDisplay: '2 bps (0.02%)',
      feeManagerAddress: RISEX_FEE_MANAGER_ADDRESS,
      externalUserRoutingOnly: true,
    });
  });

  it('HARD REVERSE: rejects invalid env feePpm > 1000 and invalid builderId', () => {
    expect(() =>
      resolveRisexBuilderConfig({
        VITE_RISEX_BUILDER_FEE_PPM: '1001',
      }),
    ).toThrow(RangeError);

    expect(() =>
      buildRisexOrderBuilderParams({ builderId: 0, feePpm: 100 }),
    ).toThrow(RangeError);
    expect(() =>
      buildRisexOrderBuilderParams({ builderId: -5, feePpm: 100 }),
    ).toThrow(RangeError);
    expect(() =>
      buildRisexOrderBuilderParams({ builderId: 1.5, feePpm: 100 }),
    ).toThrow(RangeError);
    expect(() =>
      buildRisexOrderBuilderParams({ builderId: 3, feePpm: 1001 }),
    ).toThrow(RangeError);
  });

  it('enforces external-user-only anti-wash-trading policy flags', () => {
    expect(RISEX_EXTERNAL_ROUTING_POLICY.externalUserRoutingOnly).toBe(true);
    expect(RISEX_EXTERNAL_ROUTING_POLICY.selfReferralAllowed).toBe(false);
    expect(RISEX_EXTERNAL_ROUTING_POLICY.washTradingAllowed).toBe(false);
    expect(RISEX_EXTERNAL_ROUTING_POLICY.linkedInternalAccountsAllowed).toBe(
      false,
    );
    expect(RISEX_EXTERNAL_ROUTING_POLICY.privateKeysInClient).toBe(false);
  });
});

describe('fetchRisexBuilderStatus', () => {
  it('parses an active builder payload from GET /v1/builders/{slug}', async () => {
    const mockFetch: typeof fetch = async (input) => {
      expect(String(input)).toBe(
        'https://api.rise.trade/v1/builders/tread?account=0x1111111111111111111111111111111111111111',
      );
      return new Response(
        JSON.stringify({
          data: {
            builder: {
              builder_id: 3,
              slug: 'tread',
              name: 'Tread',
              fee_recipient: '0xd9BBEE0cdEc37b5270b56BBe33C02914D75A8780',
              is_active: true,
            },
            user_max_fee_bps: 5,
            has_approval: true,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const res = await fetchRisexBuilderStatus(
      'tread',
      '0x1111111111111111111111111111111111111111',
      { fetchFn: mockFetch },
    );
    expect(res.status).toBe('active');
    expect(res.builder?.builderId).toBe(3);
    expect(res.builder?.slug).toBe('tread');
    expect(res.userMaxFeeBps).toBe(5);
    expect(res.hasApproval).toBe(true);
  });

  it('returns not_found on HTTP 404', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: { code: 'NotFound', message: 'builder not found' },
        }),
        { status: 404 },
      );
    const res = await fetchRisexBuilderStatus('fabledesk', undefined, {
      fetchFn: mockFetch,
    });
    expect(res.status).toBe('not_found');
    expect(res.builder).toBeNull();
  });

  it('returns honest cors_fallback on browser TypeError (Failed to fetch)', async () => {
    const mockFetch: typeof fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    const res = await fetchRisexBuilderStatus('fabledesk', undefined, {
      fetchFn: mockFetch,
    });
    expect(res.status).toBe('cors_fallback');
    expect(res.builder).toBeNull();
    expect(res.error).toMatch(/cors/i);
  });

  it('rejects zero address account parameter', async () => {
    await expect(
      fetchRisexBuilderStatus('fabledesk', RISEX_ZERO_ADDRESS),
    ).rejects.toThrow(/zero address/i);
  });
});
