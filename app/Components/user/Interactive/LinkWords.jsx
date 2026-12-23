import './link.css';

// Leaves the site, or stays on it.
const AWAY = <><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6M10 14 21 3" /></>;
const CHAIN = <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />;

// The words of a link, with its small picture. `children` stands in for the words while they're typed.
export default function LinkWords({ look: { text, showIcon, iconPosition }, goesTo = '', children }) {
  const icon = showIcon && (
    <svg width="0.8em" height="0.8em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {/^https?:/i.test(goesTo) ? AWAY : CHAIN}
    </svg>
  );
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'inherit' }}>
      {iconPosition === 'before' && icon}
      {children || <span style={{ minHeight: '1em' }}>{text}</span>}
      {iconPosition === 'after' && icon}
    </span>
  );
}
