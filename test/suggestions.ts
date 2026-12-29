import type { CheckValue, IsValid } from '../check.d.ts';

export const valid: IsValid<'border', '1px solid red'> = true;
export const invalid: IsValid<'border', '1px soild red'> = false;
export const unit: CheckValue<'padding', '4pxx'> = '4px';
export const keyword: CheckValue<'border', '1px soild red'> = '1px solid red';
export const count: CheckValue<'padding', '1px 2px 3px 4px 5px'> =
  '1px 2px 3px 4px';
export const animation: CheckValue<'animation', 'spin 1s eaes-in infinite'> =
  'spin 1s ease-in infinite';
