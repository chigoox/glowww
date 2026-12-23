import { useEffect, useState } from 'react';
import { keepReturn } from '@/lib/returnPath';

// A link to another sign-in screen that still ends up where the person was heading.
export default function useKept(path) {
  const [link, setLink] = useState(path);
  useEffect(() => setLink(keepReturn(path, window.location.search)), [path]);
  return link;
}
