// Guard against shipping a store build that talks to the dev backend.
//
// The trap this exists for: Expo loads `.env.local` in production builds too, and it
// outranks `.env.production`. So adding a `.env.production` with the prod Convex URL is
// NOT enough — the dev URL in `.env.local` still wins and gets inlined into the binary by
// Metro. Prod values therefore live in `.env.production.local` (highest precedence), and
// this guard verifies the *resolved* result rather than trusting the file layout.
//
// It runs before every release build. A store binary pointed at a dev Convex deployment
// is unrecoverable once users have it, so this fails the build rather than warning.

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Ascending precedence — later wins. Mirrors Expo CLI's load order for NODE_ENV=production.
const PRODUCTION_ENV_FILES = ['.env', '.env.production', '.env.local', '.env.production.local'];

const LOCAL_ONLY_HOST = [
  [/^localhost$/i, 'localhost'],
  [/^127\.\d+\.\d+\.\d+$/, 'a loopback address'],
  [/^0\.0\.0\.0$/, 'a wildcard address'],
  [/^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./, 'a private LAN address'],
  [/\.local$/i, 'an mDNS hostname'],
  [/ngrok[^.]*\.(app|io|dev)$/i, 'an ngrok tunnel'],
  [/\.trycloudflare\.com$/i, 'a Cloudflare tunnel'],
];

function mergeEnvLayers(layers) {
  return (layers || []).reduce((acc, layer) => (layer ? { ...acc, ...layer } : acc), {});
}

function loadEnvFile(dir, name) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) return null;
  return dotenv.parse(fs.readFileSync(file));
}

function resolveReleaseEnv(projectRoot) {
  return mergeEnvLayers(PRODUCTION_ENV_FILES.map((f) => loadEnvFile(projectRoot, f)));
}

function resolveDevEnv(projectRoot) {
  return mergeEnvLayers([loadEnvFile(projectRoot, '.env'), loadEnvFile(projectRoot, '.env.local')]);
}

function checkUrl(key, raw, problems) {
  const value = (raw || '').trim();
  if (!value) {
    problems.push(`${key} is not set for the release build.`);
    return null;
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    problems.push(`${key} is not a valid URL: ${JSON.stringify(raw)}`);
    return null;
  }

  if (url.protocol !== 'https:') {
    problems.push(`${key} must use https, got ${url.protocol.replace(':', '')} (${value}).`);
  }

  const match = LOCAL_ONLY_HOST.find(([pattern]) => pattern.test(url.hostname));
  if (match) {
    problems.push(`${key} points at ${match[1]} (${url.hostname}) — unreachable for store users.`);
  }

  return url;
}

function assertReleaseEnv(releaseEnv, devEnv) {
  const env = releaseEnv || {};
  const problems = [];

  const convexUrl = checkUrl('EXPO_PUBLIC_CONVEX_URL', env.EXPO_PUBLIC_CONVEX_URL, problems);
  checkUrl('EXPO_PUBLIC_CONVEX_SITE_URL', env.EXPO_PUBLIC_CONVEX_SITE_URL, problems);

  const deployment = (env.CONVEX_DEPLOYMENT || '').trim();
  if (deployment.startsWith('dev:')) {
    problems.push(`CONVEX_DEPLOYMENT is "${deployment}" — a release build must target prod.`);
  }

  const devUrl = ((devEnv || {}).EXPO_PUBLIC_CONVEX_URL || '').trim();
  if (convexUrl && devUrl && convexUrl.href.replace(/\/$/, '') === devUrl.replace(/\/$/, '')) {
    problems.push(
      `EXPO_PUBLIC_CONVEX_URL (${devUrl}) is your dev deployment. ` +
        'Run `npx convex deploy` and put the prod URL in .env.production.local — ' +
        'note .env.production alone will NOT override .env.local.'
    );
  }

  if (problems.length) {
    throw new Error(
      `Release environment is not production-safe:\n  - ${problems.join('\n  - ')}\n\n` +
        'Refusing to build. A store binary pointed at a dev backend cannot be recalled.'
    );
  }
}

function assertProjectReleaseEnv(projectRoot) {
  assertReleaseEnv(resolveReleaseEnv(projectRoot), resolveDevEnv(projectRoot));
  return resolveReleaseEnv(projectRoot).EXPO_PUBLIC_CONVEX_URL;
}

module.exports = {
  mergeEnvLayers,
  assertReleaseEnv,
  resolveReleaseEnv,
  resolveDevEnv,
  assertProjectReleaseEnv,
  PRODUCTION_ENV_FILES,
};

if (require.main === module) {
  const projectRoot = process.argv[2] || path.join(__dirname, '..');
  try {
    const url = assertProjectReleaseEnv(projectRoot);
    console.log(`Release env OK — Convex: ${url}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
