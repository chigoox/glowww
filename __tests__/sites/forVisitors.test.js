// Getting a saved page ready for visitors: mended where it's broken, and with nothing in it that could run.
const { forVisitors } = require('@/lib/forVisitors');

const block = (resolvedName, props = {}, more = {}) => ({ type: { resolvedName }, props, nodes: [], linkedNodes: {}, parent: 'ROOT', ...more });
const root = (...nodes) => block('Root', {}, { nodes, parent: null, isCanvas: true });
const written = (content) => forVisitors({ ROOT: root('p'), p: block('Paragraph', { content }) }).p.props.content;

test('a sound page comes through with everything in it', () => {
  const page = { ROOT: root('box'), box: block('Box', { width: '100%' }, { nodes: ['words'], isCanvas: true }), words: block('Text', { text: 'Hello' }, { parent: 'box' }) };
  expect(forVisitors(page)).toMatchObject(page);
});

test('a block that lost its type goes, with every mention of it, and the rest stays', () => {
  const page = forVisitors({ ROOT: root('gone', 'bad', 'form'), bad: { props: {} }, form: block('Form', {}, { linkedNodes: { drop: 'nowhere', area: 'area' } }), area: block('FormInputDropArea', {}, { parent: 'form' }) });
  expect(Object.keys(page).sort()).toEqual(['ROOT', 'area', 'form']);
  expect(page.ROOT.nodes).toEqual(['form']);
  expect(page.form.linkedNodes).toEqual({ area: 'area' });
});

test('old pages kept the type as a plain word', () => {
  expect(forVisitors({ ROOT: { ...root('t'), type: 'Root' }, t: { ...block('Text', { text: 'Hi' }), type: 'Text' } }).t.type).toEqual({ resolvedName: 'Text' });
});

test.each([[undefined], [null], [{}], [{ a: block('Text') }], ['words']])('%j is an empty page', (saved) => {
  expect(forVisitors(saved)).toBeNull();
});

test('writing keeps its looks, links, lists, tables, pictures and videos', () => {
  const kept = [
    '<p style="text-align:center;line-height:1.4"><strong>Bold</strong> <em>and</em> <a href="/prices" target="_blank" rel="noopener">a link</a></p>',
    '<ul><li>One</li></ul>', '<h2 id="hours" class="big">Hours</h2>',
    '<table><tbody><tr><td colspan="2">Mon</td></tr></tbody></table>',
    '<iframe src="https://www.youtube.com/embed/x" width="560" height="315" allowfullscreen></iframe>'
  ];
  kept.forEach((html) => expect(written(html).replace(/allowfullscreen=""/, 'allowfullscreen').replace(/;"/g, '"')).toBe(html));
  expect(written('<img src="https://pictures.example/a.jpg" alt="A cut">')).toMatch(/^<img src="https:\/\/pictures\.example\/a\.jpg" alt="A cut" ?\/?>$/);
});

test.each([
  ['<p>Hi<script>steal()</script></p>', '<p>Hi</p>'],
  ['<img src="x" onerror="steal()">', '<img src="x" />'],
  ['<a href="javascript:steal()">Free</a>', '<a>Free</a>'],
  ['<iframe srcdoc="<script>steal()</script>"></iframe>', '<iframe></iframe>'],
  ['<iframe src="/dashboard"></iframe>', '<iframe></iframe>'],
  ['<svg onload="steal()"><circle/></svg>ok', 'ok'],
  ['<form action="https://bad.example"><input name="card"></form>ok', 'ok']
])('writing can never run anything: %s', (html, left) => {
  expect(written(html)).toBe(left);
});

test('captions on slides are cleaned too', () => {
  const page = forVisitors({ ROOT: root('c'), c: block('Carousel', { slides: [{ url: '/a.jpg', caption: '<b>New</b><img src=x onerror=steal()>' }, { url: '/b.jpg' }] }) });
  expect(page.c.props.slides).toEqual([{ url: '/a.jpg', caption: '<b>New</b><img src="x" />' }, { url: '/b.jpg' }]);
});

test("a video or slideshow nobody has filled in is left out: only the owner can do anything about it", () => {
  const page = forVisitors({
    ROOT: root('v', 'v2', 'c', 'c2', 'c3', 'full', 'words'), v: block('Video', { videoSrc: '' }), v2: block('Video', { videoSrc: 'https://www.youtube.com/@fades' }),
    c: block('Carousel', { slides: [] }), c2: block('Carousel'), c3: block('Carousel', { slides: [{ type: 'image', url: '' }] }),
    full: block('Video', { videoSrc: 'https://youtu.be/dQw4w9WgXcQ' }), words: block('Text', { text: 'Hello' })
  });
  expect(page.ROOT.nodes).toEqual(['full', 'words']);
  expect(Object.keys(page)).toEqual(['ROOT', 'full', 'words']);
});
