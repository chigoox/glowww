import Link from 'next/link';
import BrandMark from '../Components/theme/BrandMark';
import PublicHeader from '../Components/theme/PublicHeader';
import { brand } from '@/lib/brand';
import FirstPage from './_home/FirstPage';
import Plans from './_home/Plans';

export const metadata = {
  title: `${brand.tagline} | ${brand.name}`,
  description: 'Say what you do and what your business is called, and see your website before you make an account. Add prices, hours, photos and a booking button.'
};

const NEXT = [
  ['Make an account', 'Your business name, an email and a password. The page you started comes with you.'],
  ['Put in your details', 'Services and prices, opening hours, photos, and a button to the page where people book you.'],
  ['Publish', 'Your site goes live at a free web address. You can move it to your own domain on a paid plan.']
];

const GOOD_TO_KNOW = [
  ['You can change anything', 'Click words to rewrite them, drag parts around, swap colors and fonts. Undo takes back every step.'],
  ['It fits a phone', 'Parts that sit side by side on a computer stack in reading order on a small screen.'],
  ['Customers can write to you', 'Your page can have a contact form. Messages wait for you in your dashboard.']
];

const link = 'rounded font-medium text-link underline underline-offset-4';
const inBar = 'hidden h-11 items-center rounded-lg px-3 font-medium text-ink no-underline hover:bg-soft sm:flex';

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-page">
      <PublicHeader>
        <Link href="/templates" className={inBar}>Templates</Link>
        <a href="#plans" className={inBar}>Plans</a>
      </PublicHeader>
      <main>
        <FirstPage />
        <section className="mx-auto grid max-w-6xl gap-x-16 gap-y-16 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <h2 className="m-0 text-3xl font-semibold tracking-tight text-ink">What happens next</h2>
            <ol className="mb-8 mt-8 flex list-decimal flex-col gap-6 pl-6 marker:text-xl marker:font-semibold marker:text-accent">
              {NEXT.map(([step, about]) => (
                <li key={step} className="pl-3">
                  <h3 className="m-0 text-xl font-semibold text-ink">{step}</h3>
                  <p className="m-0 mt-1 max-w-prose text-ink-soft">{about}</p>
                </li>
              ))}
            </ol>
            <p className="m-0 text-ink-soft">Want a head start? <Link href="/templates" className={link}>Browse the templates</Link></p>
          </div>
          <div>
            <h2 className="m-0 text-3xl font-semibold tracking-tight text-ink">Good to know</h2>
            <dl className="m-0 mt-8 flex flex-col gap-6">
              {GOOD_TO_KNOW.map(([fact, about]) => (
                <div key={fact}>
                  <dt className="text-xl font-semibold text-ink">{fact}</dt>
                  <dd className="m-0 mt-1 max-w-prose text-ink-soft">{about}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <Plans />
      </main>
      <footer className="border-0 border-t border-solid border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-8 text-ink-soft sm:px-6">
          <BrandMark size={28} />
          <span>Made by <a href="https://ed5enterprise.com" className={link}>{brand.company}</a></span>
        </div>
      </footer>
    </div>
  );
}
