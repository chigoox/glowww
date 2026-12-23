'use client';

import dynamic from 'next/dynamic';

// Kept in a file of its own so that a page which can do without it never downloads it.
export default dynamic(() => import('./FullPage'));
