import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const csstree = require('css-tree') as {
  definitionSyntax: {
    parse: (syntax: string) => SyntaxNode;
    generate: (node: SyntaxNode) => string;
  };
};
const properties = require('mdn-data/css/properties.json') as Record<
  string,
  { syntax: string; status: string }
>;
const syntaxes = require('mdn-data/css/syntaxes.json') as Record<
  string,
  { syntax: string }
>;
const webref = require('@webref/css/css.json') as {
  properties: { name: string; syntax?: string; legacyAliasOf?: string }[];
  types: { name: string; syntax?: string }[];
};
const bcd = require('@mdn/browser-compat-data') as {
  css: {
    properties: Record<string, Feature>;
  };
};

type Feature = {
  __compat?: { support: Record<string, Support | Support[]> };
} & { [keyword: string]: Feature | undefined };

type Support = {
  version_added?: string | boolean | null;
  version_removed?: string;
  flags?: unknown[];
  prefix?: string;
  alternative_name?: string;
  partial_implementation?: boolean;
} | null;

const ships = (entry: Support) =>
  !!entry &&
  typeof entry.version_added === 'string' &&
  entry.version_added !== 'preview' &&
  !entry.version_removed &&
  !entry.flags &&
  !entry.prefix &&
  !entry.alternative_name &&
  !entry.partial_implementation;

const webrefProperties = new Map(
  webref.properties.map((property) => [property.name, property.syntax]),
);
const webrefTypes = new Map(
  webref.types
    .filter((type) => type.syntax)
    .map((type) => [type.name, { syntax: type.syntax! }]),
);

export const propertySyntaxes: Record<string, string> = Object.fromEntries(
  Object.entries(properties).map(([name, data]) => [name, data.syntax]),
);
for (const [name, feature] of Object.entries(bcd.css.properties)) {
  if (
    name.startsWith('-') ||
    name === 'custom-property' ||
    name in propertySyntaxes
  ) {
    continue;
  }
  if (
    !['chrome', 'firefox', 'safari'].some((browser) =>
      [feature.__compat?.support[browser] ?? null].flat().some(ships),
    )
  ) {
    continue;
  }
  propertySyntaxes[name] = webrefProperties.get(name) ?? '<any-value>';
}
for (const [name, feature] of Object.entries(bcd.css.properties)) {
  const browsers = ['chrome', 'firefox', 'safari'];
  if (
    browsers.some((browser) =>
      [feature.__compat?.support[browser] ?? null].flat().some(ships),
    )
  ) {
    continue;
  }
  for (const browser of browsers) {
    for (const entry of [feature.__compat?.support[browser] ?? null].flat()) {
      const alias = entry?.alternative_name;
      if (!alias || alias.startsWith('-') || alias in propertySyntaxes) {
        continue;
      }
      if (!ships({ ...entry, alternative_name: undefined })) continue;
      propertySyntaxes[alias] =
        webrefProperties.get(alias) ??
        propertySyntaxes[name] ??
        webrefProperties.get(name) ??
        '<any-value>';
    }
  }
}

export type SyntaxNode = {
  type: string;
  name?: string;
  combinator?: string;
  terms?: SyntaxNode[];
  term?: SyntaxNode;
  min?: number;
  max?: number;
  comma?: boolean;
};

const prefixed: Record<string, string> = {
  '-webkit-tap-highlight-color':
    properties['-webkit-tap-highlight-color'].syntax,
  '-webkit-mask-image': properties['-webkit-mask-image'].syntax,
  '-webkit-text-fill-color': properties['-webkit-text-fill-color'].syntax,
  '-webkit-text-stroke': properties['-webkit-text-stroke'].syntax,
  '-webkit-text-stroke-width': properties['-webkit-text-stroke-width'].syntax,
  '-webkit-text-stroke-color': properties['-webkit-text-stroke-color'].syntax,
  '-webkit-line-clamp': properties['-webkit-line-clamp'].syntax,
  '-ms-overflow-style': properties['-ms-overflow-style'].syntax,
  '-webkit-font-smoothing': 'auto | none | antialiased | subpixel-antialiased',
  '-webkit-background-clip': 'border-box | padding-box | content-box | text',
  '-webkit-box-orient': 'horizontal | vertical | inline-axis | block-axis',
};

const parsed = new Map<string, SyntaxNode>();
export const parse = (syntax: string) => {
  let node = parsed.get(syntax);
  if (!node) {
    node = csstree.definitionSyntax.parse(syntax);
    parsed.set(syntax, node);
  }
  return node;
};

export const sources = Object.entries(propertySyntaxes)
  .filter(([name]) => !name.startsWith('-') && name !== 'all')
  .concat(Object.entries(prefixed));

const webrefFirstTypes = new Set(['text-edge']);

export const typeDefinition = (name: string) =>
  webrefFirstTypes.has(name)
    ? (webrefTypes.get(name) ?? syntaxes[name])
    : (syntaxes[name] ?? webrefTypes.get(name));

// Defined by hand in src/check.ts
export const basicTypes = new Set([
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
  'hex-color',
  'custom-property-name',
  'dashed-ident',
  'custom-ident',
  'ident',
  'string',
  'url',
  'url-token',
  'any-value',
  'declaration-value',
  'zero',
]);

// Keywords that a browser ships before MDN lists them
const legacyNames = new Map(
  webref.properties.map((property) => [property.name, property.legacyAliasOf]),
);
const shippedKeywords = (name: string, syntax: string) => {
  const webrefSyntax = webrefProperties.get(name);
  if (!webrefSyntax || syntax === '<any-value>') return [];
  let node: SyntaxNode;
  try {
    node = parse(webrefSyntax);
  } catch {
    return [];
  }
  const terms =
    node.type === 'Group' && node.combinator === '|' ? node.terms! : [node];
  const feature = bcd.css.properties[legacyNames.get(name) ?? name];
  return terms
    .filter(({ type }) => type === 'Keyword')
    .map((term) => term.name!)
    .filter(
      (keyword) =>
        !new RegExp(`(?<![\\w-])${keyword}(?![\\w-])`).test(syntax) &&
        ['chrome', 'firefox', 'safari'].some((browser) =>
          [feature?.[keyword]?.__compat?.support[browser] ?? null]
            .flat()
            .some(ships),
        ),
    );
};
for (const source of sources) {
  const [name, syntax] = source;
  source[1] = [syntax, ...shippedKeywords(name, syntax)].join(' | ');
  if (name in propertySyntaxes) propertySyntaxes[name] = source[1];
}

const mdnSyntax = (kind: 'Type' | 'Property', name: string) =>
  kind === 'Type' ? syntaxes[name]?.syntax : declared[name];
const webrefSyntax = (kind: 'Type' | 'Property', name: string) =>
  kind === 'Type' ? webrefTypes.get(name)?.syntax : webrefProperties.get(name);

const declared: Record<string, string> = {
  ...propertySyntaxes,
  ...Object.fromEntries(sources),
  // Only <any-value> in the data
  'buffered-rendering': 'auto | dynamic | static',
  'color-rendering': 'auto | optimizeSpeed | optimizeQuality',
};
// The hot spot of <cursor-image>, missing from the data
const missingTypes: Record<string, string> = { x: '<number>', y: '<number>' };

// webref can refer to types that only its prose defines
const resolved = new Map<string, boolean>();
const resolves = (syntax: string): boolean => {
  if (!resolved.has(syntax)) {
    resolved.set(syntax, true);
    let node: SyntaxNode | undefined;
    try {
      node = parse(syntax);
    } catch {}
    resolved.set(syntax, !!node && nodeResolves(node));
  }
  return resolved.get(syntax)!;
};
const nodeResolves = (node: SyntaxNode): boolean => {
  if (node.term) return nodeResolves(node.term);
  if (node.terms) return node.terms.every(nodeResolves);
  if (node.type !== 'Type' && node.type !== 'Property') return true;
  const name = node.name!;
  if (node.type === 'Type' && (basicTypes.has(name) || name.endsWith('()'))) {
    return true;
  }
  if (node.type === 'Type' && missingTypes[name]) return true;
  return [mdnSyntax(node.type, name), webrefSyntax(node.type, name)].some(
    (syntax) => syntax && resolves(syntax),
  );
};

const alternatives = (syntax: string) => {
  const node = parse(syntax);
  const terms =
    node.type === 'Group' && node.combinator === '|' ? node.terms! : [node];
  return terms.map((term) => csstree.definitionSyntax.generate(term));
};
const withoutRange = (syntax: string) =>
  syntax.replace(/ \[[^\]]*,[^\]]*\]>/g, '>');

// MDN is behind the specifications and webref lacks legacy values, so a value
// is valid when either of them has it.
const mergeSyntax = (kind: 'Type' | 'Property', name: string) => {
  const mdn = mdnSyntax(kind, name);
  const webref = webrefSyntax(kind, name);
  if (!webref || !resolves(webref)) return mdn;
  if (!mdn || mdn === '<any-value>') return webref;
  const known = alternatives(mdn);
  const seen = new Set(known.map(withoutRange));
  const added = alternatives(webref).filter(
    (term) => !seen.has(withoutRange(term)),
  );
  return added.length > 0 ? [...known, ...added].join(' | ') : mdn;
};

const merged = new Map<string, string | undefined>();
const syntaxOf = (kind: 'Type' | 'Property', name: string) => {
  const key = `${kind} ${name}`;
  if (!merged.has(key)) merged.set(key, mergeSyntax(kind, name));
  return merged.get(key);
};
export const propertySyntax = (name: string) => syntaxOf('Property', name);
export const typeSyntax = (name: string) =>
  syntaxOf('Type', name) ?? missingTypes[name];

// The ranges of webref are the current ones
export const newestSyntax = (kind: 'Type' | 'Property', name: string) => {
  const webref = webrefSyntax(kind, name);
  return webref && resolves(webref)
    ? webref
    : (mdnSyntax(kind, name) ?? missingTypes[name]);
};
