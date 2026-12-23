// Finds the drawing for each picture on a button. Server only: there are over 800 of them.

// "ShoppingCartOutlined" is "Shopping cart".
const said = (name) => {
  const words = name.replace(/(Outlined|Filled|TwoTone)$/, '').replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export async function withIcons(page) {
  const buttons = Object.values(page || {}).filter(({ type }) => ['Button', 'CraftButton'].includes(type?.resolvedName));
  for (const { props } of buttons) delete props.iconDrawing;
  const pictured = buttons.filter(({ props }) => props.showIcon && props.iconName);
  if (!pictured.length) return page;

  const drawings = await import('@ant-design/icons-svg');
  for (const { props } of pictured) {
    const { icon } = (/(Outlined|Filled|TwoTone)$/.test(props.iconName) && drawings[props.iconName]) || {};
    if (!icon) continue;
    const { attrs, children } = typeof icon === 'function' ? icon('#1677ff', '#e6f4ff') : icon;
    props.iconDrawing = { name: said(props.iconName), box: attrs.viewBox, paths: pathsOf(children) };
  }
  return page;
}

// Some drawings keep their paths inside groups.
const pathsOf = (parts = []) => parts.flatMap(({ tag, attrs, children }) => (tag === 'path' ? [{ d: attrs.d, fill: attrs.fill, fillRule: attrs['fill-rule'] }] : pathsOf(children)));
