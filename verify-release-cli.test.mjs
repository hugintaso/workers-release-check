import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('./verify-release.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', timeout: 5000, windowsHide: true,
});

for (const flag of ['--help', '-h']) test(flag + ' succeeds without the three file arguments', () => {
  const result = run(flag);
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /Usage: node verify-release\.mjs/);
});
test('missing file arguments remain an error', () => {
  const result = run();
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage: node verify-release\.mjs/);
});
