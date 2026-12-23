import { brand } from '@/lib/brand';
import TemplatesPage from './TemplatesPage';

export const metadata = {
  title: `Templates | ${brand.name}`,
  description: 'Pick a page you like and make it your own website.'
};

export default function Page() {
  return <TemplatesPage />;
}
