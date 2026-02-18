import { getCapabilitiesState } from '../lib/capabilities-service.ts';

(async () => {
  try {
    const state = await getCapabilitiesState(null);
    console.log(JSON.stringify(state, null, 2));
  } catch (err) {
    console.error('verify:capabilities failed', err);
    process.exit(1);
  }
})();
