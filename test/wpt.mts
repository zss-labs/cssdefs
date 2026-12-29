// Compares the types with the values of web-platform-tests.
import { createRequire } from 'node:module';
import { check, report } from './tsc.mts';

const require = createRequire(import.meta.url);
type Values = Record<string, string[]>;
const {
  valid,
  invalid,
}: { valid: Values; invalid: Values } = require('./wpt/values.json');
// The differences accepted so far. Only new ones fail.
const known: {
  rejected: string[];
  accepted: string[];
} = require('./wpt/known.json');

const flat = (values: Values, isValid: boolean) =>
  Object.entries(values).flatMap(([key, list]) =>
    list.map((value) => ({ key, value, isValid })),
  );
const cases = [...flat(valid, true), ...flat(invalid, false)];
const { failed } = check(
  'wpt.ts',
  "import type { IsValid } from '../../check.d.ts';",
  cases.map(
    ({ key, value, isValid }, i) =>
      `declare const a${i}: IsValid<'${key}', ${JSON.stringify(value)}>; const b${i}: ${isValid} = a${i};`,
  ),
);
const wrong = (isValid: boolean, except: string[]) =>
  [...failed]
    .map((i) => cases[i])
    .filter((item) => item.isValid === isValid)
    .map(({ key, value }) => `${key}: ${value}`)
    .filter((line) => !except.includes(line));

console.log(`${cases.length} values of web-platform-tests`);
report('Valid values rejected', wrong(true, known.rejected));
report('Invalid values accepted', wrong(false, known.accepted));
