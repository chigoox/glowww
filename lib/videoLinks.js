// Turns whatever link somebody pasted into something a page can play.

const seconds = (time) => {
  if (/^\d+s?$/.test(time || '')) return parseInt(time, 10);
  const [, h = 0, m = 0, s = 0] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(time || '') || [];
  return h * 3600 + m * 60 + Number(s);
};

const parsed = (link) => {
  try { return new URL(/^[\w-]+(\.[\w-]+)+\//.test(link) ? `https://${link}` : link); } catch { return null; }
};

function youtube({ hostname, pathname, searchParams }, { autoplay, muted, loop, controls = true }) {
  const [first, second] = pathname.split('/').filter(Boolean);
  const id = hostname === 'youtu.be' ? first : searchParams.get('v') || (['embed', 'shorts', 'live', 'v'].includes(first) ? second : '');
  if (!/^[\w-]{6,}$/.test(id || '')) return null;
  const start = seconds(searchParams.get('t') || searchParams.get('start'));
  return [`https://www.youtube-nocookie.com/embed/${id}`, {
    ...(start && { start }), ...(autoplay && { autoplay: 1 }), ...((autoplay || muted) && { mute: 1 }),
    // YouTube only repeats a list, so it gets a list of one.
    ...(loop && { loop: 1, playlist: id }), ...(!controls && { controls: 0 })
  }];
}

function vimeo({ pathname, searchParams }, { autoplay, muted, loop, controls = true }) {
  const [, id, hash] = /\/(\d+)(?:\/([\da-f]+))?\/?$/.exec(pathname) || [];
  if (!id) return null;
  const h = hash || searchParams.get('h');
  return [`https://player.vimeo.com/video/${id}`, {
    ...(h && { h }), ...(autoplay && { autoplay: 1 }), ...((autoplay || muted) && { muted: 1 }), ...(loop && { loop: 1 }), ...(!controls && { controls: 0 })
  }];
}

// { embed } is a player to frame, { file } a video to play here, and null is nothing we can play.
export function videoOf(link, how = {}) {
  const typed = typeof link === 'string' ? link.trim() : '';
  if (!typed) return null;
  const address = parsed(typed);
  const host = address?.hostname.replace(/^(www|m|music)\./, '');
  const player = ['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host) ? youtube : ['vimeo.com', 'player.vimeo.com'].includes(host) ? vimeo : null;
  if (player) {
    const [embed, settings] = player({ hostname: host, pathname: address.pathname, searchParams: address.searchParams }, how) || [];
    const asked = String(new URLSearchParams(settings));
    return embed ? { embed: asked ? `${embed}?${asked}` : embed } : null;
  }
  return !address || /^(https?|blob):$/.test(address.protocol) || typed.startsWith('data:video/') ? { file: typed } : null;
}
