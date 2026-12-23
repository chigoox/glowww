'use client';
import { useState } from 'react';
import { Button, Dropdown, Form, Input, Modal, Popover, Select, message } from 'antd';
import { DownOutlined, MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { pageKey, pagesInOrder, pageToAdd } from '@/lib/pageList';
import { followName } from '@/lib/siteAddress';

const addressOf = (page) => (pageKey(page) === 'home' ? '/' : page.path || `/${pageKey(page)}`);

// Adds a page, or gives one another name.
function PageForm({ pages, page, under, onDone, onSave }) {
  const [form, setForm] = useState({ name: page?.name || '', address: '', under });
  const [problem, setProblem] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (changes) => { setForm({ ...form, ...changes }); setProblem(null); };

  const save = async () => {
    let wanted;
    try {
      wanted = page ? form.name.trim() || page.name : pageToAdd(form, pages);
    } catch (error) {
      setProblem(error.message);
      return;
    }
    setSaving(true);
    try {
      await onSave(wanted);
      onDone();
    } catch (error) {
      console.error(error);
      setProblem('That didn’t save. Check your connection and try again.');
      setSaving(false);
    }
  };

  const action = page ? 'Rename page' : 'Add page';
  return (
    <Modal open title={action} okText={action} confirmLoading={saving} onOk={save} onCancel={onDone}>
      <Form layout="vertical" component="div" className="pt-2">
        <Form.Item label="Name" htmlFor="page-name">
          <Input
            id="page-name" autoFocus maxLength={60} value={form.name} onPressEnter={save}
            onChange={({ target }) => set({ name: target.value, ...(!page && { address: followName(form.address, form.name, target.value) }) })}
          />
        </Form.Item>
        {!page && (
          <>
            <Form.Item label="Address" htmlFor="page-address" extra="What comes after your site’s own address.">
              <Input id="page-address" addonBefore="/" maxLength={63} value={form.address} onPressEnter={save} onChange={({ target }) => set({ address: target.value })} />
            </Form.Item>
            {pages.length > 1 && (
              <Form.Item label="Goes under" htmlFor="page-under">
                <Select
                  id="page-under" value={form.under} onChange={(value) => set({ under: value })}
                  options={[{ value: 'home', label: 'Nothing, it’s a main page' }, ...pages.filter((one) => pageKey(one) !== 'home').map((one) => ({ value: pageKey(one), label: one.name }))]}
                />
              </Form.Item>
            )}
          </>
        )}
        {problem && <p role="alert" className="m-0 text-bad">{problem}</p>}
      </Form>
    </Modal>
  );
}

// The button that names the page being edited, and opens the list of all of them.
export default function PageMenu({ pages, page, disabled, onOpen, onAdd, onRename, onRemove }) {
  const [listed, setListed] = useState(false);
  const [asked, setAsked] = useState(null); // { to: 'add' | 'rename' | 'delete', page, under }
  const [removing, setRemoving] = useState(false);
  const ask = (what) => { setListed(false); setAsked(what); };

  const remove = async () => {
    setRemoving(true);
    try {
      await onRemove(asked.page.id);
      message.success(`“${asked.page.name}” deleted`);
      setAsked(null);
    } catch (error) {
      console.error(error);
      message.error('That page couldn’t be deleted. Check your connection and try again.');
    } finally {
      setRemoving(false);
    }
  };

  const list = (
    <div className="w-72 max-w-[80vw]">
      <ul className="m-0 max-h-80 list-none overflow-y-auto p-0">
        {pagesInOrder(pages).map(({ page: one, depth }) => {
          const isOpen = one.id === page?.id;
          return (
            <li key={one.id} className="flex items-center gap-1" style={{ paddingLeft: depth * 16 }}>
              <button
                type="button" aria-current={isOpen ? 'page' : undefined}
                className={`min-h-11 min-w-0 flex-1 cursor-pointer rounded-lg border-0 px-3 py-1.5 text-left ${isOpen ? 'bg-accent-soft font-semibold text-ink' : 'bg-transparent text-ink hover:bg-sunken'}`}
                onClick={() => { setListed(false); if (!isOpen) onOpen(one.id); }}
              >
                <span className="block truncate">{one.name}</span>
                <span className="block truncate text-xs font-normal text-ink-soft">{addressOf(one)}</span>
              </button>
              <Dropdown
                trigger={['click']} placement="bottomRight"
                menu={{
                  items: [
                    { key: 'rename', label: 'Rename', onClick: () => ask({ to: 'rename', page: one }) },
                    ...(pageKey(one) === 'home' ? [] : [
                      { key: 'under', label: 'Add a page under it', onClick: () => ask({ to: 'add', under: pageKey(one) }) },
                      { key: 'delete', label: 'Delete', danger: true, onClick: () => ask({ to: 'delete', page: one }) }
                    ])
                  ]
                }}
              >
                <Button type="text" className="h-11! w-9!" icon={<MoreOutlined />} aria-label={`More for ${one.name}`} />
              </Dropdown>
            </li>
          );
        })}
      </ul>
      <Button type="text" block className="mt-1 h-11! justify-start!" icon={<PlusOutlined />} onClick={() => ask({ to: 'add', under: 'home' })}>Add page</Button>
    </div>
  );

  return (
    <>
      <Popover trigger="click" placement="bottomLeft" arrow={false} open={listed} onOpenChange={setListed} content={list}>
        <Button size="large" className="max-w-52" disabled={disabled} aria-label={`Pages. ${page ? `Editing ${page.name}` : ''}`}>
          <span className="truncate">{page?.name || 'Pages'}</span>
          <DownOutlined aria-hidden="true" className="text-xs" />
        </Button>
      </Popover>
      {asked?.to === 'add' && <PageForm pages={pages} under={asked.under} onDone={() => setAsked(null)} onSave={onAdd} />}
      {asked?.to === 'rename' && <PageForm pages={pages} page={asked.page} onDone={() => setAsked(null)} onSave={(name) => onRename(asked.page.id, name)} />}
      {asked?.to === 'delete' && (
        <Modal
          open title={`Delete “${asked.page.name}”?`} okText="Delete page" okButtonProps={{ danger: true }}
          confirmLoading={removing} onOk={remove} onCancel={() => setAsked(null)}
        >
          The page and everything on it goes for good. Links to it will stop working.
        </Modal>
      )}
    </>
  );
}
