import { NextResponse } from 'next/server';
import { getCapabilitiesState } from '@/lib/capabilities-service';

export async function GET() {
  try {
    // TODO: plug in real userId when auth is added
    const payload = await getCapabilitiesState(null);
    return NextResponse.json(payload);
  } catch (err) {
    console.error('[capabilities] GET error', err);
    return NextResponse.json({ error: 'failed to load capabilities' }, { status: 500 });
  }
}
