import { brand } from '@/lib/brand';
import SignIn from './SignIn';

export const metadata = { title: `Sign in to ${brand.name}` };

export default function Page() {
  return <SignIn />;
}
