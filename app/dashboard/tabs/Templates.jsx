'use client';
import dynamic from 'next/dynamic';
import { Skeleton, Tabs } from 'antd';
import Gallery from '../../Components/templates/Gallery';

const Review = dynamic(() => import('../../Components/admin/TemplateReview'), { ssr: false, loading: () => <Skeleton active paragraph={{ rows: 6 }} /> });

export default function Templates({ isAdmin, ...picking }) {
  const gallery = <Gallery signedIn {...picking} />;
  return (
    <div className="mx-auto max-w-6xl">
      {isAdmin ? <Tabs items={[{ key: 'browse', label: 'Browse', children: gallery }, { key: 'review', label: 'Review', children: <Review /> }]} /> : gallery}
    </div>
  );
}
