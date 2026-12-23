'use client';
import { useState } from 'react';
import { Button, Form, Input, Modal, Select, Switch, Upload, message } from 'antd';
import { useUploader as uploadTo } from '../../Hooks/useUploader';
import { askServer } from '@/lib/authFetch';
import { CATEGORIES } from '@/lib/galleryList';

const BIGGEST_PICTURE = 10 * 1024 * 1024;
const TAGS = ['Bold', 'Clean', 'Colourful', 'Dark', 'Light', 'Minimal', 'One page', 'Photo-led'];

function Picture({ value, onChange }) {
  const check = (file) => {
    if (!file.type.startsWith('image/')) message.error('Choose a picture, such as a JPG or PNG.');
    else if (file.size > BIGGEST_PICTURE) message.error('That picture is over 10 MB. Choose a smaller one.');
    else onChange({ file, preview: URL.createObjectURL(file) });
    return Upload.LIST_IGNORE;
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      {value && <img src={value.preview} alt="" className="aspect-[1200/630] w-40 rounded-lg border border-line object-cover object-top" />}
      <Upload accept="image/*" showUploadList={false} beforeUpload={check}><Button>{value ? 'Choose another' : 'Choose picture'}</Button></Upload>
      {value && <Button type="text" onClick={() => onChange(undefined)}>Remove</Button>}
    </div>
  );
}

// `readPage` gives the page as it is right now, as text.
export default function SaveTemplate({ open, onClose, readPage }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const save = async ({ picture, ...template }) => {
    setSaving(true);
    try {
      const thumbnail = picture && await uploadTo(new File([picture.file], `${Date.now()}-${picture.file.name}`, { type: picture.file.type }), 'templates');
      await askServer('POST', '/api/templates?action=save', { ...template, thumbnail, jsonData: readPage() });
      message.success({ content: 'Template saved. Find it under Yours in Templates.', duration: 6 });
      onClose();
    } catch (error) {
      console.error(error);
      message.error(error.code?.startsWith('storage/') ? "The picture could not be uploaded. Try again, or save without it." : error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Save as template"
      open={open}
      onCancel={onClose}
      onOk={form.submit}
      okText="Save template"
      confirmLoading={saving}
      afterOpenChange={(shown) => shown && form.getFieldInstance('name')?.focus()}
      afterClose={() => form.resetFields()}
      width={520}
    >
      <p className="m-0 text-ink-soft">Keeps a copy of this page to start other pages and sites from. Changing the page later leaves the template as it is.</p>
      <Form form={form} layout="vertical" onFinish={save} scrollToFirstError={{ focus: true }} className="pt-4!">
        <Form.Item label="Name" name="name" rules={[{ required: true, whitespace: true, message: 'Give the template a name' }]}>
          <Input placeholder="Sunday chair" maxLength={80} />
        </Form.Item>
        <Form.Item label="What it's for" name="category" rules={[{ required: true, message: "Choose what it's for" }]}>
          <Select placeholder="Choose one" options={CATEGORIES} />
        </Form.Item>
        <Form.Item label="Description (optional)" name="description">
          <Input.TextArea rows={3} showCount maxLength={500} />
        </Form.Item>
        <Form.Item label="Style (optional)" name="tags" extra="Words people might search for. Choose some or type your own.">
          <Select mode="tags" maxCount={10} tokenSeparators={[',']} options={TAGS.map((value) => ({ value }))} />
        </Form.Item>
        <Form.Item label="Picture (optional)" name="picture" extra="Without one, the card shows the first words on the page.">
          <Picture />
        </Form.Item>
        <Form.Item label="Share with everyone" name="isListed" valuePropName="checked" initialValue={false} extra="Anyone can then start a site from it. Your name is shown with it." className="mb-0!">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
