import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const versionPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
const hex = /^[a-f0-9]{64}$/;
const filePattern = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;

export async function verifyRelease(expected, observedVersion, assetDirectory) {
  if (!expected || !versionPattern.test(expected.version ?? '') ||
      !versionPattern.test(expected.previousVersion ?? '') ||
      !Array.isArray(expected.assets) || expected.assets.length === 0 ||
      !versionPattern.test(observedVersion ?? '')) throw new Error('Invalid release record');
  const names = new Set();
  const root = resolve(assetDirectory);
  if (!(await lstat(root)).isDirectory()) throw new Error('Invalid asset directory');
  const assets = [];
  for (const entry of expected.assets) {
    const name = entry?.path;
    const parts = typeof name === 'string' ? name.split('/') : [];
    if (typeof name !== 'string' || !filePattern.test(name) || parts.some(p => !p || p === '.' || p === '..') ||
        names.has(name) || !hex.test(entry.sha256 ?? '')) throw new Error('Invalid asset record');
    names.add(name);
    const target = resolve(root, ...parts);
    if (!target.startsWith(root + sep)) throw new Error('Asset path escapes root');
    try {
      let current = root;
      for (let i = 0; i < parts.length; i++) {
        current = resolve(current, parts[i]);
        const stat = await lstat(current);
        if (stat.isSymbolicLink() || (i === parts.length - 1 ? !stat.isFile() : !stat.isDirectory())) {
          throw new Error('Invalid asset path');
        }
      }
      const digest = createHash('sha256').update(await readFile(target)).digest('hex');
      assets.push({ path: name, status: digest === entry.sha256 ? 'MATCH' : 'DIFFERENT' });
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
      assets.push({ path: name, status: 'MISSING' });
    }
  }
  const versionMatches = expected.version === observedVersion;
  return { status: versionMatches && assets.every(a => a.status === 'MATCH') ? 'PASS' : 'MISMATCH',
    expectedVersion: expected.version, observedVersion, versionMatches, previousVersion: expected.previousVersion, assets };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) {
    console.log("Usage: node verify-release.mjs EXPECTED_JSON OBSERVED_JSON ASSET_DIRECTORY\n版と保存済みファイルを照合します。");
  } else try {
    if (process.argv.length !== 5) throw new Error('Usage: node verify-release.mjs EXPECTED_JSON OBSERVED_JSON ASSET_DIRECTORY');
    const [expected, observed] = await Promise.all(process.argv.slice(2, 4).map(async file => JSON.parse(await readFile(file, 'utf8'))));
    const report = await verifyRelease(expected, observed?.activeVersion, process.argv[4]);
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.status === 'PASS' ? 0 : 1;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 2;
  }
}
