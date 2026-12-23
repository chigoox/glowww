'use client';
import { useEffect, useState } from 'react';
import { Button, Drawer, Popconfirm, Segmented, Skeleton, message as notice } from 'antd';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { shortDate } from '@/lib/format';
import { previewOf, replyLink, whoFrom } from '@/lib/messageWords';

const FOLDERS = {
  Inbox: { url: '/api/messages?limit=20', junk: false, none: 'No messages yet. When someone fills in the form on one of your published sites, it lands here and in your email.' },
  Junk: { url: '/api/messages?limit=20&folder=junk', junk: true, none: 'Nothing here. Messages that look like a robot sent them come here instead of your inbox.' }
};

function Row({ message, onOpen }) {
  const { read, siteName, createdAt } = message;
  return (
    <button type="button" onClick={onOpen} className="flex w-full cursor-pointer items-start gap-3 border-0 bg-transparent py-4 pr-5 pl-4 text-left text-ink hover:bg-sunken">
      <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${read ? '' : 'bg-accent'}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {!read && <span className="sr-only">Unread. </span>}
        <span className={`block truncate ${read ? '' : 'font-semibold'}`}>{whoFrom(message)}</span>
        <span className="block truncate text-sm text-ink-soft">{previewOf(message)}</span>
      </span>
      <span className="max-w-[40%] shrink-0 text-right text-sm">
        <span className="block text-ink-soft">{shortDate(createdAt)}</span>
        <span className="block truncate text-ink-faint">{siteName}</span>
      </span>
    </button>
  );
}

const linkFor = { email: (value) => `mailto:${encodeURIComponent(value)}`, tel: (value) => `tel:${value.replace(/[^\d+]/g, '')}` };

// One message in full. `onChange` and `onDelete` answer once the server has.
function Message({ message, onChange, onDelete }) {
  const [busy, setBusy] = useState(null);
  const { read, junk, answers, siteName, pageName, formTitle } = message;
  const during = (what, act) => async () => {
    setBusy(what);
    await act();
    setBusy(null);
  };
  const reply = replyLink(message);

  return (
    <div className="flex flex-col gap-6 text-ink">
      <dl className="m-0 flex flex-col gap-4">
        {answers.map(({ label, type, value }, index) => (
          <div key={index}>
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="m-0 whitespace-pre-wrap break-words">{linkFor[type] ? <a href={linkFor[type](value)}>{value}</a> : value}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 text-sm text-ink-soft">
        Sent from {[formTitle && `“${formTitle}”`, pageName && `the ${pageName} page`].filter(Boolean).join(' on ') || 'a form'}{siteName && ` of ${siteName}`}, {new Date(message.createdAt).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}
      </p>
      <div className="flex flex-wrap gap-2 border-0 border-t border-solid border-line pt-5">
        {reply && <Button type="primary" href={reply}>Reply by email</Button>}
        <Button loading={busy === 'read'} onClick={during('read', () => onChange({ read: !read }))}>{read ? 'Mark as unread' : 'Mark as read'}</Button>
        <Button loading={busy === 'junk'} onClick={during('junk', () => onChange({ junk: !junk }, junk ? 'Moved to your inbox' : 'Moved to junk'))}>{junk ? 'Not junk' : 'Move to junk'}</Button>
        <Popconfirm title="Delete this message?" description="This can't be undone." okText="Delete" cancelText="Keep it" okButtonProps={{ danger: true }} onConfirm={during('delete', onDelete)}>
          <Button danger loading={busy === 'delete'}>Delete</Button>
        </Popconfirm>
      </div>
    </div>
  );
}

// What visitors sent through the forms on your sites, newest first.
// `onUnread` is told how many are still unread whenever that is known.
export default function Messages({ onUnread }) {
  const [folder, setFolder] = useState('Inbox');
  const [openId, setOpenId] = useState(null);
  const [older, setOlder] = useState({}); // { url, messages, nextCursor }: what "Show older messages" added
  const [changes, setChanges] = useState({}); // by id, since the list was loaded; null once deleted
  const [fetching, setFetching] = useState(false);
  const { url, junk, none } = FOLDERS[folder];
  const { answer, error, loading, reload } = useAnswer(url);

  const unread = answer?.unread;
  useEffect(() => { if (unread !== undefined) onUnread(unread); }, [unread, onUnread]);

  const added = older.url === url ? older : { messages: [], nextCursor: answer?.nextCursor };
  const messages = [...(answer?.messages || []), ...added.messages]
    .filter(({ id }) => changes[id] !== null)
    .map((message) => ({ ...message, ...changes[message.id] }))
    .filter((message) => message.junk === junk);
  const open = messages.find(({ id }) => id === openId);

  const showOlder = async () => {
    setFetching(true);
    try {
      const next = await askServer('GET', `${url}&cursor=${added.nextCursor}`);
      setOlder({ url, messages: [...added.messages, ...next.messages], nextCursor: next.nextCursor });
    } catch (problem) {
      notice.error(problem.message);
    }
    setFetching(false);
  };

  // A change shows once the server has kept it.
  const ask = async (id, method, change, done) => {
    try {
      const { unread: left } = await askServer(method, '/api/messages', { id, ...change });
      setChanges((all) => ({ ...all, [id]: method === 'DELETE' ? null : { ...all[id], ...change } }));
      onUnread(left);
      if (change.read === false) setOpenId(null); // open and unread would contradict each other
      if (done) notice.success(done);
    } catch (problem) {
      notice.error(problem.message);
    }
  };
  const see = (message) => {
    setOpenId(message.id);
    if (!message.read) ask(message.id, 'PATCH', { read: true });
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div><Segmented options={Object.keys(FOLDERS)} value={folder} onChange={(next) => { setFolder(next); setOpenId(null); }} aria-label="Which messages to show" /></div>
      {error && <LoadError onRetry={reload}>Your messages could not be loaded.</LoadError>}
      {loading && !answer && <Skeleton active paragraph={{ rows: 6 }} />}
      {answer && !messages.length && !added.nextCursor && <p className="m-0 max-w-prose text-ink-soft">{none}</p>}
      {messages.length > 0 && (
        <ul className="m-0 list-none divide-x-0 divide-y divide-solid divide-line overflow-hidden rounded-xl border border-solid border-line bg-panel p-0" aria-busy={loading}>
          {messages.map((message) => <li key={message.id}><Row message={message} onOpen={() => see(message)} /></li>)}
        </ul>
      )}
      {added.nextCursor && <Button className="self-start" loading={fetching} onClick={showOlder}>Show older messages</Button>}
      <Drawer open={Boolean(open)} onClose={() => setOpenId(null)} width={460} destroyOnHidden title={open && whoFrom(open)}>
        {open && <Message key={open.id} message={open} onChange={(change, done) => ask(open.id, 'PATCH', change, done)} onDelete={() => ask(open.id, 'DELETE', {}, 'Message deleted')} />}
      </Drawer>
    </div>
  );
}
