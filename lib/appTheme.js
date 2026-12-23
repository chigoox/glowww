// Every colour of the app's own screens, light and dark. The ready-made (antd)
// parts and our own styles are both fed from here, so they cannot disagree.
// Websites people build never use these: see app/Components/theme/SiteCanvas.jsx.
import { brand } from '@/lib/brand';

// Where this browser keeps the last look used, for the first paint of the next visit.
export const REMEMBERED_LOOK = 'studio-look';

const DARK = {
  '--bg-primary': '#0a0a0f',
  '--bg-secondary': '#12121a',
  '--bg-tertiary': '#1a1a25',
  '--panel-bg': '#12121a',
  '--canvas-bg': '#1a1a25',
  '--border-color': '#2a2a3a',
  '--text-primary': '#f0f0f5',
  '--text-secondary': '#b4b4c3',
  '--text-muted': '#9292a6',
  '--link-color': '#ff6b7d',
  '--success-color': '#4ade80',
  '--warning-color': '#fbbf24',
  '--error-color': '#ff7a45',
  '--shadow': '0 8px 24px rgb(0 0 0 / 0.45)'
};

const LIGHT = {
  '--bg-primary': '#f8f8fa',
  '--bg-secondary': '#f1f1f5',
  '--bg-tertiary': '#ebebf0',
  '--panel-bg': '#ffffff',
  '--canvas-bg': '#ebebf0',
  '--border-color': '#dedee6',
  '--text-primary': '#1c1c23',
  '--text-secondary': '#4f4f5e',
  '--text-muted': '#626271',
  '--link-color': '#b01030',
  '--success-color': '#15803d',
  '--warning-color': '#a16207',
  '--error-color': '#c2410c',
  '--shadow': '0 8px 24px rgb(28 28 35 / 0.12)'
};

// Which style each colour in a person's editor settings changes. Every account was
// saved with one of these stock colours, so only something else counts as a choice.
const PICKED = {
  '--canvas-bg': ['canvas', 'background', ['#ffffff', '#0f0f0f']],
  '--panel-bg': ['panels', 'background', ['#fafafa', '#1f1f1f']],
  '--border-color': ['panels', 'border', ['#d9d9d9', '#2a2a2a']],
  '--accent-color': ['panels', 'accent', ['#1890ff']],
  '--text-primary': ['interface', 'primary', ['#000000', '#ffffff']],
  '--text-secondary': ['interface', 'secondary', ['#666666', '#bfbfbf']],
  '--success-color': ['interface', 'success', ['#52c41a', '#73d13d']],
  '--warning-color': ['interface', 'warning', ['#faad14', '#ffc53d']],
  '--error-color': ['interface', 'error', ['#ff4d4f', '#ff7875']]
};

// Accounts were saved with mode 'light' before anybody chose, so 'light' only
// counts under the newer name.
export const chosenMode = (theme) => theme?.look || (['dark', 'auto'].includes(theme?.mode) ? theme.mode : 'dark');

// Signing out must not change how the screens look, so without an account to ask
// it is whatever this browser had last.
export const lookToShow = ({ theme, remembered, signedIn }) => (!signedIn && remembered) || chosenMode(theme);

export const isDark = (mode, deviceIsDark) => (mode === 'auto' ? Boolean(deviceIsDark) : mode !== 'light');

// The colours somebody chose themselves, by the style each one changes.
export function pickedColors(colors) {
  return Object.fromEntries(Object.entries(PICKED).flatMap(([name, [group, key, stock]]) => {
    const color = colors?.[group]?.[key];
    return color && !stock.includes(color.toLowerCase()) ? [[name, color]] : [];
  }));
}

export function cssVariables({ dark, colors } = {}) {
  return {
    ...(dark ? DARK : LIGHT),
    '--accent-color': brand.crimson,
    ...pickedColors(colors)
  };
}

export function antTheme(dark, colors) {
  const css = cssVariables({ dark, colors });
  return {
    token: {
      colorPrimary: css['--accent-color'],
      colorLink: css['--link-color'],
      colorSuccess: css['--success-color'],
      colorWarning: css['--warning-color'],
      colorError: css['--error-color'],
      colorBgLayout: css['--bg-primary'],
      colorBgContainer: css['--panel-bg'],
      colorBgElevated: dark ? css['--bg-tertiary'] : css['--panel-bg'],
      colorBorder: css['--border-color'],
      colorBorderSecondary: css['--border-color'],
      colorText: css['--text-primary'],
      colorTextSecondary: css['--text-secondary'],
      colorTextTertiary: css['--text-muted'],
      colorTextDescription: css['--text-muted'],
      colorTextPlaceholder: css['--text-muted'],
      colorTextLightSolid: '#ffffff',
      fontFamily: 'var(--font-ui), system-ui, sans-serif',
      borderRadius: 10,
      borderRadiusLG: 16,
      controlHeight: 38
    },
    components: {
      Button: { fontWeight: 600, primaryShadow: 'none', dangerShadow: 'none', defaultShadow: 'none' },
      Layout: { headerBg: css['--panel-bg'], siderBg: css['--panel-bg'], bodyBg: css['--bg-primary'] },
      Menu: { itemBg: 'transparent', itemSelectedBg: css['--bg-tertiary'], itemSelectedColor: css['--text-primary'], activeBarBorderWidth: 0 },
      Tabs: { itemSelectedColor: css['--text-primary'], itemHoverColor: css['--text-primary'], itemColor: css['--text-secondary'] },
      Table: { headerBg: css['--bg-secondary'], headerColor: css['--text-secondary'] }
    }
  };
}
