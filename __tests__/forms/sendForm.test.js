// Sending a form from the page a visitor is on.
import { sendForm } from '@/lib/sendForm';

const fields = [
  { id: 'n', label: 'Name', type: 'text', required: true, options: [] },
  { id: 'e', label: 'Email', type: 'email', required: false, options: [] }
];
const where = { ownerId: 'ann', siteId: 's1', pageId: 'home', formId: 'form' };
const answers = (status, body) => { global.fetch = jest.fn(async () => new Response(JSON.stringify(body), { status })); };
const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; });

it('sends the answers with where they were written', async () => {
  answers(200, { ok: true });
  expect(await sendForm({ where, fields, values: { n: 'Bo', e: '' }, leaveEmpty: '' })).toEqual({ sent: true });
  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe('/api/forms');
  expect(options.method).toBe('POST');
  expect(JSON.parse(options.body)).toEqual({ ...where, values: { n: 'Bo', e: '' }, leaveEmpty: '' });
});

it('says what needs fixing without troubling the server', async () => {
  answers(200, { ok: true });
  expect(await sendForm({ where, fields, values: { e: 'nope' } })).toEqual({ problems: { n: 'Fill in this field', e: 'Enter an email address, like name@example.com' } });
  expect(global.fetch).not.toHaveBeenCalled();
});

it('will not send a form with nothing in it', async () => {
  answers(200, { ok: true });
  const optional = [{ ...fields[1] }];
  expect(await sendForm({ where, fields: optional, values: {} })).toEqual({ error: 'Fill in the form before you send it' });
  expect(global.fetch).not.toHaveBeenCalled();
});

it('says so on a page that is not live, instead of pretending', async () => {
  answers(200, { ok: true });
  expect(await sendForm({ where: null, fields, values: { n: 'Bo' } })).toEqual({ error: 'This form sends messages once the site is published' });
  expect(global.fetch).not.toHaveBeenCalled();
});

it('passes on what the server found wrong', async () => {
  answers(400, { ok: false, error: 'Some answers need another look', problems: { n: 'Choose an option' } });
  expect(await sendForm({ where, fields, values: { n: 'Bo' } })).toEqual({ problems: { n: 'Choose an option' } });
  answers(429, { ok: false, error: 'Too many tries. Wait a few minutes.', code: 'RATE_LIMITED' });
  expect(await sendForm({ where, fields, values: { n: 'Bo' } })).toEqual({ error: 'Too many tries. Wait a few minutes.' });
});

it.each([
  ['there is no connection', () => { global.fetch = jest.fn(async () => { throw new TypeError('Failed to fetch'); }); }],
  ['the server falls over', () => { global.fetch = jest.fn(async () => new Response('<h1>502</h1>', { status: 502 })); }]
])('never claims a message was sent when %s', async (_, set) => {
  set();
  expect(await sendForm({ where, fields, values: { n: 'Bo' } })).toEqual({ error: 'Your message was not sent. Check your connection and try again.' });
});
