// Answers the way VoidCard does for one card. The tags are copied from what VoidCard's own
// sections draw, without most of their styles.
const CDN = 'https://abcd.supabase.co/storage/v1/object/public/vcard-public/u1/';
const shrunk = (address) => `/_next/image?url=${encodeURIComponent(address)}&amp;w=3840&amp;q=75`;

const HEADER = `<img alt="Tony Reyes cover" loading="lazy" data-nimg="fill" class="object-cover" sizes="100vw" srcSet="${shrunk(`${CDN}cover.jpg`)} 640w" src="${shrunk(`${CDN}cover.jpg`)}"/>
  <img alt="Tony Reyes" loading="lazy" width="96" height="96" data-nimg="1" class="size-24 rounded-full" src="${shrunk(`${CDN}me.jpg`)}"/>`;
const LINKS = `<a href="https://www.instagram.com" data-vc-link="true">Instagram</a>
  <a href="https://instagram.com/fadehouse" target="_blank" rel="noopener noreferrer" aria-label="instagram"><span>instagram</span></a>
  <a href="https://instagram.com/a.friend" data-vc-link="true">My friend</a>
  <a href="https://tiktok.com/@fadehouse" target="_blank" aria-label="tiktok"><span>tiktok</span></a>
  <a href="https://snapchat.com/add/fade" target="_blank" aria-label="snapchat"><span>snapchat</span></a>`;
const GALLERY = `<img alt="Skin fade" width="600" height="750" data-nimg="1" src="${shrunk(`${CDN}one.jpg`)}"/>
  <img alt="" width="600" height="750" data-nimg="1" src="${shrunk(`${CDN}one.jpg`)}"/>
  <img src="https://elsewhere.example/three.jpg" alt="Somebody else’s computer" loading="lazy"/>`;
const BOOKING = '<iframe src="https://boox.ed5enterprise.com/fadehouse/Booking?embed=1&amp;theme=onyx&amp;ref=vcard" title="Booking" loading="lazy"></iframe>';

const TONY = {
  about: { schema_version: 1, url: 'https://vcard.ed5enterprise.com/u/tony', username: 'tony', display_name: 'Tony Reyes', avatar_url: `${CDN}me.jpg`, bio: 'Barber in Newark.\nWalk-ins welcome.', verified: false, links: [] },
  contact: ['BEGIN:VCARD', 'VERSION:3.0', 'FN:Tony Reyes', 'N:Tony Reyes;;;;', 'ORG:Fade\\, Sweat \\& House'.replace('\\&', '&'), 'TITLE:Barber', 'EMAIL;TYPE=INTERNET:tony@example.com', 'TEL;TYPE=CELL:+1 973 555 0142',
    'ADR;TYPE=WORK:;;12 High St\\, Newark\\nNJ 07102;;;;', 'NOTE:Barber in Newark.\\nWalk-ins welcome.', 'URL:https://vcard.ed5enterprise.com/u/tony', 'END:VCARD', ''].join('\r\n'),
  page: `<!DOCTYPE html><html><head><title>Tony</title></head><body><main>${HEADER}${LINKS}${GALLERY}${BOOKING}</main><script>self.__next_f.push([1,"href=\\"https://facebook.com/not-a-link\\""])</script></body></html>`
};

function createFakeCard(cards = { tony: TONY }) {
  const card = {
    asked: [], down: false, status: 200, broken: [], pictures: {},
    async fetch(address) {
      const { origin, pathname } = new URL(address);
      card.asked.push(String(address));
      if (origin !== 'https://vcard.ed5enterprise.com') return card.pictures[address]?.() || new Response('', { status: 404 });
      if (card.down) throw new TypeError('fetch failed');
      const [, name, file = 'page'] = /^\/u\/([^/]+)(?:\/(data\.json|vcard\.vcf))?$/.exec(pathname) || [];
      if (card.broken.includes(file)) return new Response('', { status: 500 });
      if (!cards[name]) return new Response('{}', { status: 404 });
      if (card.status !== 200) return new Response('{}', { status: card.status });
      if (file === 'data.json') return Response.json(cards[name].about);
      return new Response(file === 'page' ? cards[name].page : cards[name].contact);
    }
  };
  return card;
}

module.exports = { createFakeCard, TONY, CDN, BOOKING };
