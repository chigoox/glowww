'use client';
import dynamic from 'next/dynamic';
import { Skeleton, Tabs } from 'antd';

const later = (load) => dynamic(load, { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 6 }} /> });
const Recommendations = later(() => import('../../Components/SmartTemplateRecommendations'));
const Collections = later(() => import('../../Components/TemplateCollections'));
const Review = later(() => import('../../Components/admin/TemplateReview'));

export default function Templates({ isAdmin }) {
  const items = [
    { key: 'browse', label: 'Browse', children: <Recommendations embedded={false} showSearch showFilters maxRecommendations={24} /> },
    { key: 'collections', label: 'Collections', children: <Collections embedded={false} showFilters showSearch /> },
    ...(isAdmin ? [{ key: 'review', label: 'Review', children: <Review /> }] : [])
  ];
  return <div className="mx-auto max-w-6xl"><Tabs items={items} /></div>;
}
