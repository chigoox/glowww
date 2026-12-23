import { Inter } from 'next/font/google';
import { REMEMBERED_LOOK, cssVariables } from '../../../lib/appTheme';
import AppProviders from '../AppProviders';
import BrandTheme from './BrandTheme';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

const rules = (dark) => Object.entries(cssVariables({ dark })).map(([name, value]) => `${name}:${value}`).join(';');
const palettes = `:root{--font-ui:${inter.style.fontFamily}}:root.dark-theme{${rules(true)}}:root.light-theme{${rules(false)}}`;

// Runs before the first paint, so somebody who chose light never sees a dark flash.
const pickPalette = `(function(){var m;try{m=localStorage.getItem('${REMEMBERED_LOOK}')}catch(e){}
var d=m==='auto'?matchMedia('(prefers-color-scheme: dark)').matches:m!=='light';
document.documentElement.classList.add(d?'dark-theme':'light-theme')})()`;

// Wraps every screen that belongs to us, never a website somebody built.
export default function AppShell({ children }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: palettes }} />
      <script dangerouslySetInnerHTML={{ __html: pickPalette }} />
      <AppProviders><BrandTheme>{children}</BrandTheme></AppProviders>
    </>
  );
}
