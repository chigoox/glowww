'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert, Skeleton, Switch, message } from 'antd';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { askServer } from '@/lib/authFetch';
import { db } from '@/lib/firebase';

// Whether one site's shop takes cards. PayPal joins when its checkout is built.
export default function PaymentProvidersSettings({ userId, siteId, className = '', style }) {
  const [state, setState] = useState(null); // { connected, on }
  const [saving, setSaving] = useState(false);
  const [messageApi, holder] = message.useMessage();

  useEffect(() => {
    if (!userId || !siteId) return;
    let left = false;
    Promise.all([
      getDoc(doc(db, 'users', userId, 'sites', siteId)),
      askServer('GET', `/api/connect/stripe/account?userId=${encodeURIComponent(userId)}`)
    ])
      .then(([site, account]) => ({ connected: account.connected, on: site.data()?.paymentProviders?.stripe !== false }))
      .catch(() => ({ failed: true }))
      .then((next) => { if (!left) setState(next); });
    return () => { left = true; };
  }, [userId, siteId]);

  const save = async (on) => {
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', userId, 'sites', siteId), { 'paymentProviders.stripe': on, updatedAt: serverTimestamp() });
      setState((before) => ({ ...before, on }));
      messageApi.success(on ? 'This site takes card payments' : 'Card payments are off for this site');
    } catch {
      messageApi.error('That was not saved. Try again.');
    }
    setSaving(false);
  };

  return (
    <div className={className} style={style}>
      {holder}
      {!state && <Skeleton active title={false} paragraph={{ rows: 2 }} />}
      {state?.failed && <Alert type="error" showIcon message="We could not check your payment settings. Close this window and open it again." />}
      {state?.connected === false && (
        <Alert type="info" showIcon message="Connect Stripe to take card payments" description={<Link href="/dashboard?tab=payments" className="link">Open Payments</Link>} />
      )}
      {state?.connected && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block text-ink">Take card payments</span>
            <span className="block text-sm text-ink-soft">Shoppers pay by card through your Stripe account.</span>
          </span>
          <Switch checked={state.on} loading={saving} onChange={save} aria-label="Take card payments" />
        </label>
      )}
    </div>
  );
}
