import { execSync } from 'child_process';

process.env.DATABASE_URL = 'file:./verify.db';
try {
  execSync('npx prisma db push --skip-generate', {
    stdio: 'ignore',
    env: { ...process.env, DATABASE_URL: 'file:./verify.db' },
  });
} catch {
  // ignore push errors in demo mode
}

import { fetchGmailLabels } from '../lib/gmail-labels.ts';

async function main() {
  const res = await fetchGmailLabels(null, { forceDemo: true });
  console.log(JSON.stringify(res, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
