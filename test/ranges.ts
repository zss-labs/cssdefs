import type { IsValid, CheckValue } from '../check.d.ts';
type T<X extends true> = X;
type F<X extends false> = X;

export type valid = [
  T<IsValid<'padding', '4px'>>,
  T<IsValid<'padding', 4>>,
  T<IsValid<'margin', -4>>,
  T<IsValid<'margin', '-4px auto'>>,
  T<IsValid<'zIndex', -1>>,
  T<IsValid<'zIndex', number>>,
  T<IsValid<'width', `${number}px`>>,
  T<IsValid<'width', `calc(100% - ${number}px)`>>,
  T<IsValid<'width', 'calc(2*(1px + 2px))'>>,
  T<IsValid<'color', 'rgb(0 0 0 / 10%)'>>,
  T<IsValid<'width', 'min(1px,max(2px, 3px))'>>,
  T<IsValid<'width', '--my-fn(1px)'>>,
  T<IsValid<'background', 'url(a(b).png)'>>,
  T<IsValid<'opacity', 0.5>>,
  T<IsValid<'content', '"foo(bar)"'>>,
  T<IsValid<'fontWeight', 500>>,
  T<IsValid<'lineHeight', 1.5>>,
  T<IsValid<'color', 'RGB(1,2,3)'>>,
  T<IsValid<'width', string>>,
  T<IsValid<'padding', '4px !important'>>,
  T<IsValid<'color', 'inherit !important'>>,
  T<IsValid<'padding', 'Unset!important'>>,
  T<IsValid<'animationName', 'inherit !important'>>,
  T<IsValid<'color', 'red !important'>>,
  T<IsValid<'textCombineUpright', 'digits'>>,
  T<IsValid<'textCombineUpright', 'digits 4'>>,
  T<IsValid<'textCombineUpright', 'digits +2'>>,
  T<IsValid<'textCombineUpright', 'digits 02'>>,
  T<IsValid<'fontFamily', 'Arial,\nserif'>>,
  T<IsValid<'border', '1px\tsolid\tred'>>,
  T<IsValid<'border', '1px solid #fff\n'>>,
  T<IsValid<'transition', '\n  color 1s,\n  opacity 2s\n'>>,
];
export type invalid = [
  F<IsValid<'border', '1px\tsoild\tred'>>,
  F<IsValid<'padding', '4px\n-4px'>>,
  F<IsValid<'padding', '-4px'>>,
  F<IsValid<'padding', '4px -4px'>>,
  F<IsValid<'padding', -4>>,
  F<IsValid<'zIndex', 1.5>>,
  F<IsValid<'zIndex', '1.5'>>,
  F<IsValid<'width', 'clmap(1px, 2px, 3px)'>>,
  F<IsValid<'width', 'calc(1px + mni(2px, 3px))'>>,
  F<IsValid<'animationDuration', '-1s'>>,
  F<IsValid<'padding', '-.5px'>>,
  F<IsValid<'borderWidth', '-1px'>>,
  F<IsValid<'border', '-1px solid red'>>,
  T<IsValid<'animationDelay', '-1s'>>,
  T<IsValid<'animation', 'spin 1s -1s'>>,
  T<IsValid<'transition', 'opacity 1s ease -1s'>>,
  F<IsValid<'animationName', 'spin, inherit'>>,
  F<IsValid<'fontFamily', 'Inter, unset'>>,
  F<IsValid<'color', 'red inherit !important'>>,
];
export const c: CheckValue<'width', 'clmap(1px, 2px, 3px)'> =
  'clamp(1px, 2px, 3px)';
export const d: CheckValue<'width', 'calc(1px + mni(2px, 3px))'> =
  'calc(1px + min(2px, 3px))';
