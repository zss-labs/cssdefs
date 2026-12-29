// Checks what does not depend on the values: names, coverage, real code, cost.
import { createRequire } from 'node:module';
import { check, properties, report, shapes } from './tsc.mts';

const require = createRequire(import.meta.url);
const corpus: Record<string, string[]> = require('./corpus.json');

// A style can have the name of a property, at any depth.
const invalid = [
  (name: string) => `create({ ${name}: { padding: '4pxx' } });`,
  (name: string) => `create({ ${name}: { '::before': { display: 'blok' } } });`,
];
const valid = (name: string) => `create({ ${name}: { padding: '4px' } });`;
['nested', 'capsule'].forEach((shape, i) => {
  const lines = properties.flatMap(({ key }) => [
    ...invalid.map((line) => line(key)),
    valid(key),
  ]);
  const { failed } = check(`names-${shape}.ts`, shapes[i], lines);
  report(
    `Style names, ${shape}`,
    lines.filter(
      (line, n) =>
        failed.has(n) === (line === valid(properties[Math.floor(n / 3)].key)),
    ),
  );
});

// No property accepts anything.
const garbage = properties.map(
  ({ key }) => `create({ a: { ${key}: '9zz' } });`,
);
const rejected = check('garbage.ts', shapes[0], garbage).failed;
report(
  'Properties that accept anything',
  garbage.filter((_, i) => !rejected.has(i)),
);

// Values from real code
const values = Object.entries(corpus).flatMap(([key, list]) =>
  list.map((value) => `create({ a: { ${key}: ${JSON.stringify(value)} } });`),
);
const real = check('corpus.ts', shapes[0], values);
report(
  'Real values rejected',
  [...real.failed].map((i) => values[i]),
);

// The number of instantiations is the same on every machine, unlike the time.
const text = '1px solid rebeccapurple';
const typing = [...text].map(
  (_, i) => `create({ a: { border: '${text.slice(0, i + 1)}' } });`,
);
// Line breaks and tabs together once made the types grow without an end.
const indented = Array.from({ length: 12 }, (_, i) => {
  const lines = [...Array(i).fill('opacity 1s'), 'color 2sx'];
  const value = `\n\t\t${lines.join(',\n\t\t')}\n\t`;
  return `create({ a: { transition: ${JSON.stringify(value)} } });`;
});
const limits = {
  'one valid value': [real.instantiations / values.length, 550],
  'one unfinished value': [
    check('typing.ts', shapes[0], typing).instantiations / typing.length,
    27_000,
  ],
  'one unfinished value over several lines': [
    check('indented.ts', shapes[0], indented).instantiations / indented.length,
    270_000,
  ],
};
for (const [name, [used, limit]] of Object.entries(limits)) {
  console.log(`Instantiations for ${name}: ${Math.round(used)} of ${limit}`);
  if (used > limit) process.exitCode = 1;
}
