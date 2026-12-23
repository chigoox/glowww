'use client';
import { useRef, useState } from 'react';
import { Form, Input, Modal, message } from 'antd';
import { followName } from '@/lib/siteAddress';
import { createSite } from '@/lib/siteRequests';

const ADDRESS = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

// `template` is what the new site starts from; without one it starts empty.
// `called` is the name to suggest. `onLimit` runs when the server says this plan has no room for another site.
export default function CreateSite({ open, template, called, onClose, onCreated, onLimit }) {
  const [form] = Form.useForm();
  const [creating, setCreating] = useState(false);
  const nameBefore = useRef('');

  // The address follows the name until somebody types their own.
  const nameTyped = ({ target }) => {
    form.setFieldsValue({ subdomain: followName(form.getFieldValue('subdomain'), nameBefore.current, target.value) });
    nameBefore.current = target.value;
  };

  const opened = () => {
    if (called) {
      form.setFieldsValue({ siteName: called });
      nameTyped({ target: { value: called } });
    }
    form.getFieldInstance('siteName')?.focus();
  };

  const create = async ({ siteName, description, subdomain }) => {
    setCreating(true);
    try {
      const site = await createSite({ name: siteName, description, subdomain: subdomain || undefined, templateId: template?.id });
      message.success('Site created');
      onCreated(site);
    } catch (error) {
      console.error(error);
      if (error.code === 'SITE_LIMIT') onLimit();
      else message.error(error.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      title="Create site"
      open={open}
      onCancel={onClose}
      onOk={form.submit}
      okText="Create site"
      confirmLoading={creating}
      afterOpenChange={(shown) => shown && opened()}
      afterClose={() => { form.resetFields(); nameBefore.current = ''; }}
      width={480}
    >
      {template && <p className="m-0 text-ink-soft">Starts as your own copy of {template.name}. You can change everything on it.</p>}
      <Form form={form} layout="vertical" onFinish={create} className="pt-4!">
        <Form.Item
          label="Name"
          name="siteName"
          rules={[{ required: true, whitespace: true, message: 'Give your site a name' }, { max: 50, message: 'Keep it to 50 characters or fewer' }]}
        >
          <Input placeholder="Fade Room" onChange={nameTyped} />
        </Form.Item>
        <Form.Item
          label="Web address"
          name="subdomain"
          extra="Where people will find your site. You can change it later."
          rules={[
            { pattern: ADDRESS, message: 'Use lowercase letters, numbers and hyphens, starting and ending with a letter or number' },
            { max: 63, message: 'Keep it to 63 characters or fewer' }
          ]}
        >
          <Input placeholder="fade-room" />
        </Form.Item>
        <Form.Item label="Description (optional)" name="description" extra="Shown in search results and when your site is shared.">
          <Input.TextArea rows={3} showCount maxLength={200} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
