'use client';
import { useState } from 'react';
import { Button, Checkbox, Form, Input, message } from 'antd';
import RichEditor from '../../../Components/ui/RichEditor';
import { askServer } from '@/lib/authFetch';

const isEmpty = (html = '') => !html.replace(/<[^>]*>|&nbsp;/g, '').trim() && !/<img/i.test(html);
const hasMessage = { validator: (_, html) => (isEmpty(html) ? Promise.reject(new Error('Write a message')) : Promise.resolve()) };

export default function Write({ siteId, draft, onDone }) {
  const [form] = Form.useForm();
  const [doing, setDoing] = useState(null);

  const run = async (what, change, done, next) => {
    setDoing(what);
    try {
      await change();
      message.success(done);
      onDone(next);
    } catch (error) {
      console.error(error);
      message.error(error.message);
      setDoing(null);
    }
  };
  const saveDraft = (email) => askServer('POST', '/api/email/drafts', { id: draft?.id, siteId, mode: 'custom', to: email.to || '', subject: email.subject, body: email.body, marketing: email.marketing });

  const send = (email) => run('send', async () => {
    if (!draft) return askServer('POST', '/api/email/custom-send', { siteId, to: email.to, subject: email.subject, html: email.body, marketing: email.marketing });
    // What is on the screen is what must go out, so the draft is brought up to date first.
    await saveDraft(email);
    return askServer('POST', '/api/email/drafts/send', { id: draft.id });
  }, 'Email sent', 'sent');

  const keep = async () => {
    const email = await form.validateFields(['subject', 'body']).then(() => form.getFieldsValue(), () => null);
    if (email) run('keep', () => saveDraft(email), 'Draft saved', 'drafts');
  };

  return (
    <Form form={form} layout="vertical" onFinish={send} initialValues={{ to: '', subject: '', body: '', marketing: false, ...draft }} className="max-w-3xl" requiredMark={false}>
      <Form.Item name="to" label="To" rules={[{ required: true, type: 'email', message: 'Enter one email address' }]}>
        <Input type="email" placeholder="sam@example.com" />
      </Form.Item>
      <Form.Item name="subject" label="Subject" rules={[{ required: true, whitespace: true, message: 'Give your email a subject' }]}>
        <Input />
      </Form.Item>
      <Form.Item name="body" label="Message" rules={[hasMessage]} valuePropName="value" trigger="onChange">
        <RichEditor height={320} />
      </Form.Item>
      <Form.Item name="marketing" valuePropName="checked" extra="Adds an unsubscribe link, and won't send to anyone who has unsubscribed.">
        <Checkbox>This is marketing, such as an offer or news</Checkbox>
      </Form.Item>
      <div className="flex gap-2">
        <Button type="primary" htmlType="submit" loading={doing === 'send'} disabled={Boolean(doing)}>Send email</Button>
        <Button onClick={keep} loading={doing === 'keep'} disabled={Boolean(doing)}>Save draft</Button>
      </div>
    </Form>
  );
}
