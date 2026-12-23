'use client';
import { useState } from 'react';
import { Button, Drawer, Form, Input, Progress, Tabs, message } from 'antd';
import { updateProfile } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { changeUsername, sendResetLink, updateUserData } from '@/lib/auth';
import useIsMobile from '../Hooks/useIsMobile';

function Profile({ user, userData, onClose }) {
  const [saving, setSaving] = useState(false);
  const [changed, setChanged] = useState(false);
  const before = {
    fullName: userData?.fullName || user.fullName || user.displayName || '',
    username: (userData?.username || user.username || '').toLowerCase(),
    email: user.email,
    phone: userData?.phone || ''
  };

  const save = async ({ fullName, username, phone }) => {
    setSaving(true);
    try {
      if (username !== before.username) await changeUsername(username);
      if (!await updateUserData(user.uid, { fullName, phone: phone || '' })) throw new Error('Your changes could not be saved. Try again.');
      await updateProfile(auth.currentUser, { displayName: fullName });
      message.success('Changes saved');
      onClose();
    } catch (error) {
      console.error(error);
      message.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Form layout="vertical" initialValues={before} onValuesChange={() => setChanged(true)} onFinish={save}>
      <Form.Item label="Name" name="fullName" extra="You or your business. Shown on templates you share." rules={[{ required: true, whitespace: true, message: 'Enter your name' }]}>
        <Input autoComplete="name" />
      </Form.Item>
      <Form.Item
        label="Username"
        name="username"
        extra="This is part of every site's address, so links you have shared stop working if you change it."
        rules={[
          { required: true, message: 'Enter a username' },
          { pattern: /^[a-z0-9_-]+$/, message: 'Use lowercase letters, numbers, hyphens and underscores' }
        ]}
      >
        <Input autoComplete="username" />
      </Form.Item>
      <Form.Item label="Email" name="email"><Input disabled /></Form.Item>
      <Form.Item label="Phone" name="phone"><Input type="tel" autoComplete="tel" /></Form.Item>
      <Button type="primary" htmlType="submit" loading={saving} disabled={!changed}>Save changes</Button>
    </Form>
  );
}

function Password({ email }) {
  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    try {
      await sendResetLink(email);
      message.success('Reset link sent. Check your email.');
    } catch (error) {
      console.error(error);
      message.error('The email could not be sent. Try again in a minute.');
    } finally {
      setSending(false);
    }
  };
  return (
    <>
      <p className="mt-0 text-ink-soft">We'll email a link to {email} where you can set a new password.</p>
      <Button loading={sending} onClick={send}>Email me a reset link</Button>
    </>
  );
}

function Plan({ plan, siteCount, onChangePlan }) {
  const limited = plan.maxSites !== -1;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="m-0 text-xl font-semibold text-ink">{plan.name}</p>
        <p className="m-0 text-ink-soft">{limited ? `${siteCount} of ${plan.maxSites} sites used` : `${siteCount} sites, no limit`}</p>
        {limited && <Progress status="normal" percent={Math.min(100, Math.round((siteCount / plan.maxSites) * 100))} showInfo={false} aria-label="Sites used" />}
      </div>
      {plan.id !== 'admin' && <Button type="primary" className="self-start" onClick={onChangePlan}>{plan.id === 'free' ? 'See plans' : 'Change plan'}</Button>}
    </div>
  );
}

export default function AccountPanel({ open, onClose, user, userData, plan, siteCount, onChangePlan }) {
  const isMobile = useIsMobile();
  return (
    <Drawer title="Your account" open={open} onClose={onClose} destroyOnHidden width={isMobile ? '100%' : 480}>
      <Tabs items={[
        { key: 'profile', label: 'Profile', children: <Profile user={user} userData={userData} onClose={onClose} /> },
        { key: 'password', label: 'Password', children: <Password email={user.email} /> },
        { key: 'plan', label: 'Plan', children: <Plan plan={plan} siteCount={siteCount} onChangePlan={onChangePlan} /> }
      ]} />
    </Drawer>
  );
}
