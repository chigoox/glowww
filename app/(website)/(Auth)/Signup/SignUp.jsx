'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, Form, Input } from 'antd';
import { createUser } from '@/lib/auth';
import { firstPage } from '@/lib/pageDetails';
import { createSite } from '@/lib/siteRequests';
import AuthScreen from '../_parts/AuthScreen';
import WithGoogle from '../_parts/WithGoogle';
import useEntering from '../_parts/useEntering';
import useKept from '../_parts/useKept';

// Somebody new goes straight to building a page with their name already on it,
// unless they were on their way somewhere, like a template they picked.
async function signUp({ name, email, password }) {
  await createUser({ name: name.trim(), email: email.trim(), password });
  if (new URLSearchParams(window.location.search).has('redirect')) return undefined;
  try {
    const { id } = await createSite({ name: name.trim() });
    return `/Editor/site?site=${id}&start=1`;
  } catch (error) {
    // The account is fine. The dashboard has a button for making a site.
    console.error(error);
    return '/dashboard';
  }
}

export default function SignUp() {
  const { enter, way, problem } = useEntering();
  const signIn = useKept('/Login');
  const [form] = Form.useForm();
  const name = Form.useWatch('name', form) || '';
  const [started, setStarted] = useState(null);

  useEffect(() => {
    const page = firstPage(window.localStorage);
    if (!page) return;
    setStarted(page);
    form.setFieldsValue({ name: page.name });
  }, [form]);

  return (
    <AuthScreen
      title="Create your account"
      intro={started ? 'The page you started is waiting. You add your prices and photos next.' : 'Your name goes up in five looks as you type. Pick one next.'}
      problem={problem}
      shopName={name}
      started={started}
      footer={<>Already have an account? <Link href={signIn} className="font-medium text-link">Sign in</Link></>}
    >
      <WithGoogle enter={enter} way={way} />
      <Form form={form} layout="vertical" size="large" requiredMark={false} scrollToFirstError={{ focus: true }} onFinish={(details) => enter('form', () => signUp(details))}>
        <Form.Item label="Business name" name="name" rules={[{ required: true, whitespace: true, message: 'Enter the name customers know you by' }]}>
          <Input autoComplete="organization" maxLength={50} />
        </Form.Item>
        <Form.Item label="Email" name="email" validateTrigger="onBlur" rules={[{ required: true, message: 'Enter your email' }, { type: 'email', transform: (email) => email?.trim(), message: 'Check the email address. Something in it isn’t right.' }]}>
          <Input type="email" autoComplete="email" />
        </Form.Item>
        <Form.Item label="Password" name="password" validateTrigger="onBlur" extra="At least 8 characters." rules={[{ required: true, message: 'Choose a password' }, { min: 8, message: 'Use at least 8 characters' }]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block className="h-11!" loading={way === 'form'} disabled={way === 'google'}>Create account</Button>
      </Form>
    </AuthScreen>
  );
}
