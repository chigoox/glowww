import { parseUnsubToken, addSuppression } from '@/lib/email/suppression';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const page = (content, status = 200) => new Response(
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unsubscribe</title></head>'
  + `<body style="font-family:Arial,sans-serif;padding:40px 20px;text-align:center">${content}</body></html>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer' } }
);
const BAD_LINK = '<h1>This link no longer works</h1><p>Please use the unsubscribe link in a more recent email.</p>';
const readToken = (req) => parseUnsubToken(new URL(req.url).searchParams.get('token') || '');

// Opening the link only asks, because mail scanners open every link they see.
export async function GET(req) {
  if (!readToken(req)) return page(BAD_LINK, 400);
  return page('<h1>Stop these marketing emails?</h1><p>You will still get messages about your orders and bookings.</p>'
    + '<form method="post"><button style="font-size:16px;padding:12px 24px;min-height:44px">Unsubscribe</button></form>');
}

// The button on that page, and the one Gmail and others show, both post here.
export async function POST(req) {
  const parsed = readToken(req);
  if (!parsed) return page(BAD_LINK, 400);
  await addSuppression({ ...parsed, reason: 'unsubscribe' });
  return page('<h1>You are unsubscribed</h1><p>You will not get any more marketing emails from this business.</p>');
}
