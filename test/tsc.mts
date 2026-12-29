import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
export const root = path.join(import.meta.dirname, '..');
const directory = path.join(import.meta.dirname, '.tmp');

// The examples of README.md, which a library copies: [nested, capsule]
export const shapes = [
  ...fs
    .readFileSync(path.join(root, 'README.md'), 'utf8')
    .matchAll(/```ts\n([\s\S]*?)```/g),
]
  .map(([, code]) => code)
  .filter((code) => code.includes('cssdefs/check'))
  .map((code) => code.replace("'cssdefs/check'", "'../../check.d.ts'"));

export const properties = [
  ...fs
    .readFileSync(path.join(root, 'check.d.ts'), 'utf8')
    .matchAll(/^ {2}(\w+): Grammar\['p:([\w-]+)'\];/gm),
].map(([, key, name]) => ({ key, name }));

// Checks a file made of `header` and one line per case. Returns the cases with
// an error, and how many types TypeScript had to instantiate.
export function check(file: string, header: string, lines: string[]) {
  fs.mkdirSync(directory, { recursive: true });
  const start = header.split('\n').length;
  fs.writeFileSync(
    path.join(directory, file),
    `${header}\n${lines.join('\n')}\nexport {};\n`,
  );
  const { stdout } = spawnSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      ...'--ignoreConfig --noEmit --strict --target es2022 --module esnext'.split(
        ' ',
      ),
      ...'--moduleResolution bundler --allowImportingTsExtensions'.split(' '),
      ...'--extendedDiagnostics --pretty false'.split(' '),
      path.join(directory, file),
    ],
    { encoding: 'utf8', maxBuffer: 1e9 },
  );
  const failed = new Set<number>();
  for (const line of stdout.split('\n')) {
    if (!/ error |^error /.test(line)) continue;
    const index = Number(line.match(/\((\d+),/)?.[1] ?? 0) - start - 1;
    if (!line.includes(file) || index < 0) throw new Error(line);
    failed.add(index);
  }
  const instantiations = Number(stdout.match(/Instantiations:\s+(\d+)/)?.[1]);
  if (!instantiations) throw new Error(`tsc did not finish: ${stdout}`);
  return { failed, instantiations };
}

export function report(title: string, wrong: string[]) {
  console.log(`${title}: ${wrong.length} wrong`);
  if (wrong.length === 0) return;
  console.log(
    wrong
      .slice(0, 40)
      .map((line) => `  ${line}`)
      .join('\n'),
  );
  process.exitCode = 1;
}
