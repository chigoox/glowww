'use client';
import { useState } from 'react';
import { Button, Drawer, Form, Input, InputNumber, Segmented, Skeleton, message } from 'antd';
import LoadError from '@/app/Components/ui/LoadError';
import useAnswer from '@/app/Hooks/useAnswer';
import { askServer } from '@/lib/authFetch';
import { money, shortDate } from '@/lib/format';
import { ORDER_STATES, buyerOf, deliveryLines, lineName, orderNumber } from '@/lib/orderWords';

const LISTS = {
  'To do': { states: 'paid', none: "Nothing to do. New orders land here as soon as they're paid." },
  Done: { states: 'fulfilled', none: 'Orders you mark as sent or done are kept here.' },
  Refunded: { states: 'refunded', none: 'No order has been refunded in full.' },
  'Not paid': { states: 'pending,processing,expired,canceled', none: 'No unpaid orders.' },
  All: { states: '', none: "No orders yet. They land here as soon as they're paid." }
};

const leftToRefund = (order) => order.total - (order.refundedAmount || 0);

const copy = (text) => navigator.clipboard.writeText(text)
  .then(() => message.success('Address copied'), () => message.error('Your browser would not copy that. Select the address instead.'));

function Row({ order, onOpen }) {
  const names = (order.items || []).map((line) => (line.qty > 1 ? `${lineName(line)} × ${line.qty}` : lineName(line)));
  return (
    <button type="button" onClick={onOpen} className="flex w-full cursor-pointer items-start gap-4 border-0 bg-transparent px-5 py-4 text-left text-ink hover:bg-sunken">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{buyerOf(order)}</span>
        <span className="block truncate text-sm text-ink-soft">{names.join(', ')}</span>
        {order.note && <span className="block truncate text-sm text-ink-soft">“{order.note}”</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-medium tabular-nums">{money(order.total, order.currency)}</span>
        <span className="block text-sm text-ink-soft">{ORDER_STATES[order.status]}</span>
        <span className="block text-sm text-ink-faint">{shortDate(order.createdAt)}</span>
      </span>
    </button>
  );
}

function Part({ title, children }) {
  return (
    <section className="border-0 border-t border-solid border-line py-4 first:border-t-0 first:pt-0">
      <h3 className="m-0 mb-2 text-base font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function Totals({ order }) {
  const goods = order.subtotal - (order.discountAmount || 0);
  const rows = [
    order.discountAmount > 0 && ['Discount', -order.discountAmount],
    order.needsDelivery && ['Delivery', order.delivery ?? order.total - goods],
    ['Total', order.total],
    order.refundedAmount > 0 && ['Refunded', -order.refundedAmount]
  ].filter(Boolean);
  return (
    <dl className="m-0 mt-3 flex flex-col gap-1">
      {rows.map(([label, amount]) => (
        <div key={label} className="flex justify-between">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="m-0 font-medium tabular-nums">{money(amount, order.currency)}</dd>
        </div>
      ))}
    </dl>
  );
}

// Everything the seller needs to send one order, or to give its money back.
// `onChanged` is told what happened, in words to show the seller.
function Order({ order, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [refunding, setRefunding] = useState(false);
  const { customer, needsDelivery } = order;
  const left = leftToRefund(order);
  const address = deliveryLines(order.shipping);

  const ask = async (path, body, done) => {
    setBusy(path);
    try {
      await askServer('POST', path, { userId: order.userId, orderId: order.id, ...body });
      onChanged(done);
    } catch (error) {
      message.error(error.message);
      setBusy(null);
    }
  };
  const finish = ({ trackingUrl }) => ask('/api/cart/fulfill-order', trackingUrl ? { trackingUrl } : {}, needsDelivery ? 'Marked as sent' : 'Marked as done');
  const refund = ({ amount }) => ask('/api/cart/refund', { amount: Math.round(amount * 100) }, `Refunded ${money(Math.round(amount * 100), order.currency)}`);

  return (
    <div className="text-ink">
      {order.status === 'paid' && (
        <Part title={needsDelivery ? 'Send this order' : 'Finish this order'}>
          <Form layout="vertical" onFinish={finish} requiredMark={false}>
            {needsDelivery && (
              <Form.Item name="trackingUrl" label="Tracking link (optional)" extra="We email it to your customer." rules={[{ type: 'url', message: 'Paste the whole link, starting with https://' }]}>
                <Input inputMode="url" placeholder="https://" />
              </Form.Item>
            )}
            <Button type="primary" htmlType="submit" loading={busy === '/api/cart/fulfill-order'}>{needsDelivery ? 'Mark as sent' : 'Mark as done'}</Button>
          </Form>
        </Part>
      )}
      {address.length > 0 && (
        <Part title="Deliver to">
          <address className="not-italic">{address.map((line) => <span key={line} className="block">{line}</span>)}</address>
          <Button size="small" className="mt-3" onClick={() => copy(address.join('\n'))}>Copy address</Button>
        </Part>
      )}
      {customer && (
        <Part title="Customer">
          <p className="m-0">{customer.name}</p>
          {customer.email && <p className="m-0"><a href={`mailto:${customer.email}`}>{customer.email}</a></p>}
          {customer.phone && <p className="m-0"><a href={`tel:${customer.phone}`}>{customer.phone}</a></p>}
        </Part>
      )}
      {order.note && <Part title="Their note"><p className="m-0 whitespace-pre-wrap break-words">{order.note}</p></Part>}
      <Part title="Items">
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {(order.items || []).map((line, index) => (
            <li key={index} className="flex items-center gap-3">
              {line.image && <img src={line.image} alt="" className="h-12 w-12 rounded-lg object-cover" />}
              <span className="min-w-0 flex-1">{lineName(line)}{line.qty > 1 && <span className="text-ink-soft"> × {line.qty}</span>}</span>
              <span className="tabular-nums">{money(line.price * line.qty, order.currency)}</span>
            </li>
          ))}
        </ul>
        <Totals order={order} />
      </Part>
      {order.trackingUrl && <Part title="Tracking"><a href={order.trackingUrl} target="_blank" rel="noreferrer" className="break-all">{order.trackingUrl}</a></Part>}
      {['paid', 'fulfilled'].includes(order.status) && left > 0 && (
        <Part title="Refund">
          {!refunding ? <Button onClick={() => setRefunding(true)}>Refund this order</Button> : (
            <Form layout="vertical" onFinish={refund} requiredMark={false} initialValues={{ amount: left / 100 }}>
              <Form.Item name="amount" label="Amount" extra="Goes back to the card or bank they paid with. This can't be undone." rules={[{ required: true, type: 'number', min: 0.01, max: left / 100, message: `Enter an amount up to ${money(left, order.currency)}` }]}>
                <InputNumber precision={2} prefix="$" inputMode="decimal" className="w-full!" />
              </Form.Item>
              <div className="flex gap-2">
                <Button danger htmlType="submit" loading={busy === '/api/cart/refund'}>Refund</Button>
                <Button onClick={() => setRefunding(false)}>Keep the payment</Button>
              </div>
            </Form>
          )}
        </Part>
      )}
    </div>
  );
}

// The signed-in seller's orders, newest first.
export default function Orders({ owner }) {
  const [list, setList] = useState('To do');
  const [open, setOpen] = useState(null);
  const [older, setOlder] = useState({}); // { url, orders, nextCursor }: what "Show older orders" added
  const [fetching, setFetching] = useState(false);
  const url = `/api/seller/orders?limit=25&sellerUserId=${encodeURIComponent(owner.uid)}&status=${LISTS[list].states}`;
  const { answer, error, loading, reload } = useAnswer(url);

  const added = older.url === url ? older : { orders: [], nextCursor: answer?.nextCursor };
  const orders = [...(answer?.orders || []), ...added.orders];

  const showOlder = async () => {
    setFetching(true);
    try {
      const next = await askServer('GET', `${url}&cursor=${added.nextCursor}`);
      setOlder({ url, orders: [...added.orders, ...next.orders], nextCursor: next.nextCursor });
    } catch (problem) {
      message.error(problem.message);
    }
    setFetching(false);
  };
  const changed = (what) => {
    message.success(what);
    setOpen(null);
    setOlder({});
    reload();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-1 overflow-x-auto px-1"><Segmented options={Object.keys(LISTS)} value={list} onChange={setList} aria-label="Which orders to show" /></div>
      {error && <LoadError onRetry={reload}>Your orders could not be loaded.</LoadError>}
      {loading && !answer && <Skeleton active paragraph={{ rows: 6 }} />}
      {answer && !orders.length && <p className="m-0 text-ink-soft">{LISTS[list].none}</p>}
      {orders.length > 0 && (
        <ul className="m-0 list-none divide-x-0 divide-y divide-solid divide-line overflow-hidden rounded-xl border border-solid border-line bg-panel p-0" aria-busy={loading}>
          {orders.map((order) => <li key={order.id}><Row order={order} onOpen={() => setOpen(order)} /></li>)}
        </ul>
      )}
      {added.nextCursor && <Button className="self-start" loading={fetching} onClick={showOlder}>Show older orders</Button>}
      <Drawer open={Boolean(open)} onClose={() => setOpen(null)} width={460} destroyOnHidden title={open && `Order ${orderNumber(open.id)}`} extra={open && <span className="text-ink-soft">{ORDER_STATES[open.status]}, {shortDate(open.createdAt)}</span>}>
        {open && <Order key={open.id} order={open} onChanged={changed} />}
      </Drawer>
    </div>
  );
}
