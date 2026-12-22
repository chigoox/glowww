import { redirect } from 'next/navigation';

// The admin page asks for a sign-in when it needs one. Old links still arrive here.
export default function Page() {
  redirect('/admin');
}
