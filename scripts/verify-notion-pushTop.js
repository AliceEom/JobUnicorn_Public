import { pushTopToNotion } from '../lib/notion.ts';

async function main() {
  const res = await pushTopToNotion(null, [1, 2], 'demo-db-1', { forceDemo: true });
  console.log(JSON.stringify(res, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
