// Emails are written by strangers. Shown straight on the page, one could run its
// own code as the signed-in person.
import { renderToStaticMarkup } from 'react-dom/server';
import EmailFrame from '@/app/Components/email/EmailFrame';

it('shows an email locked away from the page around it', () => {
  const html = renderToStaticMarkup(<EmailFrame html={'<img src=x onerror="steal()"><script>steal()</script>'} />);
  // An empty sandbox allows nothing: no scripts, forms or access to the page.
  expect(html).toMatch(/^<iframe [^>]*sandbox=""/);
  expect(html).not.toContain('<script');
  expect(html).not.toContain('<img');
});
