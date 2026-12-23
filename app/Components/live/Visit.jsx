'use client';

import { useEffect } from 'react';
import { init, pageView } from '../utils/analytics';

// Counts the visit, for the owner's visitor numbers.
export default function Visit({ site: { id, name, userId }, username, title }) {
  useEffect(() => {
    const where = { siteId: id, siteName: name, username, userUid: userId };
    init(where);
    pageView({ page_title: title }, where);
  }, [id, name, userId, username, title]);
  return null;
}
