import { ApiError } from './errors.js';

// raw: строка; результат: безопасное положительное целое либо null.
export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

// URLSearchParams -> нормализованные фильтры. Ошибка: 400 INVALID_QUERY.
export function parseFilters(searchParams) {
  const names = new Set(['completed', 'priority', 'categoryId', 'q']);
  const seen = new Set();
  for (const name of searchParams.keys()) {
    if (!names.has(name) || seen.has(name)) {
      throw new ApiError(400, 'INVALID_QUERY', 'Неизвестный или повторяющийся параметр.');
    }
    seen.add(name);
  }

  const completed = searchParams.get('completed');
  const priority = searchParams.get('priority');
  const categoryId = searchParams.get('categoryId');
  const q = (searchParams.get('q') ?? '').trim();
  if (completed !== null && completed !== 'true' && completed !== 'false') {
    throw new ApiError(400, 'INVALID_QUERY', 'Некорректный статус задачи.');
  }
  if (priority !== null && !['low', 'medium', 'high'].includes(priority)) {
    throw new ApiError(400, 'INVALID_QUERY', 'Некорректный приоритет.');
  }
  const parsedCategoryId = categoryId === null ? null : parsePositiveId(categoryId);
  if (categoryId !== null && parsedCategoryId === null) {
    throw new ApiError(400, 'INVALID_QUERY', 'Некорректный идентификатор категории.');
  }
  if (q.length > 100) {
    throw new ApiError(400, 'INVALID_QUERY', 'Поисковый запрос слишком длинный.');
  }
  return { completed: completed === null ? null : completed === 'true', priority, categoryId: parsedCategoryId, q };
}
