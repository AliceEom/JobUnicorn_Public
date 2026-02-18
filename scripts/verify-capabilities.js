const toBool = (v, def = false) => {
  if (v === undefined || v === null) return def;
  return ['1', 'true', 'on', 'yes'].includes(String(v).toLowerCase());
};

const flags = {
  enableGmail: toBool(process.env.ENABLE_GMAIL, true),
  enableNotion: toBool(process.env.ENABLE_NOTION, true),
  enableGcal: toBool(process.env.ENABLE_GCAL, true),
  enableDemoFixtures: toBool(process.env.ENABLE_DEMO_FIXTURES, true),
  cacheMode: toBool(process.env.CACHE_MODE, false),
};

const res = {
  flags,
  providers: {
    gmail: { state: 'disconnected' },
    notion: { state: 'disconnected' },
    gcal: { state: 'disconnected' },
  },
};

console.log(JSON.stringify(res, null, 2));
