import { filledIn, styleOf } from '@/lib/blockStyle';
import { panelLook } from '@/lib/panelLook';
import { siteLink } from '@/lib/siteMenu';

// How a link looks and where it goes, from what its owner set.

// What every new link is saved with.
export const NEW_LINK = {
  text: 'Click here', href: 'https://example.com', target: '_blank', rel: 'noopener noreferrer', download: '',
  width: '16rem', height: 'auto', minWidth: '', maxWidth: '', minHeight: '', maxHeight: '', display: 'inline-block',
  position: 'relative', top: '', left: '', right: '', bottom: '', zIndex: 1, margin: '0', padding: '4px 8px',
  fontFamily: 'Arial', fontSize: 14, fontWeight: '400', fontStyle: 'normal', lineHeight: 1.4, letterSpacing: 0,
  textAlign: 'left', textDecoration: 'underline', textTransform: 'none',
  color: '#1890ff', colorHover: '#40a9ff', colorVisited: '#722ed1', colorActive: '#096dd9',
  backgroundColor: 'transparent', background: '', backgroundHover: 'rgba(24, 144, 255, 0.1)',
  border: 'none', borderRadius: 4, borderWidth: 0, borderStyle: 'solid', borderColor: 'transparent',
  boxShadow: 'none', opacity: 1, transform: 'none', transition: 'all 0.3s ease',
  title: '', id: '', className: '', name: '', role: 'link', ariaLabel: '', ariaDescribedBy: '', tabIndex: 0,
  underlineStyle: 'solid', showIcon: true, iconPosition: 'after'
};

const NAMES = [
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'display', 'position', 'top', 'left', 'right', 'bottom', 'zIndex',
  'margin', 'padding', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration', 'textTransform',
  'color', 'backgroundColor', 'background', 'border', 'borderRadius', 'boxShadow', 'opacity', 'transform', 'transition'
];
const RULES = {
  textDecoration: ({ textDecoration, underlineStyle }) => (textDecoration === 'none' ? 'none' : `${textDecoration} ${underlineStyle}`)
};

export const startsAs = (chosen) => filledIn(NEW_LINK, chosen);

// The colours under the pointer are handed to link.css, so they work before any code has loaded.
export function linkLook(chosen) {
  const p = startsAs(chosen);
  return {
    ...panelLook(styleOf(p, NAMES, RULES), chosen, NEW_LINK),
    cursor: 'pointer',
    '--hover-color': p.colorHover || p.color,
    '--hover-background': p.background || p.backgroundHover || p.backgroundColor
  };
}

// `goesTo` stays inside the site, or leaves it.
export function linkAttributes(p, { base, pages }) {
  const goesTo = siteLink(p.href, { base, pages });
  const inside = goesTo.startsWith('/') || goesTo.startsWith('#');
  return {
    href: goesTo || undefined,
    target: inside ? undefined : p.target,
    rel: inside ? undefined : p.rel,
    download: p.download || undefined,
    title: p.title || undefined,
    id: p.id || undefined,
    name: p.name || undefined,
    role: p.role,
    'aria-label': p.ariaLabel || undefined,
    'aria-describedby': p.ariaDescribedBy || undefined,
    tabIndex: p.tabIndex
  };
}
