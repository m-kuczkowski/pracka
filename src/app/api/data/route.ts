import { NextResponse } from 'next/server';
import { loadData } from '@/lib/server/data';
import { AccessError } from '@/lib/server/auth';
export async function GET() {
  try {
    return NextResponse.json(await loadData());
  } catch (e) {
    return NextResponse.json(
      { error: 'Brak dostępu' },
      { status: e instanceof AccessError ? e.status : 503 },
    );
  }
}
