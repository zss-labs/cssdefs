// Copied to the top of check.d.ts by scripts/check.mts, above the grammar.
import type {
  FunctionName,
  Grammar,
  IntegerOnly,
  NonNegative,
  Properties,
  Words,
} from '../check.d.ts';

type LengthUnit =
  | 'px'
  | 'cm'
  | 'mm'
  | 'q'
  | 'in'
  | 'pc'
  | 'pt'
  | 'em'
  | 'rem'
  | 'ex'
  | 'rex'
  | 'cap'
  | 'rcap'
  | 'ch'
  | 'rch'
  | 'ic'
  | 'ric'
  | 'lh'
  | 'rlh'
  | `${'' | 's' | 'l' | 'd'}${'vw' | 'vh' | 'vi' | 'vb' | 'vmin' | 'vmax'}`
  | 'cqw'
  | 'cqh'
  | 'cqi'
  | 'cqb'
  | 'cqmin'
  | 'cqmax';
type Zero = '0' | '-0' | '+0' | '0.0';
type Letter =
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f'
  | 'g'
  | 'h'
  | 'i'
  | 'j'
  | 'k'
  | 'l'
  | 'm'
  | 'n'
  | 'o'
  | 'p'
  | 'q'
  | 'r'
  | 's'
  | 't'
  | 'u'
  | 'v'
  | 'w'
  | 'x'
  | 'y'
  | 'z'
  | '_';
type Word = `${Letter | '--' | `-${Letter}`}${string}`;
type HexDigit =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f';
type HexEnd = '' | `${' ' | ',' | '/' | '!' | '\n' | '\t'}${string}`;
type HexRun<S extends string, N extends 0[] = []> = S extends HexEnd
  ? N['length'] extends 3 | 4 | 6 | 8
    ? true
    : false
  : S extends `${HexDigit}${infer R}`
    ? HexRun<R, [...N, 0]>
    : false;
type HexValid<S extends string> = S extends `${string}#${infer R}`
  ? HexRun<R> extends true
    ? HexValid<R>
    : false
  : true;
interface Basic {
  length: `${number}${LengthUnit}` | Zero;
  percentage: `${number}%`;
  'length-percentage': `${number}${LengthUnit | '%'}` | Zero;
  number: `${number}`;
  integer: `${number}`;
  angle: `${number}${'deg' | 'grad' | 'rad' | 'turn'}` | Zero;
  'angle-percentage':
    `${number}${'deg' | 'grad' | 'rad' | 'turn' | '%'}` | Zero;
  time: `${number}${'s' | 'ms'}`;
  flex: `${number}fr`;
  resolution: `${number}${'dpi' | 'dpcm' | 'dppx' | 'x'}`;
  frequency: `${number}${'hz' | 'khz'}`;
  'hex-color': `#${string}`;
  'custom-property-name': `--${string}`;
  'dashed-ident': `--${string}`;
  'custom-ident': Word;
  ident: Word;
  string: `"${string}` | `'${string}`;
  url: never;
  'url-token': never;
  'any-value': string;
  'declaration-value': string;
  zero: Zero;
}
type Pad<
  S extends string,
  C extends string,
  O extends string = '',
> = S extends `${infer A}${C}${infer R}`
  ? Pad<R, C, `${O}${A} ${C} `>
  : `${O}${S}`;
type Split<
  S extends string,
  O extends string[] = [],
> = S extends `${infer A} ${infer R}`
  ? Split<R, A extends '' ? O : [...O, A]>
  : S extends ''
    ? O
    : [...O, S];
type PadBrackets<S extends string> = S extends `${string}[${string}`
  ? Pad<Pad<S, '['>, ']'>
  : S;
type Tokens<S extends string> = Split<
  PadBrackets<
    S extends `${string}${',' | '/'}${string}` ? Pad<Pad<S, ','>, '/'> : S
  >
>;
type Rest<N, T extends string[]> = N extends ['t', infer L]
  ? T extends [infer H, ...infer R extends string[]]
    ? H extends L
      ? R
      : never
    : never
  : N extends ['r', infer K extends keyof Grammar]
    ? Rest<Grammar[K], T>
    : N extends ['?', infer A]
      ? T | Rest<A, T>
      : N extends ['|', ...infer A]
        ? { [K in keyof A]: Rest<A[K], T> }[number]
        : N extends ['>', infer A, ...infer Q]
          ? Rest<A, T> extends infer R
            ? R extends string[]
              ? Q extends []
                ? R
                : Rest<['>', ...Q], R>
              : never
            : never
          : N extends ['||', ...infer A]
            ? AnyOf<A, Indexes<A>, T>
            : N extends ['&&', ...infer A]
              ? AllOf<A, Indexes<A>, T>
              : N extends [
                    '*',
                    infer A,
                    infer Lo extends 0[],
                    infer Hi,
                    infer C,
                  ]
                ? Repeat<A, Lo, Hi, C, T, 1>
                : never;
type Indexes<A extends unknown[]> = Exclude<keyof A, keyof unknown[]>;
type AnyOf<A, K, T extends string[], J = K> = K extends keyof A
  ? Rest<A[K], T> extends infer R
    ? R extends string[]
      ? R extends T
        ? never
        : | R
          | ([Exclude<J, K>] extends [never]
              ? never
              : AnyOf<A, Exclude<J, K>, R>)
      : never
    : never
  : never;
type AllOf<A, K, T extends string[], J = K> = K extends keyof A
  ? Rest<A[K], T> extends infer R
    ? R extends string[]
      ? [Exclude<J, K>] extends [never]
        ? R
        : AllOf<A, Exclude<J, K>, R>
      : never
    : never
  : never;
type Repeat<A, Lo extends 0[], Hi, C, T extends string[], F> =
  | (Lo extends [] ? T : never)
  | (Hi extends []
      ? never
      : (
            C extends 1
              ? F extends 1
                ? T
                : T extends [',', ...infer Q extends string[]]
                  ? Q
                  : never
              : T
          ) extends infer U
        ? U extends string[]
          ? Rest<A, U> extends infer R
            ? R extends string[]
              ? R extends U
                ? never
                : Repeat<
                    A,
                    Lo extends [0, ...infer L extends 0[]] ? L : [],
                    Hi extends [0, ...infer H] ? H : 0,
                    C,
                    R,
                    0
                  >
              : never
            : never
          : never
        : never);
type IsLiteral<S extends string> = {} extends Record<S, 1> ? false : true;
type Global = 'initial' | 'inherit' | 'unset' | 'revert' | 'revert-layer';
type Multiple = `${string}${' ' | ',' | '/' | '['}${string}`;
type Accepts<N, T extends string[]> = N extends [
  'r',
  infer K extends keyof Grammar,
]
  ? Accepts<Grammar[K], T>
  : N extends ['|', ...infer A]
    ? AcceptsFirst<A, T>
    : [] extends Rest<N, T>
      ? true
      : false;
type AcceptsFirst<A, T extends string[]> = A extends [infer H, ...infer R]
  ? Accepts<H, T> extends true
    ? true
    : AcceptsFirst<R, T>
  : false;
type Fallback<S extends string> =
  S extends `${string}${'(' | '"' | "'" | '\\' | '/*' | '--' | '-webkit-' | '-moz-' | '-ms-'}${string}`
    ? true
    : Split<Lowercase<S>> extends [Global]
      ? true
      : IsLiteral<S> extends false
        ? true
        : false;
type Ascii =
  | Letter
  | Uppercase<Letter>
  | Digit
  | '+'
  | '#'
  | '%'
  | ','
  | '/'
  | '['
  | ']'
  | '!'
  | '$'
  | '&'
  | '*'
  | ':'
  | ';'
  | '<'
  | '='
  | '>'
  | '?'
  | '@'
  | '^'
  | '`'
  | '{'
  | '|'
  | '}'
  | '~'
  | ')'
  | '\\'
  | '\r'
  | '\f';
type Spaced<S extends string> = S extends
  `${infer A}\n${infer B}` | `${infer A}\t${infer B}`
  ? Spaced<`${A} ${B}`>
  : S;
// A name can start with any letter outside of ASCII, too many to list.
type PlainNames<T extends string[]> = {
  [I in keyof T]: T[I] extends
    '' | '-' | `--${string}` | `${'' | '-'}${Ascii}${string}`
    ? T[I]
    : 'a';
};
// `inherit` and the like are only valid alone, even where a name can stand.
type MixesGlobal<T extends string[]> = T extends [
  unknown,
  unknown,
  ...unknown[],
]
  ? [Extract<T[number], Global>] extends [never]
    ? false
    : true
  : false;
type Match<K extends keyof Properties, S extends string> = S extends Multiple
  ? Tokens<S> extends infer T extends string[]
    ? MixesGlobal<T> extends true
      ? false
      : Accepts<Properties[K], T>
    : never
  : S extends Words[K]
    ? true
    : false;
// The name before a parenthesis, or '' for a group such as `calc(2 * (1px))`
type LastWord<S extends string> = S extends
  | `${string} ${infer R}`
  | `${string},${infer R}`
  | `${string}/${infer R}`
  | `${string}*${infer R}`
  | `${string}(${infer R}`
  | `${string})${infer R}`
  ? LastWord<R>
  : S;
type FunctionsValid<S extends string> = S extends `${infer A}(${infer R}`
  ? LastWord<Lowercase<A>> extends infer Name
    ? Name extends 'url' | 'src'
      ? true
      : Name extends FunctionName | '' | `-${string}`
        ? FunctionsValid<R>
        : false
    : never
  : true;
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.';
type Negative = `-${Digit}${string}`;
type InRange<K, S extends string> = K extends NonNegative
  ? S extends Negative | `${string}${' ' | ',' | '/'}${Negative}`
    ? false
    : K extends IntegerOnly
      ? S extends `${string}.${Digit}${string}`
        ? false
        : true
      : true
  : K extends IntegerOnly
    ? S extends `${string}.${Digit}${string}`
      ? false
      : true
    : true;
type Accepted<
  K extends keyof Properties,
  S extends string | number,
> = S extends number
  ? InRange<K, `${S}`>
  : S extends `${string}${'"' | "'"}${string}`
    ? true
    : S extends `${string}(${string}`
      ? FunctionsValid<S>
      : InRange<K, S & string> extends false
        ? IsLiteral<S & string> extends true
          ? false
          : true
        : HexValid<Lowercase<S & string>> extends false
          ? false
          : Match<K, Lowercase<S & string>> extends true
            ? true
            : S extends `${infer A}!important`
              ? Accepted<K, A>
              : S extends `${infer A}\n${infer B}`
                ? Accepted<K, `${A} ${B}`>
                : S extends `${infer A}\t${infer B}`
                  ? Accepted<K, `${A} ${B}`>
                  : Fallback<S & string>;
export type IsValid<
  K extends keyof Properties,
  S extends string | number,
> = S extends string
  ? Accepted<K, S> extends true
    ? true
    : Tokens<Spaced<S>> extends infer T extends string[]
      ? PlainNames<T> extends T
        ? false
        : Accepted<K, Join<PlainNames<T>>>
      : false
  : Accepted<K, S>;
type Keywords<N> = N extends ['t', infer L]
  ? L extends string
    ? {} extends Record<L, 1>
      ? never
      : L
    : never
  : N extends ['r', infer K extends keyof Grammar]
    ? Keywords<Grammar[K]>
    : N extends ['*', infer A, ...unknown[]]
      ? Keywords<A>
      : N extends [string, ...infer A]
        ? { [I in keyof A]: Keywords<A[I]> }[number]
        : never;
type Digits<
  S extends string,
  O extends string = '',
> = S extends `${infer A extends Digit | '-' | '+'}${infer R}`
  ? Digits<R, `${O}${A}`>
  : O;
type Unit =
  | 'px'
  | 'em'
  | 'rem'
  | '%'
  | 'vw'
  | 'vh'
  | 'dvh'
  | 'svh'
  | 'ch'
  | 'fr'
  | 'ms'
  | 's'
  | 'deg'
  | 'turn';
// Only the keywords with the same first letter: more of them would slow down
// the editor on every unfinished value.
type Fix<N, W extends string> =
  Digits<W> extends infer D extends string
    ? D extends ''
      ? Extract<
          Keywords<N>,
          W extends `${infer First}${string}`
            ? `${Lowercase<First>}${string}`
            : never
        >
      : `${D}${Unit}`
    : never;
type Join<T extends string[]> = T extends [
  infer A extends string,
  ...infer R extends string[],
]
  ? R extends []
    ? A
    : `${A} ${Join<R>}`
  : '';
type Edit<
  K extends keyof Properties,
  T extends string[],
  Every = false,
  P extends string = '',
> = T extends [infer A extends string, ...infer R extends string[]]
  ? | (R extends [] ? (P extends `${infer Q} ` ? Q : never) : never)
    | ([Accepted<K, A>, Every] extends [true, false]
        ? never
        : `${P}${Fix<Properties[K], A>}${R extends [] ? '' : ` ${Join<R>}`}`)
    | Edit<K, R, Every, `${P}${A} `>
  : never;
type Keep<K extends keyof Properties, S> = S extends string
  ? Accepted<K, S> extends true
    ? S
    : never
  : never;
type OrElse<A, B> = [A] extends [never] ? B : A;
type Suggest<K extends keyof Properties, V extends string> = V extends ''
  ? OrElse<
      Keywords<Properties[K]>,
      { readonly invalid: `'' is not a valid value of ${K}` }
    >
  : OrElse<
      Keep<K, Edit<K, Split<V>>>,
      OrElse<
        Keep<K, Edit<K, Split<V>, true>>,
        { readonly invalid: `'${V}' is not a valid value of ${K}` }
      >
    >;
// `clmap(1px)` becomes `clamp(1px)`, for the first unknown function
type FixFunction<
  S extends string,
  P extends string = '',
> = S extends `${infer A}(${infer R}`
  ? LastWord<A> extends infer Name extends string
    ? Lowercase<Name> extends FunctionName | '' | `-${string}`
      ? FixFunction<R, `${P}${A}(`>
      : A extends `${infer Before}${Name}`
        ? Name extends `${infer First}${string}`
          ? `${P}${Before}${Extract<FunctionName, `${Lowercase<First>}${string}`>}(${R}`
          : never
        : never
    : never
  : never;
type Explain<K extends string, V extends string | number> = {
  readonly invalid: `'${V}' is not a valid value of ${K}`;
};
export type CheckValue<K extends keyof Properties, V> = V extends
  string | number
  ? IsValid<K, V> extends true
    ? V
    : V extends string
      ? V extends `${string}(${string}`
        ? OrElse<FixFunction<V>, Explain<K, V>>
        : Suggest<K, V>
      : Explain<K, V & number>
  : V;
