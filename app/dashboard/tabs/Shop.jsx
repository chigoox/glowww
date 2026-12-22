'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button, Skeleton, Tabs } from 'antd';
import LoadError from '../../Components/ui/LoadError';
import StatStrip from '../../Components/ui/StatStrip';
import useAnswer from '../../Hooks/useAnswer';
import { count, moneyList } from '@/lib/format';

const later = (load) => dynamic(load, { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 6 }} /> });
const Orders = later(() => import('../Admin/Componets/Pages/AdminOrders').then(({ AdminOrders }) => AdminOrders));
const Products = later(() => import('../Admin/Componets/Pages/AdminProduct').then(({ AdminProduct }) => AdminProduct));
const Customers = later(() => import('../Admin/Componets/Pages/AdminCustomers'));
const Categories = later(() => import('../Admin/Componets/Pages/AdminCatCol'));
const Discounts = later(() => import('../Admin/Componets/Pages/AdminDiscount'));
const Shipping = later(() => import('../Admin/Componets/Pages/AdminShipping'));

function Home({ owner, onOpen, onAddProduct }) {
  const { answer, error, loading, reload } = useAnswer(`/api/seller/summary?sellerUserId=${encodeURIComponent(owner.uid)}`);
  const empty = answer && !answer.products;
  return (
    <div className="flex flex-col gap-6">
      {error ? <LoadError onRetry={reload}>Your shop's numbers could not be loaded.</LoadError> : (
        <StatStrip loading={loading} stats={[
          { label: 'Sales, last 30 days', value: answer && moneyList(answer.revenue), note: 'After refunds' },
          { label: 'Orders, last 30 days', value: count(answer?.orders) },
          { label: 'Customers, last 30 days', value: count(answer?.customers) },
          { label: 'Products', value: count(answer?.products) }
        ]} />
      )}
      {empty && (
        <p className="m-0 max-w-2xl text-ink-soft">Add something to sell, connect Stripe so you can be paid, then drop a shop block onto your site in the editor.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="primary" onClick={onAddProduct}>Add product</Button>
        <Button onClick={() => onOpen('Orders')}>See orders</Button>
      </div>
    </div>
  );
}

// `owner` is the signed-in person's own record, with their uid.
export default function Shop({ owner }) {
  // An order links to its product with ?adminMenu=Products&productId=…
  const [asked] = useState(() => new URLSearchParams(window.location.search));
  const [page, setPage] = useState(asked.get('adminMenu') || 'Home');
  const [adding, setAdding] = useState(false);
  const open = (next, add = false) => { setAdding(add); setPage(next); };

  const items = [
    { key: 'Home', label: 'Home', children: <Home owner={owner} onOpen={open} onAddProduct={() => open('Products', true)} /> },
    { key: 'Orders', label: 'Orders', children: <Orders OWNER={owner} /> },
    { key: 'Products', label: 'Products', children: <Products SITEINFO={owner.siteInfo} productId={asked.get('productId')} adding={adding} /> },
    { key: 'Customers', label: 'Customers', children: <Customers /> },
    { key: 'Categories', label: 'Categories', children: <Categories SITEINFO={owner.siteInfo} /> },
    { key: 'Discounts', label: 'Discounts', children: <Discounts SITEINFO={owner.siteInfo} OWNER={owner} /> },
    { key: 'Shipping', label: 'Shipping', children: <Shipping ownerData={owner} /> }
  ];
  return (
    <div className="mx-auto max-w-6xl">
      <Tabs items={items} activeKey={items.some(({ key }) => key === page) ? page : 'Home'} onChange={(next) => open(next)} destroyOnHidden />
    </div>
  );
}
