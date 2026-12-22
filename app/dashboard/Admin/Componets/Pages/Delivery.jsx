'use client';
import { useState } from 'react';
import { Button, Form, InputNumber, Select, Skeleton, message } from 'antd';
import LoadError from '@/app/Components/ui/LoadError';
import useAnswer from '@/app/Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { COUNTRY_CODES } from '@/lib/countries';
import { countryName } from '@/lib/orderWords';

const COUNTRIES = COUNTRY_CODES.map((code) => ({ value: code, label: countryName(code) })).sort((a, b) => a.label.localeCompare(b.label));

// Where the shop delivers and the one price it charges for that.
export default function Delivery() {
  const { answer, error, reload } = useAnswer('/api/seller/delivery');
  const [saving, setSaving] = useState(false);

  const save = async ({ countries, price }) => {
    setSaving(true);
    try {
      await askServer('PUT', '/api/seller/delivery', { countries, price: Math.round(price * 100) });
      message.success('Delivery saved');
    } catch (problem) {
      message.error(problem.message);
    }
    setSaving(false);
  };

  if (error) return <LoadError onRetry={reload}>Your delivery settings could not be loaded.</LoadError>;
  if (!answer) return <Skeleton active paragraph={{ rows: 4 }} />;
  return (
    <Form layout="vertical" className="max-w-xl" onFinish={save} requiredMark={false} initialValues={{ countries: answer.countries, price: answer.price / 100 }}>
      <p className="mt-0 mb-6 text-ink-soft">Shoppers give their address when they pay. Digital products and services skip this.</p>
      <Form.Item name="countries" label="Countries you deliver to" rules={[{ required: true, message: 'Choose at least one country' }]}>
        <Select mode="multiple" options={COUNTRIES} optionFilterProp="label" placeholder="Choose countries" />
      </Form.Item>
      <Form.Item name="price" label="Delivery price per order" extra="Put 0 for free delivery." rules={[{ required: true, message: 'Enter a price, or 0 for free delivery' }]}>
        <InputNumber min={0} max={1000} precision={2} prefix="$" inputMode="decimal" className="w-full!" />
      </Form.Item>
      <Button type="primary" htmlType="submit" loading={saving}>Save delivery</Button>
    </Form>
  );
}
