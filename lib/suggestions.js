// "You may also like" in the cart.
import { onShelf } from './shopShelf';

const MOST = 6;

// The categories in the cart, the last one added first.
export const categoriesIn = (items) => [...new Set(items.map((item) => item.meta?.category).filter(Boolean).reverse())];

export function alsoLike(products, items) {
  const had = new Set(items.map((item) => item.productId));
  const ready = products.map(onShelf).filter((product) => product && !product.soldOut && !product.variants.length && !had.has(product.id));
  const piles = categoriesIn(items).map((category) => ready.filter((product) => product.category === category));
  return Array.from({ length: MOST }, (_, turn) => piles.map((pile) => pile[turn])).flat().filter(Boolean).slice(0, MOST);
}
