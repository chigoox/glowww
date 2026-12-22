// The platform admin's decisions, kept apart from its screens.
export const ADMIN_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'sites', label: 'Sites' },
  { key: 'people', label: 'People' },
  { key: 'templates', label: 'Templates' },
  { key: 'emails', label: 'Emails' },
  { key: 'services', label: 'Services' }
];

export const adminTab = (search) => ADMIN_TABS.find(({ key }) => key === new URLSearchParams(search).get('tab'))?.key || 'overview';

// The part of a list someone has asked for. `words` can be in any of `fields`;
// `only` has to match exactly, where '' means any.
export function showing(list, { words = '', fields, only = {} }) {
  const wanted = words.trim().toLowerCase();
  return list.filter((item) => (
    Object.entries(only).every(([field, value]) => !value || item[field] === value)
    && (!wanted || fields.some((field) => String(item[field] ?? '').toLowerCase().includes(wanted)))
  ));
}
