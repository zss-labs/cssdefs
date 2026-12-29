import fs from 'node:fs';
import path from 'node:path';
import prettier from 'prettier';
import {
  basicTypes,
  newestSyntax,
  parse as parseSyntax,
  propertySyntax,
  typeSyntax,
} from './syntaxes.mts';

const root = path.join(import.meta.dirname, '..');

type SyntaxNode = {
  type: string;
  name: string;
  value: string;
  combinator: ' ' | '|' | '||' | '&&';
  terms: SyntaxNode[];
  term: SyntaxNode;
  min: number;
  max: number;
  comma: boolean;
  opts: { type: string; min: number | string | null } | null;
};

// `words` holds the types of a node that is always one word, so that
// alternatives collapse into a single union. Everything else is a tuple type.
type Result = { words: Set<string> } | { tuple: string };

const grammar = new Map<string, string>();
const used = new Set<string>();
const parse = (syntax: string) => parseSyntax(syntax) as SyntaxNode;
const words = (...types: string[]): Result => ({ words: new Set(types) });
const show = (result: Result): string =>
  'tuple' in result
    ? result.tuple
    : `['t', ${[...result.words].join(' | ') || 'never'}]`;

const define = (key: string, syntax: () => string): string => {
  if (!grammar.has(key)) {
    grammar.set(key, '');
    grammar.set(key, show(convert(parse(syntax()), new Set())));
  }
  return `['r', '${key}']`;
};

function typeSyntaxOf(name: string): string {
  const syntax = typeSyntax(name);
  if (!syntax) throw new Error(`No syntax for <${name}>`);
  used.add(syntax);
  return syntax;
}

function propertySyntaxOf(name: string): string {
  const syntax = propertySyntax(name);
  if (!syntax) throw new Error(`No syntax for <'${name}'>`);
  used.add(syntax);
  return syntax;
}

function singleWord(name: string, seen: Set<string>): Set<string> | null {
  if (name.endsWith('()')) return new Set();
  if (basicTypes.has(name)) return new Set([`Basic['${name}']`]);
  if (seen.has(name)) return null;
  const result = convert(parse(typeSyntaxOf(name)), new Set([...seen, name]));
  return 'words' in result ? result.words : null;
}

function convertType(name: string, seen: Set<string>): Result {
  const found = singleWord(name, seen);
  if (!found) return { tuple: define(`s:${name}`, () => typeSyntaxOf(name)) };
  if (found.size <= 4) return { words: found };
  grammar.set(`u:${name}`, `['t', ${[...found].join(' | ')}]`);
  return words(`Grammar['u:${name}'][1]`);
}

function convertMultiplier(node: SyntaxNode, seen: Set<string>): Result {
  const term = convert(node.term, seen);
  if (node.min === 1 && node.max === 1) return term;
  if (node.min === 0 && node.max === 1) {
    return { tuple: `['?', ${show(term)}]` };
  }
  const count = (length: number) => `[${Array(length).fill(0).join(', ')}]`;
  const max = node.max > 0 && node.max <= 9 ? count(node.max) : '0';
  return {
    tuple: `['*', ${show(term)}, ${count(node.min)}, ${max}, ${node.comma ? 1 : 0}]`,
  };
}

// Drops `name( ... )`, whose contents are not checked.
function withoutFunctions(terms: SyntaxNode[]): (SyntaxNode | null)[] {
  const kept: (SyntaxNode | null)[] = [];
  for (let i = 0; i < terms.length; i++) {
    if (terms[i].type !== 'Function') {
      kept.push(terms[i]);
      continue;
    }
    for (let depth = 1; depth > 0 && ++i < terms.length;) {
      if (terms[i].type === 'Function') depth++;
      if (terms[i].type === 'Token' && terms[i].value === ')') depth--;
    }
    kept.push(null);
  }
  return kept;
}

const canBeEmpty = (node: SyntaxNode | null): boolean =>
  node?.type === 'Multiplier' && (node.min === 0 || canBeEmpty(node.term));

// `a? , b` and `a , b?` lose the comma together with the empty side.
function joinCommas(terms: (SyntaxNode | null)[]): (SyntaxNode | null)[] {
  const present = (node: SyntaxNode): SyntaxNode =>
    node.min === 0 && node.max === 1 ? node.term : { ...node, min: 1 };
  const optional = (...group: SyntaxNode[]) =>
    ({
      type: 'Multiplier',
      min: 0,
      max: 1,
      comma: false,
      term: { type: 'Group', combinator: ' ', terms: group },
    }) as SyntaxNode;
  let joined = terms;
  const [first, second] = joined;
  if (second?.type === 'Comma' && canBeEmpty(first)) {
    joined = [optional(present(first!), second), ...joined.slice(2)];
  }
  const last = joined.at(-1) ?? null;
  const comma = joined.at(-2);
  if (comma?.type === 'Comma' && canBeEmpty(last)) {
    joined = [...joined.slice(0, -2), optional(comma, present(last!))];
  }
  return joined;
}

function convertGroup(node: SyntaxNode, seen: Set<string>): Result {
  let terms = withoutFunctions(node.terms);
  if (node.combinator === ' ') terms = joinCommas(terms);
  const results = terms.map((term) => (term ? convert(term, seen) : words()));
  if (results.length === 1) return results[0];
  if (node.combinator !== '|') {
    const kind = node.combinator === ' ' ? '>' : node.combinator;
    return { tuple: `['${kind}', ${results.map(show).join(', ')}]` };
  }
  const single = new Set<string>();
  const rest: string[] = [];
  for (const result of results) {
    if ('words' in result) result.words.forEach((word) => single.add(word));
    else rest.push(result.tuple);
  }
  if (rest.length === 0) return { words: single };
  if (single.size > 0) rest.unshift(show({ words: single }));
  return { tuple: `['|', ${rest.join(', ')}]` };
}

function convert(node: SyntaxNode, seen: Set<string>): Result {
  switch (node.type) {
    case 'Keyword':
      return words(`'${node.name.toLowerCase()}'`);
    case 'Token':
      return words(JSON.stringify(node.value));
    case 'String':
      return words(JSON.stringify(node.value.replace(/^'|'$/g, '')));
    case 'Comma':
      return words("','");
    case 'Type':
      return convertType(node.name, seen);
    case 'Property':
      return {
        tuple: define(`p:${node.name}`, () => propertySyntaxOf(node.name)),
      };
    case 'Multiplier':
      return convertMultiplier(node, seen);
    case 'Group':
      return convertGroup(node, seen);
  }
  throw new Error(`Unknown syntax node ${node.type}`);
}

// Functions that any property can take, so no syntax names them
const commonFunctions =
  'abs acos alpha asin atan atan2 attr calc calc-mix calc-size clamp color-layers content contrast-color cos device-cmyk env exp filter first-valid hypot ident if inherit interpolate leader log max min mod pow progress random random-item rem round sibling-count sibling-index sign sin sqrt src string stripes tan target-counter target-counters target-text toggle type url var';

// Whether a node can take no words at all
function optional(node: SyntaxNode | null, seen: Set<string>): boolean {
  if (!node) return false;
  if (node.type === 'Multiplier') {
    return node.min === 0 || optional(node.term, seen);
  }
  if (node.type === 'Group') {
    const terms = withoutFunctions(node.terms);
    return node.combinator === '|'
      ? terms.some((term) => optional(term, seen))
      : terms.every((term) => optional(term, seen));
  }
  const syntax = referenced(node, seen);
  return !!syntax && optional(parse(syntax), new Set([...seen, id(node)]));
}

const id = (node: SyntaxNode) => `${node.type} ${node.name}`;
function referenced(node: SyntaxNode, seen: Set<string>): string | undefined {
  if (seen.has(id(node))) return undefined;
  if (node.type === 'Property') return propertySyntaxOf(node.name);
  if (node.type !== 'Type' || node.name.endsWith('()')) return undefined;
  return basicTypes.has(node.name) ? undefined : typeSyntaxOf(node.name);
}

// The words that are a whole value of a node on their own
function wordsAlone(node: SyntaxNode | null, seen: Set<string>): string[] {
  if (!node) return [];
  if (node.type === 'Multiplier') {
    return node.min <= 1 || optional(node.term, seen)
      ? wordsAlone(node.term, seen)
      : [];
  }
  if (node.type === 'Group') {
    let terms = withoutFunctions(node.terms);
    if (node.combinator === ' ') terms = joinCommas(terms);
    const either = node.combinator === '|' || node.combinator === '||';
    return terms.flatMap((term, i) =>
      either || terms.every((other, j) => i === j || optional(other, seen))
        ? wordsAlone(term, seen)
        : [],
    );
  }
  if (node.type === 'Property' || node.type === 'Type') {
    if (node.type === 'Type') {
      const result = convertType(node.name, new Set());
      if ('words' in result) return [...result.words];
    }
    const syntax = referenced(node, seen);
    return syntax
      ? wordsAlone(parse(syntax), new Set([...seen, id(node)]))
      : [];
  }
  const result = convert(node, new Set());
  return 'words' in result ? [...result.words] : [];
}

const numericTypes = new Set([
  'length',
  'percentage',
  'length-percentage',
  'number',
  'integer',
  'angle',
  'angle-percentage',
  'time',
  'flex',
  'resolution',
  'frequency',
]);

// The numeric types a property can hold outside of functions
function numericsOf(
  node: SyntaxNode,
  positive = false,
  seen = new Set<string>(),
): { type: string; positive: boolean }[] {
  if (node.type === 'Group') {
    return withoutFunctions(node.terms).flatMap((term) =>
      term ? numericsOf(term, positive, seen) : [],
    );
  }
  if (node.type === 'Multiplier') return numericsOf(node.term, positive, seen);
  if (node.type !== 'Type' && node.type !== 'Property') return [];
  if (node.type === 'Type' && node.opts?.type === 'Range') {
    positive ||= parseFloat(String(node.opts.min)) >= 0;
  }
  if (node.type === 'Type' && numericTypes.has(node.name)) {
    return [{ type: node.name, positive }];
  }
  // The specification forbids negative widths in prose only
  positive ||= node.name === 'line-width';
  const id = `${node.type} ${node.name} ${positive}`;
  if (seen.has(id) || node.name.endsWith('()') || basicTypes.has(node.name)) {
    return [];
  }
  seen.add(id);
  return numericsOf(
    parse(newestSyntax(node.type as 'Type' | 'Property', node.name)),
    positive,
    seen,
  );
}

export async function generateCheck(
  properties: { key: string; name: string }[],
) {
  for (const { name } of properties) {
    define(`p:${name}`, () => propertySyntaxOf(name));
  }
  const numerics = properties.map(({ key, name }) => ({
    key,
    types: numericsOf(parse(newestSyntax('Property', name))),
  }));
  const keysWhere = (
    test: (type: { type: string; positive: boolean }) => boolean,
  ) =>
    numerics
      .filter(({ types }) => types.length > 0 && types.every(test))
      .map(({ key }) => `'${key}'`)
      .join(' | ');
  const words = properties.map(({ key, name }) => {
    const alone = new Set(wordsAlone(parse(propertySyntaxOf(name)), new Set()));
    return `${key}: ${[...alone].join(' | ') || 'never'};`;
  });
  const functions = new Set(commonFunctions.split(' '));
  for (const syntax of used) {
    for (const [, name] of syntax.matchAll(/(?<![\w-])([a-z][\w-]*)\(/gi)) {
      functions.add(name.toLowerCase());
    }
  }
  const engine = fs
    .readFileSync(path.join(root, 'src/check.ts'), 'utf8')
    .replace(/^\/\/.*\nimport [^;]*;\n+/, '');
  const output = path.join(root, 'check.d.ts');
  fs.writeFileSync(
    output,
    await prettier.format(
      `// Generated by scripts/check.mts. Do not edit.

${engine}
interface Grammar {
${[...grammar].map(([key, type]) => `'${key}': ${type};`).join('\n')}
}
type FunctionName = ${[...functions]
        .sort()
        .map((name) => `'${name}'`)
        .join(' | ')};
type NonNegative = ${keysWhere(({ positive }) => positive)};
type IntegerOnly = ${keysWhere(({ type }) => type === 'integer')};
interface Words {
${words.join('\n')}
}
export interface Properties {
${properties.map(({ key, name }) => `${key}: Grammar['p:${name}'];`).join('\n')}
}
`,
      { ...(await prettier.resolveConfig(output)), filepath: output },
    ),
  );
  console.log(
    `${properties.length} properties and ${grammar.size} grammar nodes written to ${output}`,
  );
}
