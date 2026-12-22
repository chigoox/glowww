// What the product form and the routes behind it agree on. No browser or
// server code here, so both can use it.

// Tags, categories and collections have been saved as text, as names, and as { name }.
export function namesOf(list) {
  const items = typeof list === 'string' ? list.split(',') : Array.isArray(list) ? list : [];
  return [...new Set(items.map((item) => (typeof item === 'string' ? item : item?.name || '').trim()).filter(Boolean))];
}

const titleOf = (options) => options.map(({ name, value }) => `${name}: ${value}`).join(' / ');

// One variant per combination of options. One that is already there keeps its
// price, stock, picture and Stripe price.
export function variantsOf({ options, variants, price }) {
  const usable = (options || []).map(({ name, values } = {}) => ({ name: (name || '').trim(), values: namesOf(values) })).filter(({ name, values }) => name && values.length);
  if (!usable.length) return [];
  const existing = new Map((variants || []).map((variant) => [variant.title, variant]));
  const combinations = usable.reduce((made, { name, values }) => made.flatMap((soFar) => values.map((value) => [...soFar, { name, value }])), [[]]);
  return combinations.map((combination) => {
    const title = titleOf(combination);
    return existing.get(title) || { id: crypto.randomUUID(), title, options: combination, price: price || null, sku: '', quantity: 0, active: true };
  });
}

// The first variant nobody could buy, because it has no price.
export const unpriced = ({ hasVariants, variants } = {}) => (hasVariants ? (variants || []).find(({ price }) => !(Number(price) > 0)) : undefined);

export function startingProduct(product) {
  return {
    active: true, name: '', description: '', images: [], currency: 'usd', requiresShipping: false, weight: 0,
    hasVariants: false, options: [], variants: [], sku: '', barcode: '', trackQuantity: false, quantity: 0,
    ...product,
    metadata: {
      category: '', price: null, compareAtPrice: null, costPerItem: null,
      ...product?.metadata,
      tags: namesOf(product?.metadata?.tags),
      collections: namesOf(product?.metadata?.collections)
    }
  };
}

const ENTITIES = [[/&nbsp;/g, ' '], [/&lt;/g, '<'], [/&gt;/g, '>'], [/&quot;/g, '"'], [/&#39;/g, "'"], [/&amp;/g, '&']];

// Stripe shows a description as it is, so it is sent words rather than HTML.
export function plainText(html = '') {
  const words = String(html).replace(/<br\s*\/?>|<\/(p|h[1-6]|li|blockquote|tr)>/gi, '\n').replace(/<[^>]*>/g, '');
  return ENTITIES.reduce((text, [entity, letter]) => text.replace(entity, letter), words)
    .split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
}
