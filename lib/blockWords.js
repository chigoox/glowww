// What the outline calls each block, and the words that tell one from the next.
import { plain } from '@/lib/templatePage';

const NAMES = {
  Root: 'Page', FlexBox: 'Flexible box', GridBox: 'Grid', FormInputDropArea: 'Questions', FormInput: 'Question',
  ShopFlexBox: 'Products', ShopText: 'Product text', ShopImage: 'Product picture', NavBar: 'Menu', NavItem: 'Menu item'
};

export const blockName = ({ name, displayName, custom }) => custom?.displayName || NAMES[name] || displayName || name || 'Block';

export function blockWords({ name, props = {} }) {
  const shown = { Form: props.formTitle, FormInput: props.labelText }[name] ?? props.text ?? props.content;
  return typeof shown === 'string' ? plain(shown) : '';
}
