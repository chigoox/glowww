import { brand } from '@/lib/brand';
import ResetPassword from './ResetPassword';

export const metadata = { title: `Reset your ${brand.name} password` };

export default function Page() {
  return <ResetPassword />;
}
