import { started } from '@/lib/pageDetails';
import { lookUp } from '@/lib/startFrom';

const CARD = 'https://vcard.ed5enterprise.com/u/tony';
const card = (more = {}) => ({
  card: 'tony', boox: '',
  details: { name: 'Tony Reyes', intro: 'Barber in Newark.', phone: '555 0142', email: 'tony@example.com', address: '', bookingLink: 'https://cal.com/tony', links: [{ label: 'Instagram', to: 'https://instagram.com/tony' }], photos: 2 },
  ...more
});
const shop = {
  business: 'fadehouse', shown: { services: [{ name: 'Skin fade', price: '$45', time: '45 min' }] },
  details: { name: 'Fade House', intro: '', about: 'Since 2019.', phone: '555 0100', address: '12 High St', hours: [], links: [], photos: 3 }
};
const gone = Object.assign(new Error('There’s no business called “fadehouse” on Boox.'), { code: 'NOT_FOUND' });
const answers = (known) => async (method, path) => {
  const answer = Object.entries(known).find(([start]) => path.startsWith(start))?.[1];
  if (!answer) throw new Error(`Asked for ${path}`);
  if (answer instanceof Error) throw answer;
  return answer;
};

test('a card fills in the form', async () => {
  const found = await lookUp(CARD, answers({ '/api/voidcard?card=https%3A%2F%2Fvcard': card() }));
  expect(found.changes(started('My site'), 'My site')).toEqual({
    card: 'tony', name: 'Tony Reyes', intro: 'Barber in Newark.', phone: '555 0142', email: 'tony@example.com', bookingLink: 'https://cal.com/tony', links: [{ label: 'Instagram', to: 'https://instagram.com/tony' }]
  });
  expect(found).toMatchObject({ card: 'tony', trouble: '', photos: ['/api/voidcard/photo?card=tony&photo=0', '/api/voidcard/photo?card=tony&photo=1'] });
});

test('nothing somebody typed is replaced', async () => {
  const found = await lookUp(CARD, answers({ '/api/voidcard': card() }));
  const changes = found.changes({ ...started('Reyes Cuts'), phone: '555 9999' }, 'My site');
  expect(changes).not.toHaveProperty('name');
  expect(changes).not.toHaveProperty('phone');
});

test('a card that takes bookings on Boox connects them too, and the business speaks for itself', async () => {
  const found = await lookUp(CARD, answers({ '/api/voidcard': card({ boox: 'fadehouse' }), '/api/boox?business=fadehouse': shop }));
  expect(found.changes(started('My site'), 'My site')).toMatchObject({
    boox: 'fadehouse', name: 'Fade House', phone: '555 0100', address: '12 High St', about: 'Since 2019.',
    intro: 'Barber in Newark.', email: 'tony@example.com', services: [{ name: 'Skin fade', price: '$45', minutes: '45 min' }]
  });
  expect(found.photos).toEqual([0, 1, 2].map((at) => `/api/boox/photo?business=fadehouse&photo=${at}`));
});

test('social links come from both, with the business’s own first', async () => {
  const theirs = { ...shop, details: { ...shop.details, links: [{ label: 'Instagram', to: 'https://instagram.com/fadehouse' }] } };
  const both = card({ boox: 'fadehouse', details: { ...card().details, links: [{ label: 'Instagram', to: 'https://instagram.com/tony' }, { label: 'TikTok', to: 'https://tiktok.com/@tony' }] } });
  const found = await lookUp(CARD, answers({ '/api/voidcard': both, '/api/boox': theirs }));
  expect(found.changes(started(), '').links).toEqual([{ label: 'Instagram', to: 'https://instagram.com/fadehouse' }, { label: 'TikTok', to: 'https://tiktok.com/@tony' }]);
});

test('the card’s photos do when the business has none', async () => {
  const bare = { ...shop, details: { ...shop.details, photos: 0 } };
  const found = await lookUp(CARD, answers({ '/api/voidcard': card({ boox: 'fadehouse' }), '/api/boox': bare }));
  expect(found.photos).toHaveLength(2);
});

test('a card still fills in the form when its bookings can’t be found', async () => {
  const found = await lookUp(CARD, answers({ '/api/voidcard': card({ boox: 'fadehouse' }), '/api/boox': gone }));
  expect(found.trouble).toBe(gone.message);
  expect(found.changes(started(), '')).toMatchObject({ name: 'Tony Reyes' });
  expect(found.changes(started(), '')).not.toHaveProperty('boox');
});

test.each(['https://boox.ed5enterprise.com/fadehouse/Booking', 'fadehouse'])('%s is a business on Boox', async (typed) => {
  const found = await lookUp(typed, answers({ '/api/boox?business=': shop }));
  expect(found.changes(started(), '')).toMatchObject({ boox: 'fadehouse', name: 'Fade House' });
  expect(found.card).toBe('');
});

test('a link to neither says what to paste', async () => {
  await expect(lookUp('https://example.com/tony', answers({}))).rejects.toThrow('That isn’t a VoidCard or Boox link. Copy the link to your card or your booking page and paste it here.');
});

test('what goes wrong with the only thing pasted is said', async () => {
  await expect(lookUp('fadehouse', answers({ '/api/boox': gone }))).rejects.toThrow(gone.message);
});
