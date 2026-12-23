// The ED5 look: one place decides every colour, in the dark and in the light.
import { antTheme, chosenMode, cssVariables, isDark, lookToShow } from '@/lib/appTheme';
import { brand } from '@/lib/brand';

const channel = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const light = (hex) => [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16))).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe('light or dark', () => {
  it('follows the choice, or the device when asked to', () => {
    expect([isDark('dark', false), isDark('light', true), isDark('auto', true), isDark('auto', false)]).toEqual([true, false, true, false]);
  });

  it('is dark until somebody chooses', () => {
    expect([undefined, {}, { mode: 'light', autoFollowSystem: false }].map(chosenMode)).toEqual(['dark', 'dark', 'dark']);
  });

  it('keeps a choice, made before or since', () => {
    expect([{ mode: 'auto' }, { mode: 'light', look: 'light' }, { mode: 'auto', look: 'dark' }].map(chosenMode)).toEqual(['auto', 'light', 'dark']);
  });

  it('stays as this browser last had it while nobody is signed in', () => {
    expect(lookToShow({ theme: {}, remembered: 'light', signedIn: false })).toBe('light');
    expect(lookToShow({ theme: {}, remembered: null, signedIn: false })).toBe('dark');
  });

  it('is what the account says once somebody is signed in', () => {
    expect(lookToShow({ theme: { look: 'auto' }, remembered: 'light', signedIn: true })).toBe('auto');
    expect(lookToShow({ theme: {}, remembered: 'light', signedIn: true })).toBe('dark');
  });
});

describe.each([['dark', true], ['light', false]])('in the %s', (_, dark) => {
  const css = cssVariables({ dark });
  const { token } = antTheme(dark);

  it('can be read everywhere', () => {
    for (const surface of ['--bg-primary', '--bg-secondary', '--panel-bg', '--bg-tertiary']) {
      for (const ink of ['--text-primary', '--text-secondary', '--text-muted', '--link-color']) {
        expect([surface, ink, contrast(css[surface], css[ink]) >= 4.5]).toEqual([surface, ink, true]);
      }
    }
    expect(contrast(token.colorPrimary, token.colorTextLightSolid)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token.colorBgContainer, token.colorText)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token.colorBgContainer, token.colorError)).toBeGreaterThanOrEqual(4.5);
  });

  it('gives the ready-made parts and our own the same colours', () => {
    expect([token.colorBgLayout, token.colorBgContainer, token.colorText, token.colorPrimary])
      .toEqual([css['--bg-primary'], css['--panel-bg'], css['--text-primary'], brand.crimson]);
  });

  it('never makes a delete button look like the main button', () => {
    expect(token.colorError).not.toBe(token.colorPrimary);
  });

  it('keeps colours somebody picked, and ignores the old ones saved for everybody', () => {
    const colors = {
      panels: { background: '#fafafa', border: '#2a2a2a', text: '#000000', accent: '#00aa88' },
      interface: { primary: '#000000', secondary: '#bfbfbf' },
      components: { selection: '#ff00ff', hover: '#40a9ff' }
    };
    const own = cssVariables({ dark, colors });
    expect(own).toEqual({ ...css, '--accent-color': '#00aa88' });
  });
});
