'use client';
import dynamic from 'next/dynamic';
import { Skeleton, Tabs } from 'antd';

const later = (load) => dynamic(load, { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 6 }} /> });
const Recommendations = later(() => import('../../Components/SmartTemplateRecommendations'));
const Collections = later(() => import('../../Components/TemplateCollections'));
const Moderation = later(() => import('../../Components/admin/TemplateModeration'));
const Numbers = later(() => import('../../Components/TemplateAnalyticsDashboard'));

export default function Templates({ user, userData, isAdmin }) {
  const items = [
    { key: 'browse', label: 'Browse', children: <Recommendations embedded={false} showSearch showFilters maxRecommendations={24} /> },
    { key: 'collections', label: 'Collections', children: <Collections embedded={false} showFilters showSearch /> },
    ...(isAdmin ? [
      { key: 'review', label: 'Review', children: <Moderation adminMode user={user} userData={userData} /> },
      { key: 'numbers', label: 'Numbers', children: <Numbers /> }
    ] : [])
  ];
  return <div className="mx-auto max-w-6xl"><Tabs items={items} /></div>;
}
