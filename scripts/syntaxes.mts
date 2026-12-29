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
