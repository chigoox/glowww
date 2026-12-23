// The look of a site's menu, from the settings saved with it.
import { wordsOn } from '@/lib/readable';

const isGroup = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

// Saved settings over the ones a new menu starts with, also inside groups such as the
// logo, since older menus saved only some of each.
export function settled(defaults, given = {}) {
  const all = { ...defaults };
  for (const [name, value] of Object.entries(given)) {
    if (value === undefined || value === null) continue;
    all[name] = isGroup(defaults?.[name]) && isGroup(value) ? settled(defaults[name], value) : value;
  }
  return all;
}

export const px = (size) => (typeof size === 'number' || /^-?[\d.]+$/.test(size) ? `${size}px` : size || undefined);
const sides = ({ top, right, bottom, left }) => [top, right, bottom, left].map((side) => px(side ?? 0)).join(' ');
const seeThrough = (color) => !color || color === 'transparent' || /^(rgba|hsla)\(.*[,/]\s*0?\.\d+\s*\)$|[,/]\s*0\s*\)$/i.test(color);

// `scrolled` is what the page's scrolling does to it: '', 'away', 'small' or 'clear'.
export function frameStyle(p, { scrolled, live }) {
  const small = scrolled === 'small';
  const clear = scrolled === 'clear';
  const { top, right, bottom, left } = p.layout.padding;
  // A fixed menu would leave the page being edited and sit under the editor's own bars.
  const fixed = p.position === 'fixed';
  const placed = p.position === 'absolute';
  return {
    boxSizing: 'border-box',
    position: fixed && !live ? 'absolute' : p.position,
    ...(p.position === 'sticky' && { top: 0 }),
    ...(fixed && { top: 0, left: 0, right: 0 }),
    ...(placed && { top: px(p.top), left: px(p.left), right: px(p.right), bottom: px(p.bottom) }),
    zIndex: p.zIndex,
    width: px(p.width), height: small ? 'auto' : px(p.height), minHeight: small ? 0 : px(p.minHeight),
    padding: sides({ top: small ? 4 : top, right, bottom: small ? 4 : bottom, left }),
    margin: sides(p.layout.margin),
    backgroundColor: clear ? 'transparent' : p.backgroundColor,
    border: p.border || undefined,
    borderBottom: clear ? '1px solid transparent' : p.borderBottom || undefined,
    borderRadius: px(p.borderRadius), boxShadow: clear ? 'none' : p.boxShadow || undefined,
    transform: scrolled === 'away' ? 'translateY(-120%)' : undefined
  };
}

// The colors and sizes menu.css draws the links, the logo and the pages under a page with.
export function lookOf({ navItemStyles: link, dropdownStyles: under, layout, logo, ctaButton }) {
  const buttonColor = ctaButton.color || link.activeColor;
  return {
    '--menu-gap': px(layout.gap),
    '--link-font': link.fontFamily, '--link-size': px(link.fontSize), '--link-weight': link.fontWeight, '--link-color': link.color,
    '--link-hover-bg': link.hoverBgColor, '--link-open': link.activeColor, '--link-open-bg': link.activeBgColor, '--link-open-weight': link.activeFontWeight,
    '--link-padding': link.padding, '--link-margin': link.margin, '--link-radius': px(link.borderRadius), '--link-shadow': link.textShadow || 'none',
    '--under-bg': under.backgroundColor, '--under-border': under.border, '--under-radius': px(under.borderRadius), '--under-shadow': under.boxShadow,
    '--under-padding': under.padding, '--under-width': under.minWidth, '--under-color': under.itemColor, '--under-hover': under.itemHoverColor,
    '--under-hover-bg': under.itemHoverBgColor, '--under-link-padding': under.itemPadding, '--under-link-radius': px(under.itemBorderRadius),
    '--under-size': px(under.itemFontSize), '--under-weight': under.itemFontWeight,
    '--logo-size': px(logo.type === 'image' ? logo.height || 40 : logo.width || logo.height || logo.size),
    '--button-bg': buttonColor, '--button-color': wordsOn(buttonColor)
  };
}

// On a phone the pages open on a panel of their own. A see-through menu has no color
// to give it, and its links may only show up on the picture behind them.
export function phoneLook({ backgroundColor, navItemStyles }) {
  if (!seeThrough(backgroundColor)) return { backgroundColor, '--panel-color': navItemStyles.color, '--panel-open': navItemStyles.activeColor };
  return { backgroundColor: '#ffffff', '--panel-color': wordsOn('#ffffff'), '--panel-open': wordsOn('#ffffff') };
}

// What changes on screens as narrow as the owner chose. A menu's own rules, as every
// menu can have its own width.
export function phoneRules(p, name) {
  const width = Number(p.mobileBreakpoint) || 768;
  const rules = [
    p.showMobileMenu && `.${name} .site-menu-links{display:none}.${name} .site-menu-open{display:inline-flex}.${name} .site-menu-logo{flex:0 1 auto}`,
    p.hideLogoOnMobile && `.${name} .site-menu-logo{display:none}`,
    p.hideCtaOnMobile && `.${name} .site-menu-button{display:none}`,
    Number(p.mobileLogoScale) !== 100 && `.${name}{--logo-scale:${(Number(p.mobileLogoScale) || 100) / 100}}`
  ].filter(Boolean).join('');
  return rules && `@media (max-width:${width}px){${rules}}`;
}

// What every new menu is saved with.
export const NEW_MENU = {
  width: '100%', height: 'auto', minHeight: 60, position: 'sticky', top: 0, zIndex: 1000,
  backgroundColor: '#ffffff', borderBottom: '1px solid #e0e0e0', border: '', borderRadius: 0, boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  layout: {
    padding: { top: 12, right: 24, bottom: 12, left: 24 }, margin: { top: 0, right: 0, bottom: 0, left: 0 },
    gap: 16, containerMaxWidth: 900
  },
  isSafeArea: false, orientation: 'horizontal', scrollBehavior: 'normal',

  navMode: 'top-level', customSelectedPages: [], maxMenuDepth: 2, showHomePage: true, navItemsPosition: 'left',
  navItemStyles: {
    fontFamily: 'Arial, sans-serif', fontSize: 16, fontWeight: '500', color: '#333333', activeColor: '#1890ff', activeBgColor: 'rgba(24, 144, 255, 0.1)',
    hoverBgColor: 'rgba(0,0,0,0.05)', activeFontWeight: '600', padding: '8px 16px', margin: '0 4px', borderRadius: 6, textShadow: ''
  },
  dropdownStyles: {
    backgroundColor: '#ffffff', border: '1px solid #e0e0e0', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', padding: '8px', minWidth: '200px',
    itemColor: '#333333', itemHoverColor: '#1890ff', itemHoverBgColor: 'rgba(24, 144, 255, 0.1)', itemPadding: '8px 12px', itemBorderRadius: 4,
    itemFontSize: 14, itemFontWeight: 'normal'
  },

  logoPosition: 'left',
  logo: { type: 'text', content: '', size: 24, fontFamily: 'Arial, sans-serif', fontWeight: '700', color: '#333333', borderRadius: 0 },
  ctaButton: { show: false, text: 'Book now', action: '' },

  mobileBreakpoint: 768, showMobileMenu: true, mobileMenuPosition: 'right', hideLogoOnMobile: false, hideCtaOnMobile: false, mobileLogoScale: 100,

  cart: {
    enabled: true,
    trigger: { placement: 'navbar', icon: 'shopping-cart', showBadge: true, badgeMode: 'count', iconSize: 20 },
    drawer: { side: 'right', widthDesktop: 420, openOnAdd: true },
    content: { title: 'Your cart', emptyTitle: 'Your cart is empty', emptySubtitle: 'Keep exploring to find something you love.', showPromo: true, showNotes: false, crossSell: true },
    style: { bg: '#ffffff', text: '#222', border: '#f0f0f0', radius: '16px', thumbShape: 'rounded', shadow: 'lg' },
    behavior: { mobileSticky: true }
  },
  className: '', id: ''
};
