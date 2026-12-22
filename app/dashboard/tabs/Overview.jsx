'use client';
import { Button, Skeleton } from 'antd';
import StatStrip from '../../Components/ui/StatStrip';
import LoadError from '../../Components/ui/LoadError';
import useAnswer from '../../Hooks/useAnswer';
import SiteGrid from './SiteGrid';
import { count, money, shortDate } from '@/lib/format';
import { ORDER_STATES, buyerOf } from '@/lib/orderWords';

function Orders({ answer, error, reload, onOpenShop }) {
  if (error) return <LoadError onRetry={reload}>Your orders could not be loaded.</LoadError>;
  if (!answer) return <Skeleton active title={false} paragraph={{ rows: 4 }} />;
  const { orders } = answer;
  if (!orders.length) return <p className="m-0 text-ink-soft">Orders from your shop will show up here.</p>;
  return (
    <>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {orders.map((order) => (
          <li key={order.id} className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
            <span className="min-w-0">
              <span className="block truncate text-ink">{buyerOf(order)}</span>
              <span className="block text-sm text-ink-soft">{ORDER_STATES[order.status]}, {shortDate(order.createdAt)}</span>
            </span>
            <span className="font-semibold tabular-nums text-ink">{money(order.total, order.currency)}</span>
          </li>
        ))}
      </ul>
      <Button type="link" className="mt-2 px-0!" onClick={onOpenShop}>Open your shop</Button>
    </>
  );
}

export default function Overview({ name, user, sites, planName, maxSites, onCreate, onOpen, actions }) {
  const who = encodeURIComponent(user.uid);
  const visits = useAnswer(`/api/user/analytics?userId=${who}&range=30d`);
  const orders = useAnswer(`/api/seller/orders?sellerUserId=${who}&limit=5&status=paid,fulfilled,refunded`);
  const views = visits.answer?.analytics?.success ? visits.answer.analytics.totalPageViews : null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-2xl font-semibold text-ink">{name ? `Hi, ${name}` : 'Welcome back'}</h2>
        <Button type="primary" size="large" onClick={onCreate}>Create site</Button>
      </div>

      <StatStrip stats={[
        { label: 'Sites', value: sites.length, note: maxSites === -1 ? 'No limit on your plan' : `Your plan includes ${maxSites}` },
        { label: 'Live now', value: sites.filter((site) => site.isPublished).length },
        { label: 'Page views, last 30 days', value: visits.loading ? '…' : visits.error ? 'Unavailable' : count(views) },
        { label: 'Plan', value: planName }
      ]} />

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="m-0 text-lg font-semibold text-ink">Your sites</h3>
            {sites.length > 4 && <Button type="link" className="px-0" onClick={() => onOpen('sites')}>See all {sites.length}</Button>}
          </div>
          <SiteGrid sites={sites.slice(0, 4)} user={user} onCreate={onCreate} {...actions} />
        </section>
        <section>
          <h3 className="mb-4 mt-0 text-lg font-semibold text-ink">Latest orders</h3>
          <Orders {...orders} onOpenShop={() => onOpen('ecommerce')} />
        </section>
      </div>
    </div>
  );
}
