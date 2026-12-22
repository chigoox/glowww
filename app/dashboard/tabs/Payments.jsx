'use client';
import { useState } from 'react';
import { Button, Popconfirm, Segmented, Skeleton, message } from 'antd';
import StatStrip from '../../Components/ui/StatStrip';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { moneyList } from '@/lib/format';

const BACK_HERE = '/dashboard?tab=payments';

function Connect({ name, url, user }) {
  const [going, setGoing] = useState(false);
  const connect = async () => {
    setGoing(true);
    try {
      const answer = await askServer('POST', url, { userId: user.uid, email: user.email, returnUrl: BACK_HERE });
      window.location.assign(answer.url);
    } catch (error) {
      console.error(error);
      message.error(error.message);
      setGoing(false);
    }
  };
  return <Button type="primary" loading={going} onClick={connect}>Connect {name}</Button>;
}

function Service({ name, about, state, connected, children }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5">
      <div>
        <h3 className="m-0 text-lg font-semibold text-ink">{name}</h3>
        <p className="m-0 mt-1 text-ink-soft">{about}</p>
      </div>
      {state.loading ? <Skeleton active title={false} paragraph={{ rows: 2 }} />
        : state.error ? <LoadError onRetry={state.reload}>We couldn't check your {name} account.</LoadError>
          : (
            <>
              <p className="m-0 flex items-center gap-2 text-ink">
                <span className={`size-2 rounded-full ${connected ? 'bg-good' : 'border border-ink-faint'}`} aria-hidden="true" />
                {connected ? 'Connected' : 'Not connected'}
              </p>
              {children}
            </>
          )}
    </section>
  );
}

function StripeAccount({ account, user, onChanged }) {
  const [leaving, setLeaving] = useState(false);
  const disconnect = async () => {
    setLeaving(true);
    try {
      await askServer('POST', '/api/connect/stripe/disconnect', { userId: user.uid });
      message.success('Stripe is disconnected');
      onChanged();
    } catch (error) {
      console.error(error);
      message.error(error.message);
    } finally {
      setLeaving(false);
    }
  };
  const trouble = !account.charges_enabled ? "Stripe needs a few more details before you can take payments."
    : !account.payouts_enabled ? "You can take payments, but Stripe needs more details before it pays you out." : null;
  return (
    <>
      <p className="m-0 text-ink-soft">{account.business_profile?.name || account.email || account.accountId}</p>
      {trouble && <p className="m-0 text-warn">{trouble}</p>}
      <div className="flex flex-wrap gap-2">
        <Button href="https://dashboard.stripe.com/" target="_blank" rel="noopener" type={trouble ? 'primary' : 'default'}>Open Stripe</Button>
        <Popconfirm title="Disconnect Stripe?" description="Your shop can't take card payments until you connect again." okText="Disconnect" okButtonProps={{ danger: true }} onConfirm={disconnect}>
          <Button danger loading={leaving}>Disconnect</Button>
        </Popconfirm>
      </div>
    </>
  );
}

function Earnings({ user }) {
  const [days, setDays] = useState(30);
  const { answer, error, loading, reload } = useAnswer(`/api/connect/stripe/metrics?userId=${encodeURIComponent(user.uid)}&days=${days}`);
  const sums = answer?.connected ? answer : null;
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="m-0 text-lg font-semibold text-ink">Money in your Stripe account</h3>
        <Segmented value={days} onChange={setDays} options={[7, 30, 90].map((value) => ({ value, label: `${value} days` }))} aria-label="Days to show" />
      </div>
      {error ? <LoadError onRetry={reload}>{error.message}</LoadError> : (
        <StatStrip loading={loading || !sums} stats={[
          { label: 'Sales', value: sums && moneyList(sums.sales) },
          { label: 'Refunds', value: sums && moneyList(sums.refunds) },
          { label: 'You keep', value: sums && moneyList(sums.earned), note: 'After refunds and fees' },
          { label: 'Paid to your bank', value: sums && moneyList(sums.payouts) }
        ]} />
      )}
      {sums?.partial && <p className="mb-0 mt-3 text-sm text-ink-soft">There were too many payments to add up here, so these totals cover only the latest ones. Stripe has the full figures.</p>}
    </section>
  );
}

export default function Payments({ user }) {
  const who = encodeURIComponent(user.uid);
  const stripe = useAnswer(`/api/connect/stripe/account?userId=${who}`);
  const paypal = useAnswer(`/api/connect/paypal/status?userId=${who}`);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <p className="m-0 max-w-2xl text-ink-soft">Customers pay you directly. Connect an account and the money from your shop goes straight to it.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Service name="Stripe" about="Take card payments." state={stripe} connected={stripe.answer?.connected}>
          {stripe.answer?.connected
            ? <StripeAccount account={stripe.answer} user={user} onChanged={stripe.reload} />
            : <div><Connect name="Stripe" url="/api/connect/stripe/oauth/start" user={user} /></div>}
        </Service>
        <Service name="PayPal" about="Your shop can't take PayPal yet. Connect now and it will be ready when it can." state={paypal} connected={paypal.answer?.connected}>
          {paypal.answer?.connected
            ? <p className="m-0 text-ink-soft">Account {paypal.answer.merchantIdInPayPal}</p>
            : <div><Connect name="PayPal" url="/api/connect/paypal/start" user={user} /></div>}
        </Service>
      </div>
      {stripe.answer?.connected && <Earnings user={user} />}
    </div>
  );
}
