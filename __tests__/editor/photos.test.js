const { BIGGEST_SIDE, fitWithin, photoName } = require('@/lib/photos');

test('large photos come down to a size a page needs, keeping their shape', () => {
  expect(fitWithin(6000, 4000)).toEqual({ width: BIGGEST_SIDE, height: Math.round(BIGGEST_SIDE * 2 / 3) });
  expect(fitWithin(3000, 6000)).toEqual({ width: BIGGEST_SIDE / 2, height: BIGGEST_SIDE });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
});

test('two photos with the same name do not replace each other', () => {
  expect(photoName('IMG 1.HEIC', 'image/jpeg', 'a1')).toBe('a1-img-1.jpg');
  expect(photoName('Zoë & co.png', 'image/png', 'a2')).toBe('a2-zoe-co.png');
  expect(photoName('.jpg', 'image/jpeg', 'a3')).toBe('a3-photo.jpg');
});
