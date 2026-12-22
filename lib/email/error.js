import { NextResponse } from 'next/server';

// An email that could not go out for a reason worth telling the person.
export class EmailError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function emailFailure(error) {
  if (error instanceof EmailError) {
    return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
  }
  console.error('Email request failed:', error);
  return NextResponse.json({ ok: false, error: 'Something went wrong. Please try again.' }, { status: 500 });
}
