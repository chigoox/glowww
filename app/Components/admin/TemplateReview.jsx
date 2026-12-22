'use client';
import { useState } from 'react';
import { Button, Drawer, Form, Input, Modal, Segmented, Skeleton, message } from 'antd';
import { StarFilled } from '@ant-design/icons';
import LoadError from '../ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { shortDate } from '@/lib/format';
import { showing } from '@/lib/platformAdmin';

const LISTS = {
  waiting: { label: 'To review', none: 'Nothing to review. Templates show here as soon as someone shares one.' },
  approved: { label: 'Approved', none: 'No approved templates yet.' },
  down: { label: 'Taken down', none: 'No template has been taken down.' }
};
const ROUTE = '/api/admin/templates';
const times = (number, one, many) => `${number.toLocaleString('en-US')} ${number === 1 ? one : many}`;

function Picture({ src, className }) {
  return src
    ? <img src={src} alt="" className={`${className} shrink-0 object-cover object-top`} />
    : <span className={`${className} flex shrink-0 items-center justify-center bg-sunken text-xs text-ink-faint`}>No picture</span>;
}

function Row({ template, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full cursor-pointer items-center gap-4 border-0 bg-transparent px-5 py-4 text-left text-ink hover:bg-sunken">
      <Picture src={template.thumbnail} className="h-14 w-24 rounded-md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{template.name}{template.featured && <StarFilled className="ml-2 text-accent!" aria-label="Featured" />}</span>
        <span className="block truncate text-sm text-ink-soft">by {template.maker}</span>
      </span>
      <span className="shrink-0 text-right text-sm text-ink-faint">
        <span className="block first-letter:uppercase">{template.category}</span>
        <span className="block">{shortDate(template.createdAt)}</span>
      </span>
    </button>
  );
}

function Part({ title, children }) {
  return (
    <section className="border-0 border-t border-solid border-line py-4">
      <h3 className="m-0 mb-2 text-base font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

// What is written on the template and where it links to. Shown as plain text: it
// is a stranger's page, so nothing on it runs or can be clicked here.
function Inside({ id }) {
  const { answer, error, reload } = useAnswer(`${ROUTE}?templateId=${encodeURIComponent(id)}`);
  if (error) return <LoadError onRetry={reload}>This template could not be opened.</LoadError>;
  if (!answer) return <Skeleton active />;
  if (!answer.readable) return <p className="m-0 text-ink-soft">This template is damaged and can't be read, so nobody can use it either.</p>;
  return (
    <>
      <Part title="Words on it">
        {answer.words.length === 0 ? <p className="m-0 text-ink-soft">No words.</p>
          : <ul className="m-0 max-h-64 list-none overflow-y-auto p-0">{answer.words.map((words) => <li key={words} className="py-1 [overflow-wrap:anywhere]">{words}</li>)}</ul>}
      </Part>
      <Part title="Addresses it uses">
        {answer.links.length === 0 ? <p className="m-0 text-ink-soft">None.</p>
          : <ul className="m-0 max-h-64 list-none overflow-y-auto p-0">{answer.links.map((link) => <li key={link} className="break-all py-1 text-sm text-ink-soft">{link}</li>)}</ul>}
      </Part>
    </>
  );
}

function Template({ template, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [takingDown, setTakingDown] = useState(false);
  const { id, name, state, featured } = template;

  const ask = async (method, action, more, done) => {
    setBusy(action);
    try {
      await (method === 'DELETE' ? askServer(method, `${ROUTE}?templateId=${encodeURIComponent(id)}`) : askServer(method, ROUTE, { templateId: id, action, ...more }));
      onChanged(done);
    } catch (error) {
      message.error(error.message);
      setBusy(null);
    }
  };
  const remove = () => Modal.confirm({
    title: `Delete ${name}?`,
    content: "It's deleted for good, and its maker loses it too. Sites already made from it stay as they are.",
    okText: 'Delete template',
    okButtonProps: { danger: true },
    onOk: () => ask('DELETE', 'delete', {}, `${name} is deleted`)
  });

  return (
    <div className="text-ink">
      {template.thumbnail && <Picture src={template.thumbnail} className="mb-4 aspect-[1200/630] w-full rounded-lg border border-line" />}
      {template.description && <p className="m-0">{template.description}</p>}
      <p className="mb-4 mt-2 text-sm text-ink-soft">
        By {template.maker}. {template.price > 0 ? `$${template.price}` : 'Free'}, used {times(template.uses, 'time', 'times')}, {template.ratings ? `rated ${template.rating} by ${times(template.ratings, 'person', 'people')}` : 'not rated yet'}.
      </p>
      {state === 'down' && template.reason && <p className="mb-4 mt-0 rounded-lg border border-line px-4 py-3 [overflow-wrap:anywhere]">Taken down: {template.reason}</p>}
      {takingDown ? (
        <Form layout="vertical" requiredMark={false} className="mb-4!" onFinish={({ reason }) => ask('PUT', 'take-down', { reason }, `${name} is taken down`)}>
          <Form.Item name="reason" label="Why are you taking it down?" extra="Its maker sees this." rules={[{ required: true, whitespace: true, message: 'Say why, so its maker can fix it' }]}>
            <Input.TextArea rows={3} maxLength={500} autoFocus />
          </Form.Item>
          <div className="flex gap-2">
            <Button type="primary" danger htmlType="submit" loading={busy === 'take-down'}>Take down</Button>
            <Button onClick={() => setTakingDown(false)}>Cancel</Button>
          </div>
        </Form>
      ) : (
        <div className="flex flex-wrap gap-2 pb-4">
          {state !== 'approved' && <Button type="primary" loading={busy === 'approve'} onClick={() => ask('PUT', 'approve', {}, `${name} is approved`)}>{state === 'down' ? 'Put back' : 'Approve'}</Button>}
          {state !== 'down' && (featured
            ? <Button loading={busy === 'unfeature'} onClick={() => ask('PUT', 'unfeature', {}, `${name} is no longer featured`)}>Stop featuring</Button>
            : <Button loading={busy === 'feature'} onClick={() => ask('PUT', 'feature', {}, `${name} is featured`)}>Feature</Button>)}
          {state !== 'down' && <Button danger onClick={() => setTakingDown(true)}>Take down</Button>}
          {state === 'down' && <Button danger loading={busy === 'delete'} onClick={remove}>Delete</Button>}
        </div>
      )}
      <Inside id={id} />
    </div>
  );
}

// Templates people have shared, for a platform admin to approve, feature or take down.
export default function TemplateReview() {
  const { answer, error, reload } = useAnswer(ROUTE);
  const [list, setList] = useState('waiting');
  const [words, setWords] = useState('');
  const [openId, setOpenId] = useState(null);

  if (error) return <LoadError onRetry={reload}>The templates could not be loaded.</LoadError>;
  if (!answer) return <Skeleton active paragraph={{ rows: 8 }} />;
  const { templates } = answer;
  const shown = showing(templates, { words, fields: ['name', 'maker', 'category', 'description'], only: { state: list } });
  const open = templates.find(({ id }) => id === openId);
  const changed = async (what) => { message.success(what); setOpenId(null); await reload(); };

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 max-w-2xl text-ink-soft">People can use a shared template straight away. Take down anything that shouldn't be here, and feature the best ones so they're suggested first.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={list} onChange={setList} aria-label="Which templates" options={Object.entries(LISTS).map(([value, { label }]) => ({ value, label: `${label} (${templates.filter(({ state }) => state === value).length})` }))} />
        <Input.Search className="min-w-52 flex-1 sm:max-w-xs" allowClear placeholder="Search templates" aria-label="Search templates" value={words} onChange={(event) => setWords(event.target.value)} />
      </div>
      {shown.length === 0 ? <p className="m-0 rounded-xl border border-dashed border-line px-6 py-10 text-center text-ink-soft">{words ? 'No template here matches that.' : LISTS[list].none}</p> : (
        <ul className="m-0 list-none divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel p-0">
          {shown.map((template) => <li key={template.id}><Row template={template} onOpen={() => setOpenId(template.id)} /></li>)}
        </ul>
      )}
      <Drawer open={Boolean(open)} onClose={() => setOpenId(null)} width={520} title={open?.name} styles={{ wrapper: { maxWidth: '100vw' } }}>
        {open && <Template key={open.id} template={open} onChanged={changed} />}
      </Drawer>
    </div>
  );
}
