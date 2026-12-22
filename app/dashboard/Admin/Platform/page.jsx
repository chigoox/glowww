import { redirect } from 'next/navigation';

// There is one platform admin page. Old links and bookmarks still arrive here.
export default function Page() {
  redirect('/admin');
}
