import { NextResponse } from 'next/server';
import { subdomainProblem } from '@/lib/subdomains';
import { db, collectionGroup, query, where, getDocs, doc, getDoc } from '@/lib/serverFirestore';

export const runtime = 'nodejs';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const normalized = (searchParams.get('subdomain') || '').trim().toLowerCase();
    const problem = subdomainProblem(normalized);
    if (problem === 'invalid') return NextResponse.json({ ok: false, error: 'Use letters, numbers and hyphens, starting and ending with a letter or number' }, { status: 400 });
    if (problem) return NextResponse.json({ ok: true, available: false, reason: problem });

    // Check top-level domains mapping (e.g. custom domains)
    try {
      const domainKey = `${normalized}.gloweditor.com`;
      const dSnap = await getDoc(doc(db, 'domains', domainKey));
      if (dSnap.exists()) {
        return NextResponse.json({ ok: true, available: false, reason: 'taken' });
      }
    } catch (e) {
      // ignore and continue
    }

    // Check sites collectionGroup for any site using this subdomain
    const q = query(collectionGroup(db, 'sites'), where('subdomain', '==', normalized));
    const snap = await getDocs(q);
    if (!snap.empty) return NextResponse.json({ ok: true, available: false, reason: 'taken' });

    return NextResponse.json({ ok: true, available: true });
  } catch (e) {
    // Log to server console to capture stack and aid debugging
    try { console.error('[subdomain-available] error:', e); } catch {}
    // Return a structured non-500 response so callers can handle availability
    // errors (e.g., permission / network) without crashing the UI.
    const msg = e?.message || String(e);
    return NextResponse.json({ ok: false, error: msg, available: null });
  }
}
