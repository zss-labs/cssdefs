// Compares the types with the lexer of css-tree on generated values.
import { createRequire } from 'node:module';
import {
  propertySyntax,
  propertySyntaxes,
  typeSyntax,
} from '../scripts/syntaxes.mts';
import { check, properties, report } from './tsc.mts';

const require = createRequire(import.meta.url);
const csstree = require('css-tree');

const allNames = new Set([
  ...Object.keys(propertySyntaxes),
  ...properties.map(({ name }) => name),
]);
// A Set visits the names added on the way
for (const name of allNames) {
  for (const [, other] of propertySyntax(name)!.matchAll(/<'([\w-]+)'/g)) {
    if (propertySyntax(other)) allNames.add(other);
  }
}
const samples: Record<string, string[]> = {
  length: ['1px', '2.5rem', '0'],
  percentage: ['50%'],
  'length-percentage': ['3px', '20%', '0'],
  number: ['1', '0.5'],
  integer: ['2', '1'],
  angle: ['45deg'],
  'angle-percentage': ['30deg'],
  time: ['200ms', '1s'],
  flex: ['1fr'],
  resolution: ['2dppx'],
  color: ['red', '#123456', '#fff'],
  'custom-ident': ['foo'],
  ident: ['foo'],
  zero: ['0'],
};
const written: Record<string, string[]> = {
  animation: ['spin 1s linear infinite', 'fade 200ms ease-in-out both, x 1s'],
  background: ['white', 'red', '#eee'],
  color: ['currentColor', 'transparent'],
  flex: ['1', 'none', '1 1 auto', '0 0 100px'],
  font: ['12px arial', 'bold 1rem/1.2 a, b'],
  'font-family': ['Inter, system-ui, sans-serif'],
  'grid-area': ['1 / 2 / 3 / 4', 'header'],
  'grid-template-columns': ['1fr auto 2fr', 'none'],
  margin: ['auto', '0 auto', '1px 2px 3px 4px'],
  'aspect-ratio': ['1 / 1', '16/9', 'auto'],
  'border-radius': ['50%', '1px 2px / 3px'],
  transition: ['opacity 0.2s ease-in, transform 1s'],
  'text-decoration': ['underline dotted red'],
};

let seed = 7;
const random = (size: number) => (seed = (seed * 16807) % 2147483647) % size;
const pick = <T,>(items: T[]): T => items[random(items.length)];
const parse = (syntax: string | undefined) => {
  if (!syntax) throw new Error('No syntax');
  return csstree.definitionSyntax.parse(syntax);
};

// Throws on the values that the types skip, such as functions.
function sample(node: any, depth: number): string {
  if (depth > 14) throw new Error('Too deep');
  switch (node.type) {
    case 'Keyword':
      return node.name;
    case 'Token':
    case 'Comma':
      return node.value ?? ',';
    case 'Type':
      return samples[node.name]
        ? pick(samples[node.name])
        : sample(parse(typeSyntax(node.name)), depth + 1);
    case 'Property':
      return sample(parse(propertySyntax(node.name)), depth + 1);
    case 'Multiplier': {
      const most = Math.min(node.max || node.min + 2, node.min + 2);
      const length = node.min + random(most - node.min + 1);
      return Array.from({ length }, () => sample(node.term, depth + 1))
        .filter(Boolean)
        .join(node.comma ? ', ' : ' ');
    }
    case 'Group': {
      if (node.combinator === '|') return sample(pick(node.terms), depth + 1);
      let terms = [...node.terms];
      if (node.combinator === '||') {
        terms = terms.filter(() => random(2));
        if (terms.length === 0) terms = [pick(node.terms)];
      }
      if (node.combinator !== ' ') terms.sort(() => random(3) - 1);
      return terms
        .map((term) => sample(term, depth + 1))
        .filter(Boolean)
        .join(' ');
    }
  }
  throw new Error(`Skipped ${node.type}`);
}

const { lexer } = csstree.fork({
  properties: Object.fromEntries(
    [...allNames].map((name) => [name, propertySyntax(name)]),
  ),
  types: { x: '<number>', y: '<number>' },
});
const accepts = (name: string, value: string): boolean => {
  try {
    const ast = csstree.parse(value, { context: 'value' });
    return !lexer.matchProperty(name, ast).error;
  } catch {
    return false;
  }
};

const cases: { key: string; value: string; valid: boolean }[] = [];
const sampled = new Set<string>();
for (const { key, name } of properties) {
  const seen = new Set(written[name]);
  for (let i = 0; i < 14 && seen.size < 5; i++) {
    try {
      seen.add(sample(parse(propertySyntax(name)), 0).trim());
    } catch {}
  }
  for (const value of seen) {
    if (!value || value.length > 120 || !accepts(name, value)) continue;
    if (/-(webkit|moz|ms)-/.test(value)) continue;
    sampled.add(key);
    cases.push({ key, value, valid: true });
    for (const broken of [`${value} 9zz`, `9${value}zz`]) {
      cases.push({ key, value: broken, valid: accepts(name, broken) });
    }
  }
}

const { failed } = check(
  'values.ts',
  "import type { IsValid } from '../../check.d.ts';",
  cases.map(
    ({ key, value, valid }, i) =>
      `declare const a${i}: IsValid<'${key}', ${JSON.stringify(value)}>; const b${i}: ${valid} = a${i};`,
  ),
);
const wrong = [...failed].map((i) => cases[i]);
const show = ({ key, value }: (typeof cases)[number]) => `${key}: ${value}`;
console.log(
  `${cases.length} values, ${sampled.size} of ${properties.length} properties`,
);
report('Valid values rejected', wrong.filter((c) => c.valid).map(show));
report('Invalid values accepted', wrong.filter((c) => !c.valid).map(show));
