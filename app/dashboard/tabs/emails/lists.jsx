'use client';
import { useState } from 'react';
import { Button, Drawer, Form, Input, Popconfirm, Skeleton, Table, message } from 'antd';
import LoadError from '../../../Components/ui/LoadError';
import EmailFrame from '../../../Components/email/EmailFrame';
import useAnswer from '../../../Hooks/useAnswer';
import { askServer, authFetch } from '@/lib/authFetch';
import { emailKind, emailStatus, unsubscribeReason } from '@/lib/emailWords';
import { shortDate } from '@/lib/format';

const phones = { x: 640 };

function Nothing({ children }) {
  return <div className="rounded-xl border border-dashed border-line px-6 py-12 text-center text-ink-soft">{children}</div>;
}

// Runs one change and says how it went. Resolves to whether it worked.
const attempt = async (change, done) => {
  try {
    await change();
    message.success(done);
    return true;
  } catch (error) {
    console.error(error);
    message.error(error.message);
    return false;
  }
};

function OneEmail({ id, onClose }) {
  const { answer, error, reload } = useAnswer(id && `/api/email/messages/${id}`);
  const [again, setAgain] = useState(false);
  const sendAgain = async () => {
    setAgain(true);
    if (await attempt(() => askServer('POST', '/api/email/resend', { messageId: id }), 'Email sent')) onClose(true);
    setAgain(false);
  };
  const email = answer?.message;
  const html = answer?.rendered?.html;
  return (
    <Drawer title={email?.subject || 'Email'} open={Boolean(id)} onClose={() => onClose(false)} width={560}>
      {error ? <LoadError onRetry={reload}>This email could not be loaded.</LoadError> : !email ? <Skeleton active /> : (
        <div className="flex flex-col gap-4">
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ink [&_dd]:m-0 [&_dt]:text-ink-soft">
            <dt>To</dt><dd className="break-all">{email.to}</dd>
            <dt>Sent</dt><dd>{shortDate(email.sentAt || email.createdAt)}</dd>
            <dt>Status</dt><dd>{emailStatus(email.status)}</dd>
          </dl>
          {email.bounceDescription && <p className="m-0 text-warn">{email.bounceDescription}</p>}
          {html ? <><EmailFrame html={html} height={460} /><div><Button onClick={sendAgain} loading={again}>Send again</Button></div></>
            : <p className="m-0 text-ink-soft">We don't keep a copy of emails you write yourself.</p>}
        </div>
      )}
    </Drawer>
  );
}

export function Sent({ siteId, onWrite }) {
  const [open, setOpen] = useState(null);
  const [more, setMore] = useState({ messages: [] });
  const [busy, setBusy] = useState(null);
  const address = `/api/email/messages?siteId=${encodeURIComponent(siteId)}&limit=20`;
  const { answer, error, loading, reload } = useAnswer(address);

  if (error) return <LoadError onRetry={reload}>Your emails could not be loaded.</LoadError>;
  const messages = [...(answer?.messages || []), ...more.messages];
  if (!loading && !messages.length) {
    return <Nothing><p className="mt-0">Order receipts and anything you write to customers will be listed here.</p><Button type="primary" onClick={onWrite}>Write an email</Button></Nothing>;
  }

  const refresh = () => { setMore({ messages: [] }); reload(); };
  const cursor = more.nextCursor === undefined ? answer?.nextCursor : more.nextCursor;
  const loadMore = async () => {
    setBusy('more');
    try {
      const next = await askServer('GET', `${address}&cursor=${encodeURIComponent(cursor)}`);
      setMore({ messages: [...more.messages, ...next.messages], nextCursor: next.nextCursor });
    } catch (failure) {
      console.error(failure);
      message.error(failure.message);
    }
    setBusy(null);
  };
  const save = async () => {
    setBusy('save');
    try {
      const file = await authFetch(`/api/email/messages/export?siteId=${encodeURIComponent(siteId)}`);
      if (!file.ok) throw new Error('The list could not be downloaded. Try again.');
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await file.blob()), download: 'emails.csv' });
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (failure) {
      console.error(failure);
      message.error(failure.message);
    }
    setBusy(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end"><Button onClick={save} loading={busy === 'save'} disabled={!messages.length}>Download list</Button></div>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={messages}
        pagination={false}
        scroll={phones}
        columns={[
          { title: 'Subject', dataIndex: 'subject', render: (subject, { id }) => <Button type="link" className="h-auto whitespace-normal px-0 text-left" onClick={() => setOpen(id)}>{subject}</Button> },
          { title: 'To', dataIndex: 'to' },
          { title: 'Kind', dataIndex: 'templateKey', render: emailKind },
          { title: 'Status', dataIndex: 'status', render: emailStatus },
          { title: 'Date', dataIndex: 'createdAt', render: shortDate }
        ]}
      />
      {cursor && <div className="text-center"><Button onClick={loadMore} loading={busy === 'more'}>Show more</Button></div>}
      <OneEmail id={open} onClose={(changed) => { setOpen(null); if (changed) refresh(); }} />
    </div>
  );
}

export function Drafts({ siteId, onEdit, onSent }) {
  const { answer, error, loading, reload } = useAnswer(`/api/email/drafts?siteId=${encodeURIComponent(siteId)}`);
  const [busy, setBusy] = useState(null);
  if (error) return <LoadError onRetry={reload}>Your drafts could not be loaded.</LoadError>;
  if (!loading && !answer.drafts.length) return <Nothing>Emails you save without sending wait here.</Nothing>;

  const run = async (id, change, done) => { setBusy(id); const worked = await attempt(change, done); setBusy(null); reload(); return worked; };
  const send = async (id) => { if (await run(id, () => askServer('POST', '/api/email/drafts/send', { id }), 'Email sent')) onSent(); };
  return (
    <Table
      rowKey="id"
      loading={loading}
      dataSource={answer?.drafts}
      pagination={false}
      scroll={phones}
      columns={[
        { title: 'Subject', dataIndex: 'subject' },
        { title: 'To', dataIndex: 'to', render: (to) => to || 'Nobody yet' },
        { title: 'Changed', dataIndex: 'updatedAt', render: shortDate },
        {
          title: '',
          key: 'actions',
          align: 'right',
          render: (_, draft) => (
            <span className="inline-flex gap-1">
              {draft.mode === 'custom' && <Button type="text" disabled={busy === draft.id} onClick={() => onEdit(draft)}>Edit</Button>}
              <Popconfirm title={`Send this to ${draft.to}?`} okText="Send" onConfirm={() => send(draft.id)} disabled={!draft.to}>
                <Button type="text" disabled={!draft.to} loading={busy === draft.id}>Send</Button>
              </Popconfirm>
              <Popconfirm title="Delete this draft?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => run(draft.id, () => askServer('DELETE', '/api/email/drafts', { id: draft.id }), 'Draft deleted')}>
                <Button type="text" danger disabled={busy === draft.id}>Delete</Button>
              </Popconfirm>
            </span>
          )
        }
      ]}
    />
  );
}

export function Unsubscribed({ siteId }) {
  const { answer, error, loading, reload } = useAnswer(`/api/email/suppressions?siteId=${encodeURIComponent(siteId)}`);
  const [form] = Form.useForm();
  const [adding, setAdding] = useState(false);
  const add = async ({ email }) => {
    setAdding(true);
    if (await attempt(() => askServer('POST', '/api/email/suppressions', { siteId, email }), 'Added to the list')) { form.resetFields(); reload(); }
    setAdding(false);
  };
  const remove = async (id) => { if (await attempt(() => askServer('DELETE', '/api/email/suppressions', { id }), 'Removed from the list')) reload(); };

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 max-w-2xl text-ink-soft">People here never get marketing emails from this site. They still get receipts and messages about their orders.</p>
      <Form form={form} onFinish={add} layout="vertical" requiredMark={false}>
        <div className="flex flex-wrap items-end gap-2">
          <Form.Item name="email" label="Stop marketing emails to" className="mb-0 w-full max-w-xs" rules={[{ required: true, type: 'email', message: 'Enter an email address' }]}>
            <Input type="email" placeholder="sam@example.com" />
          </Form.Item>
          <Button htmlType="submit" loading={adding}>Add</Button>
        </div>
      </Form>
      {error ? <LoadError onRetry={reload}>This list could not be loaded.</LoadError>
        : !loading && !answer.suppressions.length ? <Nothing>Nobody has unsubscribed from this site.</Nothing> : (
          <Table
            rowKey="id"
            loading={loading}
            dataSource={answer?.suppressions}
            pagination={{ pageSize: 20, hideOnSinglePage: true, showSizeChanger: false }}
            scroll={phones}
            columns={[
              { title: 'Email', dataIndex: 'email' },
              { title: 'Why', dataIndex: 'reason', render: unsubscribeReason },
              { title: 'Since', dataIndex: 'createdAt', render: shortDate },
              {
                title: '',
                key: 'actions',
                align: 'right',
                render: (_, { id, email }) => (
                  <Popconfirm title={`Send marketing emails to ${email} again?`} description="Only do this if they asked you to." okText="Remove from list" onConfirm={() => remove(id)}>
                    <Button type="text">Remove</Button>
                  </Popconfirm>
                )
              }
            ]}
          />
        )}
    </div>
  );
}
