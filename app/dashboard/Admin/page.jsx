import { redirect } from 'next/navigation';

// The shop lives in the dashboard now. Old links and bookmarks still arrive here.
export default function Page() {
  redirect('/dashboard?tab=ecommerce');
}
