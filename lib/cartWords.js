// What the shop's check changed in a cart, in words for the shopper.
export const items = (n) => `${n} item${n === 1 ? '' : 's'}`;
const removed = (n) => `so we took ${n === 1 ? 'it' : 'them'} out.`;

export function whatChanged({ adjustments = [], removedItemIds = [] }) {
  const count = (reason) => adjustments.filter((adjustment) => adjustment.reason === reason).length;
  const soldOut = count('out_of_stock');
  const noOption = count('variant_not_found');
  const fewer = count('stock_clamped');
  const offSale = Math.max(removedItemIds.length - soldOut - noOption, 0);
  const said = [
    soldOut && `${items(soldOut)} sold out, ${removed(soldOut)}`,
    noOption && `${items(noOption)} ${noOption === 1 ? 'needs its option' : 'need their options'} chosen again, ${removed(noOption)}`,
    offSale && `${items(offSale)} ${offSale === 1 ? 'is' : 'are'} no longer for sale, ${removed(offSale)}`,
    fewer && `There are fewer left of ${items(fewer)} than you asked for, so we lowered the amount.`
  ].filter(Boolean);
  return said.join(' ') || 'A price or code changed. Check the total before you pay.';
}
