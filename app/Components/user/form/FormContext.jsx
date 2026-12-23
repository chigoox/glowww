'use client';

import { createContext, useContext } from 'react';

// Which live page a form is on: { ownerId, siteId, pageId }. Nothing in the editor, in
// a preview or on a draft, where there is nobody to send a message to yet.
const LivePage = createContext(null);
export const LivePageProvider = LivePage.Provider;
export const useLivePage = () => useContext(LivePage);
export const livePageOf = (site, pageId) => (site?.isPublished && pageId ? { ownerId: site.userId, siteId: site.id, pageId } : null);

// What a visitor has written so far. It lives here and never in the page itself.
const Answers = createContext({ values: {}, problems: {}, answer: () => {} });
export const AnswersProvider = Answers.Provider;
export const useAnswers = () => useContext(Answers);
