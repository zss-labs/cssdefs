// Fails when index.d.ts and check.d.ts stop matching one to one.
import type { IsValid, Properties } from '../check.d.ts';
import type { CSSDefs } from '../index.d.ts';

type Expect<T extends never> = T;

export type Unchecked = Expect<Exclude<keyof CSSDefs, keyof Properties>>;
export type Unknown = Expect<Exclude<keyof Properties, keyof CSSDefs>>;

// Every value offered for autocompletion has to be valid.
type Rejected<K extends keyof Properties, V> = V extends string
  ? IsValid<K, V> extends true
    ? never
    : `${K}: ${V}`
  : never;
export type RejectedValues = Expect<
  {
    [K in keyof Properties]: Rejected<K, CSSDefs[K]>;
  }[keyof Properties]
>;
