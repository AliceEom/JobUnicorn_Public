import { listNotionDatabases } from '../lib/notion.ts';

async function main() {
  const res = await listNotionDatabases(null, { forceDemo: true });
  console.log(JSON.stringify(res, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
