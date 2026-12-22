// A copy of `settings` with the one at `path` ('snap.size') changed.
export function withSetting(settings, path, value) {
  const [key, ...rest] = path.split('.');
  return { ...settings, [key]: rest.length ? withSetting(settings?.[key] || {}, rest.join('.'), value) : value };
}
