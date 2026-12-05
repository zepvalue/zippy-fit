const { currentBuild, bumpBuild } = require('./version');

const config = (overrides = {}) => ({
  expo: {
    name: 'ZippyFit',
    version: '1.0.0',
    android: { package: 'com.zepvalue.zippyfit', versionCode: 4 },
    ios: { bundleIdentifier: 'com.zepvalue.zippyfit', buildNumber: '4' },
    ...overrides,
  },
});

describe('currentBuild', () => {
  it('reads the shared build number when both platforms agree', () => {
    expect(currentBuild(config())).toBe(4);
  });

  it('takes the highest when the platforms have drifted apart', () => {
    const drifted = config({
      android: { versionCode: 7 },
      ios: { buildNumber: '3' },
    });
    expect(currentBuild(drifted)).toBe(7);
  });

  it('reports 0 when neither platform has a build number yet', () => {
    const fresh = config({ android: {}, ios: {} });
    expect(currentBuild(fresh)).toBe(0);
  });
});

describe('bumpBuild', () => {
  it('increments both platforms to the same next number', () => {
    const out = bumpBuild(config());
    expect(out.expo.android.versionCode).toBe(5);
    expect(out.expo.ios.buildNumber).toBe('5');
  });

  it('realigns drifted platforms onto one counter', () => {
    const drifted = config({
      android: { versionCode: 7 },
      ios: { buildNumber: '3' },
    });
    const out = bumpBuild(drifted);
    expect(out.expo.android.versionCode).toBe(8);
    expect(out.expo.ios.buildNumber).toBe('8');
  });

  it('starts at 1 when no build number exists yet', () => {
    const out = bumpBuild(config({ android: {}, ios: {} }));
    expect(out.expo.android.versionCode).toBe(1);
    expect(out.expo.ios.buildNumber).toBe('1');
  });

  it('keeps ios.buildNumber a string — App Store Connect rejects a bare number', () => {
    expect(typeof bumpBuild(config()).expo.ios.buildNumber).toBe('string');
  });

  it('leaves the marketing version alone', () => {
    expect(bumpBuild(config()).expo.version).toBe('1.0.0');
  });

  it('preserves unrelated config', () => {
    const out = bumpBuild(config());
    expect(out.expo.name).toBe('ZippyFit');
    expect(out.expo.android.package).toBe('com.zepvalue.zippyfit');
    expect(out.expo.ios.bundleIdentifier).toBe('com.zepvalue.zippyfit');
  });

  it('does not mutate its input', () => {
    const input = config();
    bumpBuild(input);
    expect(input.expo.android.versionCode).toBe(4);
    expect(input.expo.ios.buildNumber).toBe('4');
  });

  it('rejects a config with no expo block', () => {
    expect(() => bumpBuild({})).toThrow(/expo/);
  });

  it('rejects a non-numeric versionCode rather than silently resetting it', () => {
    const bad = config({ android: { versionCode: 'seven' }, ios: {} });
    expect(() => bumpBuild(bad)).toThrow(/versionCode/);
  });

  it('rejects a non-numeric buildNumber rather than silently resetting it', () => {
    const bad = config({ android: {}, ios: { buildNumber: 'beta' } });
    expect(() => bumpBuild(bad)).toThrow(/buildNumber/);
  });
});
