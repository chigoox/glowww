'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Form, Input } from 'antd';
import { sendResetLink } from '@/lib/auth';
import { whatWentWrong } from '@/lib/signInWords';
import AuthScreen from '../_parts/AuthScreen';

export default function ResetPassword() {
  const [sentTo, setSentTo] = useState(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState(null);

  const send = async ({ email }) => {
    setSending(true);
    setProblem(null);
    try {
      await sendResetLink(email.trim());
      setSentTo(email.trim());
    } catch (error) {
      console.error(error);
      setProblem(whatWentWrong(error));
    } finally {
      setSending(false);
    }
  };

  const footer = <Link href="/Login" className="font-medium text-link">Back to sign in</Link>;
  if (sentTo) {
    return (
      <AuthScreen title="Check your email" footer={footer}>
        <p role="status" className="m-0 text-ink-soft">
          If <strong className="font-medium break-words text-ink">{sentTo}</strong> has an account, a link to choose a new password is on its way. It can take a few minutes, and sometimes lands in spam.
        </p>
        <Button size="large" className="h-11!" onClick={() => setSentTo(null)}>Use a different email</Button>
      </AuthScreen>
    );
  }
  return (
    <AuthScreen title="Reset your password" intro="We’ll email you a link to choose a new one." problem={problem} footer={footer}>
      <Form layout="vertical" size="large" requiredMark={false} onFinish={send}>
        <Form.Item label="Email" name="email" validateTrigger="onBlur" rules={[{ required: true, message: 'Enter your email' }, { type: 'email', transform: (email) => email?.trim(), message: 'Check the email address. Something in it isn’t right.' }]}>
          <Input type="email" autoComplete="email" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block className="h-11!" loading={sending}>Email me a link</Button>
      </Form>
    </AuthScreen>
  );
}
