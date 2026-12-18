/**
 * The price to show struck through next to a package size, and how much
 * less the family pays: the usual price while a price-book promotion runs
 * (compare_price), else the list price when the size is on offer. Null when
 * nothing is cheaper than usual.
 */
export function wasPrice(option: {
  price: number;
  list_price: number;
  saving: number;
  compare_price?: number | null;
}): { was: number; saving: number } | null {
  if (option.compare_price != null && option.compare_price > option.price) {
    return {
      was: option.compare_price,
      saving: Math.round((option.compare_price - option.price) * 100) / 100,
    };
  }
  if (option.saving > 0)
    return { was: option.list_price, saving: option.saving };
  return null;
}
