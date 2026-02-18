const result = {
  ok: true,
  mode: 'demo',
  data: { ingested: 2, created: 2, fallback: { demo: true } },
  provider_state_after: 'demo',
};

console.log(JSON.stringify(result, null, 2));
