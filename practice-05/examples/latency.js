import { createApiClient } from "../src/api-client.js";

const baseUrl = process.env.API_URL ?? "http://127.0.0.1:5505/api";
const client = createApiClient({ baseUrl, timeoutMs: 2000 });
const delay = () => client.requestJson("/debug/delay", { query: { ms: 150 } });

async function measure(action) {
  const started = performance.now();
  await action();
  return (performance.now() - started).toFixed(1);
}

for (let run = 1; run <= 3; run += 1) {
  const sequential = await measure(async () => {
    await delay();
    await delay();
  });
  const parallel = await measure(() => Promise.all([delay(), delay()]));
  console.log(`Запуск ${run}: последовательно ${sequential} мс; Promise.all ${parallel} мс`);
}
