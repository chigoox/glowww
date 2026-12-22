const { getBytes, listAll, ref, uploadBytes } = require('firebase/storage');
const { leave, nobody, person, server } = require('./emulator');

const people = {};
beforeAll(async () => {
  Object.assign(people, { server: server(), nobody: nobody(), ann: person('ann'), bob: person('bob') });
  await uploadBytes(ref(people.server.files, 'users/ann/media/images/kept.png'), new Uint8Array(3), { contentType: 'image/png' });
});
afterAll(leave);

const MB = 1024 * 1024;
const upload = (who, path, contentType = 'image/png', size = 3) => () => uploadBytes(ref(people[who].files, path), new Uint8Array(size), { contentType });

const allows = (cases) => it.each(Object.entries(cases))('%s', async (_, work) => { await work(); });
const refuses = (cases) => it.each(Object.entries(cases))('%s', async (_, work) => {
  await expect(work()).rejects.toMatchObject({ code: 'storage/unauthorized' });
});

describe('someone can', () => {
  allows({
    'add a picture to their library': upload('ann', 'users/ann/media/images/a.png'),
    'add a video to their library': upload('ann', 'users/ann/media/videos/a.mp4', 'video/mp4', 11 * MB),
    'add a product picture': upload('ann', 'images/ann/Pomade/a.png'),
    'add a logo': upload('ann', 'logos/ann/a.png'),
    'add a category picture': upload('ann', 'categories/ann/a.png'),
    'add a collection picture': upload('ann', 'collections/ann/a.png'),
    'open their own file': () => getBytes(ref(people.ann.files, 'users/ann/media/images/kept.png'))
  });
});

describe('nobody can', () => {
  refuses({
    'upload without signing in': upload('nobody', 'images/ann/Pomade/a.png'),
    'upload into someone else’s library': upload('bob', 'users/ann/media/images/kept.png'),
    'replace someone else’s logo': upload('bob', 'logos/ann/a.png'),
    'upload to a folder nobody owns': upload('ann', 'images/a.png'),
    'upload a web page as a picture': upload('ann', 'users/ann/media/images/a.html', 'text/html'),
    'upload a program': upload('ann', 'users/ann/media/images/a.exe', 'application/octet-stream'),
    'upload a video as a logo': upload('ann', 'logos/ann/a.mp4', 'video/mp4'),
    'upload a huge picture': upload('ann', 'logos/ann/huge.png', 'image/png', 10 * MB + 1),
    'browse someone else’s library': () => listAll(ref(people.bob.files, 'users/ann/media/images')),
    'overwrite a site’s thumbnail': upload('ann', 'thumbnails/ann/s1.png')
  });
});
