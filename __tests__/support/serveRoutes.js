// A fetch() that answers from the real route handlers, for testing browser code.
// `others` stands in for outside services, by host name.
export const serveRoutes = (routes, others = {}) => async (url, options = {}) => {
  const target = new URL(url, 'https://studio.test');
  if (others[target.hostname]) return others[target.hostname](target, options);
  const handler = routes[target.pathname]?.[options.method || 'GET'];
  if (target.hostname !== 'studio.test' || !handler) throw new Error(`no route for ${options.method || 'GET'} ${url}`);
  return handler(new Request(target, options));
};
