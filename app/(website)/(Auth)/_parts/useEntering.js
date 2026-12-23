import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { afterSignIn } from '@/lib/returnPath';
import { whatWentWrong } from '@/lib/signInWords';

// Runs a way of signing in, then goes where the person was heading. `way` names the
// button being waited on, and stays set until the next page takes over.
export default function useEntering() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [way, setWay] = useState(null);
  const [problem, setProblem] = useState(null);
  const tried = useRef(false);

  // Somebody who arrives already signed in has nothing to do here.
  useEffect(() => {
    if (user && !loading && !tried.current) router.replace(afterSignIn(window.location));
  }, [user, loading, router]);

  // `signIn` may give back a better place to go.
  const enter = async (name, signIn) => {
    tried.current = true;
    setWay(name);
    setProblem(null);
    try {
      const next = await signIn();
      router.replace(typeof next === 'string' ? next : afterSignIn(window.location));
    } catch (error) {
      console.error(error);
      setProblem(whatWentWrong(error));
      setWay(null);
    }
  };

  return { enter, way, problem };
}
