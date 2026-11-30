import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, rm, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyRelease } from './verify-release.mjs';

const expected = JSON.parse(await readFile(new URL('./examples/expected.json', import.meta.url), 'utf8'));
const exact = await readFile(new URL('./examples/observed/assets/app.js', import.meta.url));
const fixture = async (t, data) => {
  const root = await mkdtemp(join(tmpdir(), 'release-check-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  if (data) await writeFile(join(root, 'app.js'), data);
  return root;
};
test('版と配信ファイルが一致', async t => assert.equal((await verifyRelease(expected, 'demo-v2', await fixture(t, exact))).status, 'PASS'));
test('版が異なる', async t => assert.equal((await verifyRelease(expected, 'demo-v1', await fixture(t, exact))).versionMatches, false));
test('版が同じでもファイルが異なれば不一致', async t => assert.equal((await verifyRelease(expected, 'demo-v2', await fixture(t, 'changed'))).assets[0].status, 'DIFFERENT'));
test('ファイル欠落を検知', async t => assert.equal((await verifyRelease(expected, 'demo-v2', await fixture(t))).assets[0].status, 'MISSING'));
test('不正な相対パスを拒否', async t => {
  const root = await fixture(t);
  await assert.rejects(verifyRelease({...expected, assets:[{...expected.assets[0], path:'../app.js'}]}, 'demo-v2', root), /Invalid asset record/);
});
test('重複した検証対象を拒否', async t => {
  const root = await fixture(t, exact);
  await assert.rejects(verifyRelease({...expected, assets:[...expected.assets, ...expected.assets]}, 'demo-v2', root), /Invalid asset record/);
});
test('リンク先を辿らない', {skip:process.platform==='win32'}, async t => {
  const root = await fixture(t);
  await writeFile(join(root,'other.js'),exact);
  await symlink('other.js', join(root,'app.js'));
  await assert.rejects(verifyRelease(expected,'demo-v2',root), /Invalid asset path/);
});
