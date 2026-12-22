import { redirect } from 'next/navigation';

// The sign-in page is at /Login. Keeps where the person was going.
export default async function Page({ searchParams }) {
  const { redirect: to } = await searchParams;
  redirect(typeof to === 'string' ? `/Login?redirect=${encodeURIComponent(to)}` : '/Login');
}
