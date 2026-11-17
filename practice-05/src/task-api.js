import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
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

function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

// Проверка ответа отдельно от JSON-разбора: JSON сам по себе не гарантирует схему.
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readCollection(payload, validator) {
  if (!isRecord(payload) || !Array.isArray(payload.data) || !isRecord(payload.meta)
      || payload.meta.total !== payload.data.length) {
    throw invalidResponse("Неверная форма коллекции или meta.total.");
  }
  const ids = new Set();
  for (const item of payload.data) {
    if (!validator(item) || ids.has(item.id)) {
      throw invalidResponse("Некорректный или повторяющийся id элемента.");
    }
    ids.add(item.id);
  }
  return payload.data;
}

function normalizeFilters(filters) {
  if (!isRecord(filters)) throw new TypeError("Фильтры должны быть объектом.");
  const query = {};
  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) throw new TypeError(`Неизвестный фильтр ${key}.`);
    if (key === "completed") {
      if (typeof value !== "boolean") throw new TypeError("completed должен быть boolean.");
      query.completed = value;
    } else if (key === "priority") {
      if (!ALLOWED_PRIORITIES.has(value)) throw new TypeError("Неизвестный priority.");
      query.priority = value;
    } else if (key === "categoryId") {
      if (!isPositiveSafeInteger(value)) throw new TypeError("Некорректный categoryId.");
      query.categoryId = value;
    } else {
      if (typeof value !== "string" || value.trim().length > 100) {
        throw new TypeError("q должен быть строкой длиной не более 100.");
      }
      if (value.trim()) query.q = value.trim();
    }
  }
  return query;
}

// Клиент отвечает за HTTP; этот слой отвечает за маршруты и предметную схему.
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("Требуется client.requestJson.");
  }

  async function getTasks(filters = {}) {
    const query = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", { query });
    const tasks = readCollection(payload, isTask);
    if (!isRecord(payload.meta.filters)) {
      throw invalidResponse("Неверная форма meta.filters.");
    }
    return { tasks, meta: payload.meta };
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) throw new TypeError("id должен быть положительным целым.");
    const payload = await client.requestJson(`/tasks/${id}`);
    if (!isRecord(payload) || !isTask(payload.data) || payload.data.id !== id) {
      throw invalidResponse("Неверная форма ответа задачи.");
    }
    return payload.data;
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");
    return readCollection(payload, isCategory);
  }

  async function loadInitialData(filters = {}) {
    const [taskResult, categories] = await Promise.all([
      getTasks(filters),
      getCategories(),
    ]);
    return { tasks: taskResult.tasks, categories, meta: taskResult.meta };
  }

  return { getTasks, getTaskById, getCategories, loadInitialData };
}
