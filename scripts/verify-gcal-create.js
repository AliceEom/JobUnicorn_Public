// Demo-mode verification for GCal create logic (no HTTP needed)
await import('ts-node/register');
const { createGcalEvent } = await import('../lib/gcal.ts');

async function main() {
  const now = new Date().toISOString();
  const res = await createGcalEvent(
    null,
    { title: 'Demo Deadline', start: now, end: now, description: 'demo force' },
    { forceDemo: true }
  );
  console.log(JSON.stringify(res, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
