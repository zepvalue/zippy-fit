// A fresh checkout copies .env.example to make its env file. A public key the app
// reads but the example does not list is undefined at runtime and crashes on launch.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const APP_DIRS = ['app', 'components', 'features', 'screens'];

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx|js|jsx)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
  });
}

function publicKeysReadByApp() {
  const keys = new Set();
  for (const dir of APP_DIRS) {
    for (const file of sourceFiles(path.join(ROOT, dir))) {
      for (const match of fs.readFileSync(file, 'utf8').matchAll(/process\.env\.(EXPO_PUBLIC_\w+)/g)) {
        keys.add(match[1]);
      }
    }
  }
  return [...keys].sort();
}

function keysInExample() {
  const text = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  return new Set([...text.matchAll(/^#?\s*(EXPO_PUBLIC_\w+)=/gm)].map((m) => m[1]));
}

test('the app reads at least one public env key', () => {
  expect(publicKeysReadByApp()).toContain('EXPO_PUBLIC_CONVEX_URL');
});

test('.env.example lists every public env key the app reads', () => {
  const listed = keysInExample();
  expect(publicKeysReadByApp().filter((key) => !listed.has(key))).toEqual([]);
});
