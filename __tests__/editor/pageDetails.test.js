const { cannotOpen, linkOf, recalled, remember, started, suggestionsFor } = require('@/lib/pageDetails');

describe('links people type for their page', () => {
  test('a web address, with or without https', () => {
    expect(linkOf('booksy.com/fade-room')).toBe('https://booksy.com/fade-room');
    expect(linkOf('https://example.com/book')).toBe('https://example.com/book');
  });
  test('a name on a network they picked goes to their profile there', () => {
    expect(linkOf('@faderoom', 'Instagram')).toBe('https://www.instagram.com/faderoom');
    expect(linkOf('fade.room', 'instagram')).toBe('https://www.instagram.com/fade.room');
    expect(linkOf('@faderoom', 'TikTok')).toBe('https://www.tiktok.com/@faderoom');
    expect(linkOf('@faderoom', 'YouTube')).toBe('https://www.youtube.com/@faderoom');
    expect(linkOf('faderoom', 'Facebook')).toBe('https://www.facebook.com/faderoom');
    expect(linkOf('instagram.com/faderoom', 'Instagram')).toBe('https://instagram.com/faderoom');
  });
  test('anything else leads nowhere, rather than to a page that is not there', () => {
    expect(['booksy', '@faderoom', 'javascript:alert(1)', '/book', '#top', '', undefined].map((to) => linkOf(to))).toEqual(['', '', '', '', '', '', '']);
    expect(linkOf('not a name', 'Instagram')).toBe('');
  });
  test('says so only once something was typed that cannot be opened', () => {
    expect(cannotOpen('')).toBe(false);
    expect(cannotOpen('booksy.com')).toBe(false);
    expect(cannotOpen('@fade', 'Instagram')).toBe(false);
    expect(cannotOpen('booksy')).toBe(true);
  });
});

test('offers the services of a trade that are not on the list yet', () => {
  expect(suggestionsFor('barber', [])).toContain('Skin fade');
  const left = suggestionsFor('barber', [{ name: ' skin fade ' }, undefined, {}]);
  expect(left).not.toContain('Skin fade');
  expect(left).toContain('Haircut');
  expect(suggestionsFor('', [])).toEqual([]);
});

describe('what was typed is kept for next time', () => {
  const store = () => { const kept = {}; return { getItem: (key) => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } }; };
  test('for each site on its own', () => {
    const one = store();
    remember('site-a', { ...started('Fade Room'), phone: '555 0100' }, one);
    expect(recalled('site-a', 'Fade Room', one).phone).toBe('555 0100');
    expect(recalled('site-b', 'Oda & Fern', one)).toEqual(started('Oda & Fern'));
  });
  test('and nothing goes wrong when it was damaged or cannot be kept', () => {
    const damaged = { getItem: () => '{"name":"Fade', setItem: () => { throw new Error('full'); } };
    expect(recalled('site-a', 'Fade Room', damaged)).toEqual(started('Fade Room'));
    expect(() => remember('site-a', started('x'), damaged)).not.toThrow();
    const odd = { getItem: () => '{"name":"Fade Room","services":"x","photos":[1,"https://pictures.example/1.jpg"],"trade":7}' };
    expect(recalled('site-a', '', odd)).toEqual({ ...started('Fade Room'), photos: ['https://pictures.example/1.jpg'] });
  });
});
