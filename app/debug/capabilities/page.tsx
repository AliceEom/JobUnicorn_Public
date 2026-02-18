import { getCapabilitiesState } from '@/lib/capabilities-service';
import { redirect } from 'next/navigation';

export default async function CapabilitiesDebugPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (params.dev !== 'true') {
    redirect('/');
  }

  const data = await getCapabilitiesState(null);
  return (
    <main style={{ padding: '16px' }}>
      <h1>Capabilities Debug</h1>
      <pre style={{ background: '#111', color: '#0f0', padding: '12px', borderRadius: '8px', overflowX: 'auto' }}>
{JSON.stringify(data, null, 2)}
      </pre>
    </main>
  );
}
