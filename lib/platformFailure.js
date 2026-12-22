import { NextResponse } from 'next/server';

export function platformFailure(message, error) {
  console.error(message, error);
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}
