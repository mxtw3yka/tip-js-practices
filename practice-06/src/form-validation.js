const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Проверка формы не зависит от DOM и не меняет исходный черновик.
export function validateTaskDraft(draft, categories) {
  const errors = {};
  const title = typeof draft?.title === "string" ? draft.title.trim() : "";
  if (title.length < 1 || title.length > 100) {
    errors.title = "Название должно содержать от 1 до 100 символов.";
  }
  const priority = draft?.priority;
  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Выберите низкий, средний или высокий приоритет.";
  }
  const rawCategory = draft?.categoryId;
  const categoryId = typeof rawCategory === "string" && /^\d+$/.test(rawCategory)
    ? Number(rawCategory) : rawCategory;
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0
      || !Array.isArray(categories) || !categories.some((category) => category.id === categoryId)) {
    errors.categoryId = "Выберите существующую категорию.";
  }
  return {
    valid: Object.keys(errors).length === 0,
    value: { title, priority, categoryId },
    errors,
  };
}
