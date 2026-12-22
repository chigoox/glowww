import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/routeGuard';
import { listTemplates } from '@/lib/email/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/email/templates -> the templates a business can send to its customers
export async function GET(req) {
  const { response } = await requireUser(req);
  if (response) return response;
  return NextResponse.json({ ok: true, templates: listTemplates().filter((template) => template.audience === 'site-user') });
}
