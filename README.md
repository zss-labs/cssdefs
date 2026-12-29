# cssdefs

TypeScript types for every CSS property, regenerated weekly from [MDN data](https://github.com/mdn/data) and [webref](https://github.com/w3c/webref).

## Install

```sh
npm install cssdefs
```

## Usage

```ts
import type { CSSDefs } from 'cssdefs';

const style: CSSDefs = {
  display: 'flex',
  justifyContent: 'space-between',
};
```

Keywords are offered for autocompletion. A property whose syntax takes lengths, colors or functions also accepts any string, a numeric one also accepts numbers, and every property accepts `initial`, `inherit` and `unset`.

Autocompletion offers only the values worth writing. System colors, `revert` and `revert-layer` are left out of it; a property that takes free values still accepts them as strings.

## Checking values

`CSSDefs` is for writing styles. `cssdefs/check` is for libraries that also want to check them, including values with several words.

To skip the check for one value, write `'…' as string`.

| Type               | Result                                        |
| ------------------ | --------------------------------------------- |
| `CheckValue<K, V>` | `V` if it is valid, otherwise the suggestions |
| `IsValid<K, V>`    | `true` or `false`                             |
| `Properties`       | the same properties as `CSSDefs`              |

```
Type '"1px soild red"' is not assignable to type '"1px solid red" | …'.
Did you mean '"1px solid red"'?
```

### In a library

The types look at one value; the shape of a style belongs to your library. Find the invalid properties first and add the suggestions only then, so that valid styles stay fast. The name of a style can be the name of a property, as in `container: { … }`, so do not check it as one. `Styles` renames each key to itself: that keeps the suggestions out of autocompletion, where they would be computed for every value of `CSSDefs`.

#### Nested: `':hover': { color: 'red' }`

```ts
import type { CheckValue, IsValid, Properties } from 'cssdefs/check';

type Invalid<T> = {
  [K in keyof T]: T[K] extends string | number
    ? K extends keyof Properties
      ? IsValid<K, T[K]> extends true
        ? never
        : K
      : never
    : T[K] extends object
      ? Invalid<T[K]>
      : never;
}[keyof T];
type Nested<T> = {
  [K in keyof T]: T[K] extends string | number
    ? K extends keyof Properties
      ? CheckValue<K, T[K]>
      : T[K]
    : T[K] extends object
      ? Nested<T[K]>
      : T[K];
};
type Styles<T> = {
  [N in keyof T as string extends N ? never : `${N & string}`]: Nested<T[N]>;
};

declare function create<const T extends Record<string, object>>(
  styles: [Invalid<T>] extends [never] ? T : Styles<T>,
): T;
```

#### Conditions in a property: `color: { default: 'red', ':hover': 'blue' }`

```ts
import type { CheckValue, IsValid, Properties } from 'cssdefs/check';

type InvalidIn<K extends keyof Properties, V> = V extends string | number
  ? IsValid<K, V> extends true
    ? never
    : K
  : V extends object
    ? { [C in keyof V]: InvalidIn<K, V[C]> }[keyof V]
    : never;
type Invalid<T> = {
  [K in keyof T]: K extends keyof Properties
    ? InvalidIn<K, T[K]>
    : T[K] extends object
      ? Invalid<T[K]>
      : never;
}[keyof T];
type InvalidNames<T> = { [N in keyof T]: Invalid<T[N]> }[keyof T];
type Conditions<K extends keyof Properties, V> = V extends string | number
  ? CheckValue<K, V>
  : V extends object
    ? { [C in keyof V]: Conditions<K, V[C]> }
    : V;
type Capsule<T> = {
  [K in keyof T]: K extends keyof Properties
    ? Conditions<K, T[K]>
    : T[K] extends object
      ? Capsule<T[K]>
      : T[K];
};
type Styles<T> = {
  [N in keyof T as string extends N ? never : `${N & string}`]: Capsule<T[N]>;
};

declare function create<const T extends Record<string, object>>(
  styles: [InvalidNames<T>] extends [never] ? T : Styles<T>,
): T;
```

### What is not checked

- Values with quotes, an escape, a comment or a vendor prefix. They are accepted as they are.
- Values that contain a function, such as `calc()` or `rgb()`, beyond the names of the functions.
- A negative value where only a part of the property allows it, as in `transition`.
- What a number without a unit means. That depends on your library.
- Names you choose, such as an animation name. An unquoted name has to start with a letter of any language, `-` or `_`.

## Versioning

- Patch: properties or values were added, or only `cssdefs/check` changed.
- Minor: properties or values were removed from the specifications, or an entry point was added.
- Major: the shape of `CSSDefs` changed.

## License

MIT
