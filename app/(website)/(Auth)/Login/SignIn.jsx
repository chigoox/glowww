'use client';

import Link from 'next/link';
import { Button, Form, Input } from 'antd';
import { signInWithEmail, signInWithUsername } from '@/lib/auth';
import AuthScreen from '../_parts/AuthScreen';
import WithGoogle from '../_parts/WithGoogle';
import useEntering from '../_parts/useEntering';
import useKept from '../_parts/useKept';

export default function SignIn() {
  const { enter, way, problem } = useEntering();
  const signUp = useKept('/Signup');

  const submit = ({ who, password }) => enter('form', async () => {
    await (who.includes('@') ? signInWithEmail(who.trim(), password) : signInWithUsername(who.trim(), password));
  });

  return (
    <AuthScreen title="Sign in" problem={problem} footer={<>New here? <Link href={signUp} className="font-medium text-link">Create an account</Link></>}>
      <WithGoogle enter={enter} way={way} />
      <Form layout="vertical" size="large" requiredMark={false} scrollToFirstError={{ focus: true }} onFinish={submit}>
        <Form.Item label="Email or username" name="who" rules={[{ required: true, whitespace: true, message: 'Enter your email or username' }]}>
          <Input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Form.Item>
        <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Enter your password' }]} className="mb-2!">
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Link href="/ForgotPassword" className="mb-4 inline-flex min-h-11 items-center text-link">Forgot your password?</Link>
        <Button type="primary" htmlType="submit" block className="h-11!" loading={way === 'form'} disabled={way === 'google'}>Sign in</Button>
      </Form>
    </AuthScreen>
  );
}
