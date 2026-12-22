// What a shop block shows. Prices are in cents.
import { available, unitPrice } from './selling';

const picture = (label) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#e5e5ea"/><text x="200" y="156" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#6b6b76">${label}</text></svg>`
)}`;

export const NO_PICTURE = picture('No picture yet');

const sample = (id, name, price) => ({
  id: `sample-${id}`, sample: true, name, price, images: [picture('Sample')], category: 'samples', collections: [], variants: []
});
const SAMPLES = [sample(1, 'Sample: Beard oil', 1800), sample(2, 'Sample: Styling clay', 2200), sample(3, 'Sample: Gift card', 5000)];

// An empty shop is hard to design, so its owner sees samples. Visitors never do.
export const shelf = (own, { editing, hideSamples = false }) => (own.length || !editing || hideSamples ? own : SAMPLES);

// A saved product as a shopper sees it, or null while it is off sale.
export function onShelf(product) {
  if (product.active === false) return null;
  const { metadata = {} } = product;
  const variants = (product.hasVariants === false ? [] : product.variants || [])
    .filter((variant) => variant.active !== false)
    .map((variant) => ({
      id: variant.id,
      name: variant.title || variant.name || variant.size || 'Option',
      price: unitPrice(product, variant),
      soldOut: available(product, variant) === 0,
      ...(variant.image ? { image: variant.image } : {})
    }));
  const price = variants.length ? Math.min(...variants.map((variant) => variant.price)) : unitPrice(product);
  const before = Math.round(Number(metadata.compareAtPrice || metadata.compareAt || 0) * 100);
  return {
    id: product.id,
    name: product.name || 'Untitled product',
    price,
    originalPrice: before > price ? before : undefined,
    images: product.images?.length ? product.images : [NO_PICTURE],
    category: metadata.category || '',
    collections: Array.isArray(metadata.collections) ? metadata.collections.filter(Boolean) : [],
    variants,
    soldOut: variants.length ? variants.every((variant) => variant.soldOut) : available(product) === 0
  };
}
