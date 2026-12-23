import DraftPage from '@/app/Components/live/DraftPage';

export const metadata = { title: 'Your draft', robots: { index: false, follow: false } };

export default function Page() {
  return <DraftPage />;
}
