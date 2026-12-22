// Emails are written by other people, so they are shown where they cannot run
// code or touch the page around them.
export default function EmailFrame({ html, height = 400 }) {
  return (
    <iframe
      sandbox=""
      title="Email"
      srcDoc={html}
      style={{ width: '100%', height, border: '1px solid #ddd', borderRadius: 6, background: '#fff' }}
    />
  );
}
