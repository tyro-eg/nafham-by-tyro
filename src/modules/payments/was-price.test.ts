import { describe, expect, it } from 'vitest';

import { wasPrice } from './was-price';

describe('wasPrice', () => {
  it('strikes the usual price while a promotion runs', () => {
    expect(
      wasPrice({
        price: 700,
        list_price: 950,
        saving: 250,
        compare_price: 880,
      }),
    ).toEqual({
      was: 880,
      saving: 180,
    });
  });

  it('strikes the list price for an ordinary offer', () => {
    expect(wasPrice({ price: 880, list_price: 950, saving: 70 })).toEqual({
      was: 950,
      saving: 70,
    });
    expect(
      wasPrice({
        price: 880,
        list_price: 950,
        saving: 70,
        compare_price: null,
      }),
    ).toEqual({
      was: 950,
      saving: 70,
    });
  });

  it('strikes nothing when nothing is cheaper than usual', () => {
    expect(wasPrice({ price: 950, list_price: 950, saving: 0 })).toBeNull();
    expect(
      wasPrice({ price: 950, list_price: 950, saving: 0, compare_price: 900 }),
    ).toBeNull();
  });
});
