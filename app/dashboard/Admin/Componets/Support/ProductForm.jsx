'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Select, Skeleton, Switch, message } from 'antd';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import MediaLibrary from '@/app/Components/editor/MediaLibrary';
import { namesOf, startingProduct, variantsOf } from '@/lib/productForm';
import { saveProduct } from '../../AdminUtil';

const RichEditor = dynamic(() => import('@/app/Components/ui/RichEditor'), { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 5 }} /> });

const MOST_PICTURES = 8;
const choices = (names) => names.map((name) => ({ label: name, value: name }));
const isPrice = { validator: (_, price) => (Number(price) > 0 ? Promise.resolve() : Promise.reject(new Error('Set a price above $0'))) };

function Money(props) {
  return <InputNumber min={0} precision={2} prefix="$" inputMode="decimal" className="w-full!" {...props} />;
}

function Section({ title, children }) {
  return (
    <section className="border-0 border-t border-solid border-line pt-4">
      <h3 className="m-0 mb-3 text-base font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function Pictures({ id, value = [], onChange, onPick }) {
  const move = (from, to) => {
    const next = [...value];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  return (
    <div id={id} className="flex flex-wrap gap-3">
      {value.map((url, index) => (
        <figure key={url} className="m-0 w-28">
          <img src={url} alt={`Picture ${index + 1}`} className="block h-28 w-28 rounded-lg border border-solid border-line object-cover" />
          <figcaption className="mt-1 flex items-center justify-between">
            <Button type="text" size="small" aria-label={`Move picture ${index + 1} earlier`} disabled={index === 0} onClick={() => move(index, index - 1)} icon={<ArrowLeft size={14} />} />
            <Button type="text" size="small" aria-label={`Move picture ${index + 1} later`} disabled={index === value.length - 1} onClick={() => move(index, index + 1)} icon={<ArrowRight size={14} />} />
            <Button type="text" size="small" danger aria-label={`Remove picture ${index + 1}`} onClick={() => onChange(value.filter((_, other) => other !== index))} icon={<Trash2 size={14} />} />
          </figcaption>
        </figure>
      ))}
      {value.length < MOST_PICTURES && (
        <button type="button" onClick={() => onPick((url) => onChange([...new Set([...value, url])]))} className="flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-transparent text-sm text-ink-soft hover:bg-sunken">
          <ImagePlus size={20} aria-hidden />
          Add picture
        </button>
      )}
    </div>
  );
}

function VariantPicture({ value, onChange, onPick, title }) {
  if (!value) return <Button aria-label={`Add a picture for ${title}`} onClick={() => onPick(onChange)} icon={<ImagePlus size={16} />} />;
  return (
    <button type="button" aria-label={`Take the picture off ${title}`} title="Remove picture" onClick={() => onChange(undefined)} className="h-8 w-8 cursor-pointer overflow-hidden rounded-md border border-solid border-line bg-transparent p-0">
      <img src={value} alt="" className="h-full w-full object-cover" />
    </button>
  );
}

function Variants({ form, tracked, onPick }) {
  const make = () => {
    const { options, variants, metadata } = form.getFieldsValue(true);
    const next = variantsOf({ options, variants, price: metadata.price });
    if (!next.length) return message.info('Name an option and give it at least one value first');
    form.setFieldValue('variants', next);
    form.validateFields(['variants']).catch(() => {});
  };
  return (
    <>
      <Form.List name="options">
        {(options, { add, remove }) => (
          <div className="flex flex-col gap-3">
            {options.map(({ key, name }) => (
              <div key={key} className="flex flex-wrap items-start gap-3">
                <Form.Item name={[name, 'name']} label="Option" className="mb-0! w-40"><Input placeholder="Size" /></Form.Item>
                <Form.Item name={[name, 'values']} label="Values" className="mb-0! min-w-48 flex-1">
                  <Select mode="tags" open={false} suffixIcon={null} tokenSeparators={[',']} placeholder="S, M, L" />
                </Form.Item>
                <Button type="text" danger className="mt-[30px]" aria-label={`Remove option ${name + 1}`} onClick={() => remove(name)} icon={<Trash2 size={16} />} />
              </div>
            ))}
            <div className="flex gap-2">
              {options.length < 3 && <Button onClick={() => add({ name: '', values: [] })}>Add option</Button>}
              {options.length > 0 && <Button type="primary" ghost onClick={make}>Make variants</Button>}
            </div>
          </div>
        )}
      </Form.List>
      <Form.List name="variants" rules={[{ validator: (_, variants) => (variants?.length ? Promise.resolve() : Promise.reject(new Error('Add an option, then choose Make variants'))) }]}>
        {(rows, { remove }, { errors }) => (
          <div className="mt-4 flex flex-col">
            {rows.map(({ key, name }) => {
              const title = form.getFieldValue(['variants', name, 'title']);
              return (
                <div key={key} className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-2 border-0 border-t border-solid border-line py-3 sm:grid-cols-[1fr_7rem_7rem_auto]">
                  <span className="self-center text-ink">{title}</span>
                  <div className="flex items-center gap-1 sm:order-last">
                    <Form.Item name={[name, 'active']} valuePropName="checked" noStyle><Switch size="small" aria-label={`Sell ${title}`} /></Form.Item>
                    <Form.Item name={[name, 'image']} noStyle><VariantPicture title={title} onPick={onPick} /></Form.Item>
                    <Button type="text" danger aria-label={`Remove ${title}`} onClick={() => remove(name)} icon={<Trash2 size={16} />} />
                  </div>
                  <Form.Item name={[name, 'price']} rules={[isPrice]} className="mb-0!"><Money aria-label={`Price of ${title}`} /></Form.Item>
                  {tracked
                    ? <Form.Item name={[name, 'quantity']} className="mb-0!"><InputNumber min={0} precision={0} suffix="left" aria-label={`How many ${title} are left`} className="w-full!" /></Form.Item>
                    : <Form.Item name={[name, 'sku']} className="mb-0!"><Input placeholder="SKU" aria-label={`SKU of ${title}`} /></Form.Item>}
                </div>
              );
            })}
            <Form.ErrorList errors={errors} />
          </div>
        )}
      </Form.List>
    </>
  );
}

const Toggle = ({ name, label }) => (
  <Form.Item name={name} label={label} valuePropName="checked" layout="horizontal" colon={false} className="mb-3!"><Switch /></Form.Item>
);

// `product` is the record being edited, or undefined for a new one.
export default function ProductForm({ product, siteInfo, onClose }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  // Holds what to do with the picture that gets picked, while the library is open.
  const [picked, setPicked] = useState(null);
  const [starting] = useState(() => startingProduct(product));
  const hasVariants = Form.useWatch('hasVariants', form) ?? starting.hasVariants;
  const tracked = Form.useWatch('trackQuantity', form) ?? starting.trackQuantity;
  const ships = Form.useWatch('requiresShipping', form) ?? starting.requiresShipping;
  const price = Form.useWatch(['metadata', 'price'], form);
  const cost = Form.useWatch(['metadata', 'costPerItem'], form);
  const pick = (use) => setPicked(() => use);

  const save = async () => {
    setSaving(true);
    try {
      await saveProduct(form.getFieldsValue(true));
      message.success('Product saved');
      onClose();
    } catch (error) {
      console.error(error);
      message.error(error.message);
      setSaving(false);
    }
  };

  return (
    <Modal open title={product ? 'Edit product' : 'Add product'} okText="Save product" onOk={form.submit} confirmLoading={saving} onCancel={onClose} maskClosable={false} width={960}>
      <Form form={form} layout="vertical" initialValues={starting} onFinish={save} requiredMark={false} scrollToFirstError className="grid gap-x-8 pt-2 md:grid-cols-[1fr_18rem]">
        <div className="min-w-0">
          <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Give your product a name' }]}>
            <Input placeholder="Beard oil" />
          </Form.Item>
          <Form.Item name="description" label="Description"><RichEditor height={240} /></Form.Item>
          <Form.Item name="images" label="Pictures" extra="The first picture is the one shoppers see first."><Pictures onPick={pick} /></Form.Item>
          <Section title="Variants">
            <Toggle name="hasVariants" label="Comes in different sizes, colors or styles" />
            {hasVariants && <Variants form={form} tracked={tracked} onPick={pick} />}
          </Section>
        </div>
        <div className="min-w-0">
          <Toggle name="active" label="On sale" />
          <Form.Item name={['metadata', 'price']} label={hasVariants ? 'Price for new variants' : 'Price'} dependencies={['hasVariants']} rules={hasVariants ? [] : [isPrice]}><Money /></Form.Item>
          <Form.Item name={['metadata', 'compareAtPrice']} label="Price before the sale" extra="Fill this in to show the old price crossed out."><Money /></Form.Item>
          <Form.Item name={['metadata', 'costPerItem']} label="What it costs you" extra={price > 0 && cost > 0 ? `You make $${(price - cost).toFixed(2)} on each one, before fees.` : 'Not shown in your shop.'}><Money /></Form.Item>
          <Section title="Where it shows">
            <Form.Item name={['metadata', 'category']} label="Category" normalize={(value) => value || ''} getValueProps={(value) => ({ value: value || undefined })}>
              <Select allowClear placeholder="None" options={choices(namesOf([...namesOf(siteInfo?.categories), 'Addon']))} />
            </Form.Item>
            <Form.Item name={['metadata', 'collections']} label="Collections"><Select mode="multiple" allowClear placeholder="None" options={choices(namesOf(siteInfo?.collections))} /></Form.Item>
            <Form.Item name={['metadata', 'tags']} label="Tags"><Select mode="tags" open={false} suffixIcon={null} tokenSeparators={[',']} placeholder="summer, limited" /></Form.Item>
          </Section>
          <Section title="Stock and delivery">
            <Toggle name="trackQuantity" label="Count stock" />
            {tracked && !hasVariants && <Form.Item name="quantity" label="How many are left"><InputNumber min={0} precision={0} className="w-full!" /></Form.Item>}
            <Toggle name="requiresShipping" label="Needs delivering" />
            {ships && <Form.Item name="weight" label="Weight"><InputNumber min={0} suffix="g" className="w-full!" /></Form.Item>}
            <Form.Item name="sku" label="SKU"><Input /></Form.Item>
            <Form.Item name="barcode" label="Barcode"><Input /></Form.Item>
          </Section>
        </div>
      </Form>
      <MediaLibrary visible={Boolean(picked)} onClose={() => setPicked(null)} onSelect={({ url }) => picked(url)} type="images" title="Choose a picture" />
    </Modal>
  );
}
