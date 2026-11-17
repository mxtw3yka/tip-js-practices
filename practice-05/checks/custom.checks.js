// Дополнительные случаи к готовым проверкам: кодирование, ошибочный HTTP,
// отмена до отправки запроса и целостность категорий.
import assert from "node:assert/strict";
import { ApiError, createApiClient } from "../src/api-client.js";
import { createTaskApi } from "../src/task-api.js";

let passed = 0;

async function check(name, action) {
  await action();
  passed += 1;
  console.log(`OK: ${name}`);
}

async function expectKind(action, kind) {
  await assert.rejects(action, (error) => error instanceof ApiError && error.kind === kind);
}

await check("01. Комбинация кириллицы, пробелов и & в q с priority", async () => {
  let actualUrl;
  const client = createApiClient({
    baseUrl: "https://example.test/api/",
    fetchFn: async (url) => {
      actualUrl = url;
      return new Response(JSON.stringify({
        data: [], meta: { total: 0, filters: { q: "API & ошибки", priority: "medium" } },
      }), { headers: { "Content-Type": "application/json" } });
    },
  });
  await createTaskApi(client).getTasks({ q: "  API & ошибки  ", priority: "medium" });
  assert.equal(actualUrl, "https://example.test/api/tasks?q=API+%26+%D0%BE%D1%88%D0%B8%D0%B1%D0%BA%D0%B8&priority=medium");
});

await check("02. HTTP 418 с повреждённым JSON остаётся HTTP-ошибкой", async () => {
  const client = createApiClient({
    baseUrl: "https://example.test/api",
    fetchFn: async () => new Response("{broken", {
      status: 418, headers: { "Content-Type": "application/json" },
    }),
  });
  await assert.rejects(() => client.requestJson("/tasks"), (error) =>
    error instanceof ApiError && error.kind === "http" && error.status === 418
      && error.url === "https://example.test/api/tasks");
});

await check("03. Уже отменённый AbortSignal не превращается в timeout", async () => {
  const controller = new AbortController();
  controller.abort();
  const client = createApiClient({
    baseUrl: "https://example.test/api",
    fetchFn: (_url, { signal }) => {
      assert.equal(signal.aborted, true);
      return Promise.reject(signal.reason);
    },
  });
  await expectKind(() => client.requestJson("/tasks", {
    signal: controller.signal, timeoutMs: 1000,
  }), "aborted");
});

await check("04. Повторяющийся id категории отклоняется", async () => {
  const api = createTaskApi({
    async requestJson() {
      return { data: [{ id: 1, name: "Учёба" }, { id: 1, name: "Дубликат" }],
        meta: { total: 2 } };
    },
  });
  await expectKind(() => api.getCategories(), "invalid-response");
});

console.log(`Итог собственных проверок: успешно ${passed}.`);
