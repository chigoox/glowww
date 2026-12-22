'use client';
import { useState } from 'react';
import { Button, Modal, message } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { askServer } from '@/lib/authFetch';
import { PRICING_PLANS } from '@/lib/plans';

// Choosing a plan goes to Stripe to pay. Somebody already paying lands on Stripe's
// own page for changing or cancelling, so nobody is ever sold a second plan.
export default function PlanPicker({ open, onClose, currentPlan, reason }) {
  const [going, setGoing] = useState(null);

  const goTo = async (step, url, body) => {
    setGoing(step);
    try {
      const { sessionUrl } = await askServer('POST', url, { ...body, returnUrl: '/dashboard' });
      window.location.assign(sessionUrl);
    } catch (error) {
      console.error(error);
      message.error(error.message);
      setGoing(null);
    }
  };
  const manage = () => goTo('manage', '/api/stripe/create-portal-session');

  return (
    <Modal title="Plans" open={open} onCancel={onClose} footer={null} width={880}>
      {reason && <p className="mt-0 text-ink-soft">{reason}</p>}
      <div className="grid gap-4 pt-2 md:grid-cols-3">
        {PRICING_PLANS.map((plan) => {
          const current = plan.id === currentPlan.id;
          return (
            <section key={plan.id} className={`flex flex-col rounded-xl border p-5 ${current ? 'border-accent' : 'border-line'}`}>
              <h3 className="m-0 text-lg font-semibold text-ink">{plan.name}</h3>
              <p className="mb-4 mt-1 text-ink-soft">
                <span className="text-2xl font-semibold tabular-nums text-ink">{plan.price ? `$${plan.price}` : 'Free'}</span>
                {plan.price > 0 && ' a month'}
              </p>
              <ul className="mb-5 mt-0 flex flex-1 list-none flex-col gap-2 p-0">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2 text-ink-soft"><CheckOutlined className="text-ink-faint" aria-hidden="true" />{feature}</li>
                ))}
              </ul>
              {current ? <Button disabled block>Your plan</Button>
                : plan.price > 0
                  ? <Button type="primary" block loading={going === plan.id} disabled={Boolean(going)} onClick={() => goTo(plan.id, '/api/stripe/create-checkout-session', { planId: plan.id })}>Choose {plan.name}</Button>
                  : <Button block loading={going === 'manage'} disabled={Boolean(going)} onClick={manage}>Cancel my plan</Button>}
            </section>
          );
        })}
      </div>
      {currentPlan.id !== 'free' && (
        <Button type="link" className="mt-4 px-0" disabled={Boolean(going)} onClick={manage}>Change card, see invoices or cancel</Button>
      )}
    </Modal>
  );
}
