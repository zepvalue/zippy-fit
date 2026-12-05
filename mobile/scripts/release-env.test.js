const { mergeEnvLayers, assertReleaseEnv } = require('./release-env');

const PROD = {
  EXPO_PUBLIC_CONVEX_URL: 'https://brave-otter-123.convex.cloud',
  EXPO_PUBLIC_CONVEX_SITE_URL: 'https://brave-otter-123.convex.site',
};

const DEV = {
  CONVEX_DEPLOYMENT: 'dev:fast-chickadee-600',
  EXPO_PUBLIC_CONVEX_URL: 'https://fast-chickadee-600.convex.cloud',
  EXPO_PUBLIC_CONVEX_SITE_URL: 'https://fast-chickadee-600.convex.site',
};

describe('mergeEnvLayers', () => {
  it('lets a later layer win over an earlier one', () => {
    const merged = mergeEnvLayers([{ A: '1', B: '1' }, { B: '2' }]);
    expect(merged).toEqual({ A: '1', B: '2' });
  });

  it('ignores absent layers so a missing .env file is not fatal', () => {
    expect(mergeEnvLayers([{ A: '1' }, null, undefined, { B: '2' }])).toEqual({
      A: '1',
      B: '2',
    });
  });

  // This ordering is the whole reason the guard exists: Expo loads .env.local in
  // production too, so it outranks .env.production. Only .env.production.local beats it.
  it('reproduces Expo precedence — .env.production.local outranks .env.local', () => {
    const merged = mergeEnvLayers([
      { EXPO_PUBLIC_CONVEX_URL: 'from-.env' },
      { EXPO_PUBLIC_CONVEX_URL: 'from-.env.production' },
      { EXPO_PUBLIC_CONVEX_URL: 'from-.env.local' },
      { EXPO_PUBLIC_CONVEX_URL: 'from-.env.production.local' },
    ]);
    expect(merged.EXPO_PUBLIC_CONVEX_URL).toBe('from-.env.production.local');
  });
});

describe('assertReleaseEnv', () => {
  it('accepts a clean production env', () => {
    expect(() => assertReleaseEnv(PROD, DEV)).not.toThrow();
  });

  it('rejects the dev deployment URL — the failure this guard exists to catch', () => {
    expect(() => assertReleaseEnv(DEV, DEV)).toThrow(/dev deployment/i);
  });

  it('rejects a dev: prefixed CONVEX_DEPLOYMENT', () => {
    const env = { ...PROD, CONVEX_DEPLOYMENT: 'dev:brave-otter-123' };
    expect(() => assertReleaseEnv(env, DEV)).toThrow(/CONVEX_DEPLOYMENT/);
  });

  it('rejects a missing Convex URL', () => {
    const { EXPO_PUBLIC_CONVEX_URL, ...rest } = PROD;
    expect(() => assertReleaseEnv(rest, DEV)).toThrow(/EXPO_PUBLIC_CONVEX_URL/);
  });

  it('rejects an empty Convex URL', () => {
    expect(() => assertReleaseEnv({ ...PROD, EXPO_PUBLIC_CONVEX_URL: '   ' }, DEV)).toThrow(
      /EXPO_PUBLIC_CONVEX_URL/
    );
  });

  it('rejects a missing site URL', () => {
    const { EXPO_PUBLIC_CONVEX_SITE_URL, ...rest } = PROD;
    expect(() => assertReleaseEnv(rest, DEV)).toThrow(/EXPO_PUBLIC_CONVEX_SITE_URL/);
  });

  it('rejects plaintext http — the store build must not talk over cleartext', () => {
    const env = { ...PROD, EXPO_PUBLIC_CONVEX_URL: 'http://brave-otter-123.convex.cloud' };
    expect(() => assertReleaseEnv(env, DEV)).toThrow(/https/i);
  });

  it.each([
    ['localhost', 'https://localhost:3000'],
    ['loopback', 'https://127.0.0.1:3000'],
    ['ngrok tunnel', 'https://abc123.ngrok-free.app'],
    ['LAN address', 'https://192.168.1.5:8000'],
    ['mDNS host', 'https://my-mac.local:8000'],
  ])('rejects a %s URL that would only work on your machine', (_label, url) => {
    expect(() => assertReleaseEnv({ ...PROD, EXPO_PUBLIC_CONVEX_URL: url }, DEV)).toThrow(
      /unreachable for store users/
    );
  });

  it('rejects a malformed URL', () => {
    expect(() => assertReleaseEnv({ ...PROD, EXPO_PUBLIC_CONVEX_URL: 'not a url' }, DEV)).toThrow(
      /EXPO_PUBLIC_CONVEX_URL/
    );
  });

  it('still guards when no dev env is available to compare against', () => {
    expect(() => assertReleaseEnv(PROD, null)).not.toThrow();
    expect(() => assertReleaseEnv({ ...PROD, EXPO_PUBLIC_CONVEX_URL: 'http://x.convex.cloud' }, null)).toThrow(
      /https/i
    );
  });

  it('names every problem at once instead of one per run', () => {
    let message = '';
    try {
      assertReleaseEnv({ EXPO_PUBLIC_CONVEX_URL: 'http://localhost:3000' }, DEV);
    } catch (e) {
      message = e.message;
    }
    expect(message).toMatch(/https/i);
    expect(message).toMatch(/EXPO_PUBLIC_CONVEX_SITE_URL/);
  });
});
