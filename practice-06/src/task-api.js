import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function dataFrom(response, predicate, label) {
  if (!response || typeof response !== "object" || !predicate(response.data)) {
    throw invalidResponse(`Неверный формат ответа ${label}.`);
  }
  return response.data;
}

function metaFrom(response, label) {
  const meta = response?.meta;
  if (!meta || !Number.isSafeInteger(meta.total) || meta.total < 0) {
    throw invalidResponse(`Неверный формат метаданных ${label}.`);
  }
  return meta;
}

function taskPath(id) {
  if (!isPositiveSafeInteger(id)) throw new TypeError("id должен быть положительным безопасным целым числом.");
  return `/tasks/${id}`;
}

function normalizeFilters(filters) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("Фильтры должны быть объектом.");
  }
  const query = {};
  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) throw new TypeError(`Неизвестный фильтр: ${key}.`);
    if (value === null || value === undefined || value === "") continue;
    if (key === "completed" && typeof value !== "boolean"
        || key === "priority" && !ALLOWED_PRIORITIES.has(value)
        || key === "categoryId" && !isPositiveSafeInteger(value)
        || key === "q" && (typeof value !== "string" || value.trim().length > 100)) {
      throw new TypeError(`Некорректный фильтр: ${key}.`);
    }
    const normalized = key === "q" ? value.trim() : value;
    if (normalized !== "") query[key] = normalized;
  }
  return query;
}

export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("Требуется HTTP-клиент с методом requestJson.");
  }

  async function getTasks(filters = {}, { signal } = {}) {
    const response = await client.requestJson("/tasks", { query: normalizeFilters(filters), signal });
    const tasks = dataFrom(response, (value) => Array.isArray(value) && value.every(isTask), "задач");
    return { tasks, meta: metaFrom(response, "задач") };
  }

  async function getCategories({ signal } = {}) {
    const response = await client.requestJson("/categories", { signal });
    const categories = dataFrom(
      response, (value) => Array.isArray(value) && value.every(isCategory), "категорий",
    );
    metaFrom(response, "категорий");
    return categories;
  }

  async function loadInitialData(filters = {}, options = {}) {
    const [taskResult, categories] = await Promise.all([
      getTasks(filters, options), getCategories(options),
    ]);
    return { ...taskResult, categories };
  }

  async function getTaskById(id, { signal } = {}) {
    const response = await client.requestJson(taskPath(id), { signal });
    return dataFrom(response, isTask, "задачи");
  }

  async function createTask(draft, { signal } = {}) {
    const response = await client.requestJson("/tasks", { method: "POST", body: draft, signal });
    return dataFrom(response, isTask, "создания задачи");
  }

  async function updateTask(id, changes, { signal } = {}) {
    const response = await client.requestJson(taskPath(id), {
      method: "PATCH", body: changes, signal,
    });
    return dataFrom(response, isTask, "изменения задачи");
  }

  async function setTaskCompleted(id, completed, { signal } = {}) {
    if (typeof completed !== "boolean") throw new TypeError("completed должен быть логическим значением.");
    return updateTask(id, { completed }, { signal });
  }

  async function deleteTask(id, { signal } = {}) {
    const response = await client.requestJson(taskPath(id), { method: "DELETE", signal });
    if (response !== null) throw invalidResponse("DELETE должен возвращать ответ без тела.");
    return null;
  }

  async function resetDemoData({ signal } = {}) {
    const response = await client.requestJson("/debug/reset", { method: "POST", signal });
    return dataFrom(response, (value) => value && value.reset === true
      && Number.isSafeInteger(value.total) && value.total >= 0, "восстановления данных");
  }

  return {
    getTasks, getTaskById, getCategories, loadInitialData, createTask,
    updateTask, setTaskCompleted, deleteTask, resetDemoData,
  };
}
