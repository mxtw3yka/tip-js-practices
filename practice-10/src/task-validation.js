import { ApiError } from './errors.js';

const PRIORITIES = new Set(['low', 'medium', 'high']);
const CREATE_FIELDS = new Set(['title', 'priority', 'categoryId']);
const PATCH_FIELDS = new Set(['title', 'completed', 'priority', 'categoryId']);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// Возвращает НОВЫЙ объект только с нормализованными разрешёнными полями.
// partial=false: title, priority, categoryId обязательны; completed/id запрещены.
// partial=true: хотя бы одно из title, priority, categoryId, completed; id запрещён.
// Все ошибки собираются в один details (Object.create(null) — безопасно для __proto__).
export function validateTaskInput(value, { partial = false, categoryIds } = {}) {
  const details = Object.create(null);
  if (!isPlainObject(value)) {
    details.body = 'Тело должно быть JSON-объектом.';
    throw new ApiError(400, 'VALIDATION_ERROR', 'Проверьте данные задачи.', details);
  }
  if (!(categoryIds instanceof Set)) throw new TypeError('categoryIds должен быть Set.');

  const allowed = partial ? PATCH_FIELDS : CREATE_FIELDS;
  for (const name of Object.keys(value)) {
    if (!allowed.has(name)) details[name] = 'Неизвестное или запрещённое поле.';
  }
  if (!partial) {
    for (const name of CREATE_FIELDS) {
      if (!Object.hasOwn(value, name)) details[name] = 'Поле обязательно.';
    }
  } else if (!Object.keys(value).some(name => allowed.has(name))) {
    details.body = 'Нужно передать хотя бы одно изменяемое поле.';
  }

  const result = {};
  if (allowed.has('title') && Object.hasOwn(value, 'title')) {
    if (typeof value.title !== 'string') {
      details.title = 'Название должно быть строкой.';
    } else {
      const title = value.title.trim();
      if (title.length < 1 || title.length > 100) {
        details.title = 'Длина названия после trim должна быть от 1 до 100.';
      } else {
        result.title = title;
      }
    }
  }
  if (allowed.has('completed') && Object.hasOwn(value, 'completed')) {
    if (typeof value.completed !== 'boolean') {
      details.completed = 'Статус должен быть boolean.';
    } else {
      result.completed = value.completed;
    }
  }
  if (allowed.has('priority') && Object.hasOwn(value, 'priority')) {
    if (typeof value.priority !== 'string' || !PRIORITIES.has(value.priority)) {
      details.priority = 'Приоритет должен быть low, medium или high.';
    } else {
      result.priority = value.priority;
    }
  }
  if (allowed.has('categoryId') && Object.hasOwn(value, 'categoryId')) {
    if (!Number.isInteger(value.categoryId) || value.categoryId < 1 || !Number.isSafeInteger(value.categoryId)) {
      details.categoryId = 'categoryId должен быть положительным целым числом.';
    } else if (!categoryIds.has(value.categoryId)) {
      details.categoryId = 'Категория не найдена.';
    } else {
      result.categoryId = value.categoryId;
    }
  }

  if (Object.keys(details).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Проверьте данные задачи.', details);
  }
  return result;
}
