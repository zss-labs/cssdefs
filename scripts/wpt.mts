// Collects the values of web-platform-tests into test/wpt/values.json.
// Usage: node scripts/wpt.mts <a checkout of web-platform-tests/wpt>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { properties } from '../test/tsc.mts';

const checkout = process.argv[2];
const git = (...args: string[]) =>
  execFileSync('git', args, {
    cwd: checkout,
    encoding: 'utf8',
    maxBuffer: 1e9,
  }).trim();

const keys = new Map(properties.map(({ key, name }) => [name, key]));
const text = `("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*')`;
const call = new RegExp(
  `test_(valid|invalid)_value\\(\\s*${text}\\s*,\\s*${text}`,
  'g',
);
const read = (literal: string): string | undefined => {
  const body = literal
    .slice(1, -1)
    .replace(/\\'/g, "'")
    .replace(/(?<!\\)"/g, '\\"');
  try {
    return JSON.parse(`"${body}"`);
  } catch {
    return undefined;
  }
};

const values = {
  valid: new Map<string, Set<string>>(),
  invalid: new Map<string, Set<string>>(),
};
const files = git('ls-files', 'css')
  .split('\n')
  .filter(
    (file) => /parsing\/.*\.(html|js)$/.test(file) && !/tentative/.test(file),
  )
  .map((file) => path.join(checkout, file))
  .filter((file) => fs.existsSync(file));
for (const file of files) {
  const source = fs
    .readFileSync(file, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  for (const [, kind, name, value] of source.matchAll(call)) {
    const key = keys.get(read(name) ?? '');
    const written = read(value);
    if (!key || written === undefined) continue;
    // The types do not look inside functions and quotes.
    if (kind === 'invalid' && /[("'\\]/.test(written)) continue;
    const group = values[kind as 'valid' | 'invalid'];
    if (!group.has(key)) group.set(key, new Set());
    group.get(key)!.add(written);
  }
}

const sorted = (group: Map<string, Set<string>>) =>
  Object.fromEntries(
    [...group]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, set]) => [key, [...set].sort()]),
  );
fs.writeFileSync(
  path.join(import.meta.dirname, '../test/wpt/values.json'),
  `${JSON.stringify(
    {
      commit: git('rev-parse', 'HEAD'),
      valid: sorted(values.valid),
      invalid: sorted(values.invalid),
    },
    null,
    2,
  )}\n`,
);
