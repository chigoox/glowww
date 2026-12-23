// Whatever link somebody copies from YouTube or Vimeo has to play.
import { videoOf } from '@/lib/videoLinks';

const youtube = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';

test.each([
  ['https://www.youtube.com/watch?v=dQw4w9WgXcQ'], ['https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&list=PL1'], ['https://m.youtube.com/watch?v=dQw4w9WgXcQ'],
  ['https://youtu.be/dQw4w9WgXcQ?si=abc'], ['https://www.youtube.com/shorts/dQw4w9WgXcQ'], ['https://www.youtube.com/live/dQw4w9WgXcQ?feature=share'],
  ['https://www.youtube.com/embed/dQw4w9WgXcQ'], ['youtube.com/watch?v=dQw4w9WgXcQ'], [' https://youtu.be/dQw4w9WgXcQ ']
])('%s', (link) => {
  expect(videoOf(link)).toEqual({ embed: youtube });
});

test.each([['https://youtu.be/dQw4w9WgXcQ?t=90', 90], ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s', 90], ['https://youtu.be/dQw4w9WgXcQ?t=1h2m3s', 3723]])('%s starts where it was shared from', (link, start) => {
  expect(videoOf(link)).toEqual({ embed: `${youtube}?start=${start}` });
});

test.each([
  ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'], ['https://vimeo.com/channels/staffpicks/76979871', 'https://player.vimeo.com/video/76979871'],
  ['https://player.vimeo.com/video/76979871', 'https://player.vimeo.com/video/76979871'], ['https://vimeo.com/76979871/abc123def4', 'https://player.vimeo.com/video/76979871?h=abc123def4']
])('%s', (link, embed) => {
  expect(videoOf(link)).toEqual({ embed });
});

test('how it should play is passed on to the player', () => {
  expect(videoOf('https://youtu.be/dQw4w9WgXcQ', { autoplay: true, loop: true, controls: false }).embed).toBe(`${youtube}?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ&controls=0`);
  expect(videoOf('https://vimeo.com/76979871', { muted: true, loop: true }).embed).toBe('https://player.vimeo.com/video/76979871?muted=1&loop=1');
});

test('any other address is a video file', () => {
  for (const file of ['https://files.example/cut.mp4', '/uploads/cut.webm', 'https://files.example/youtube.com/cut.mp4']) expect(videoOf(file)).toEqual({ file });
});

test.each([[''], [undefined], [null], ['https://www.youtube.com/'], ['https://www.youtube.com/@fades'], ['https://vimeo.com/'], ['javascript:alert(1)'], ['https://youtu.be/"><script>']])('%j has nothing to play', (link) => {
  expect(videoOf(link)).toBeNull();
});
