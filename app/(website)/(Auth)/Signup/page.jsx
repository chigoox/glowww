import { brand } from '@/lib/brand';
import SignUp from './SignUp';

export const metadata = { title: `Create your ${brand.name} account`, description: brand.tagline };

export default function Page() {
  return <SignUp />;
}
