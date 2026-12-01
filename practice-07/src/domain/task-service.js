// Все операции работают с текущими задачами, не меняя аргументы.
export function validateTaskDraft(draft, categories) {
  const title = typeof draft.title === 'string' ? draft.title.trim() : '';
  const categoryId = Number(draft.categoryId);
  const errors = {};
  if (!title || title.length > 100) errors.title = 'Название должно содержать от 1 до 100 символов.';
  if (!['low', 'medium', 'high'].includes(draft.priority)) errors.priority = 'Выберите приоритет.';
  if (draft.categoryId === '' || !Number.isInteger(categoryId) || !categories.some(category => category.id === categoryId)) {
    errors.categoryId = 'Выберите существующую категорию.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    value: { title, priority: draft.priority, categoryId },
    errors,
  };
}

export function selectTasks(tasks, filters) {
  const query = filters.q.trim().toLocaleLowerCase();
  return tasks.filter(task =>
    (!query || task.title.toLocaleLowerCase().includes(query)) &&
    (!filters.completed || task.completed === (filters.completed === 'true')) &&
    (!filters.priority || task.priority === filters.priority) &&
    (!filters.categoryId || task.categoryId === Number(filters.categoryId))
  );
}

export function getTaskStats(tasks) {
  const completed = tasks.filter(task => task.completed).length;
  return { total: tasks.length, completed, active: tasks.length - completed };
}

export function addTask(tasks, value, id) {
  if (!Number.isSafeInteger(id) || id <= 0 || tasks.some(task => task.id === id)) {
    throw new Error('Идентификатор задачи должен быть уникальным положительным целым числом.');
  }
  return [...tasks, { id, ...value, completed: false }];
}

export function updateTask(tasks, id, value) {
  return tasks.some(task => task.id === id)
    ? tasks.map(task => task.id === id ? { ...task, title: value.title, priority: value.priority, categoryId: value.categoryId } : task)
    : tasks;
}

export function toggleTask(tasks, id) {
  return tasks.some(task => task.id === id)
    ? tasks.map(task => task.id === id ? { ...task, completed: !task.completed } : task)
    : tasks;
}

export function removeTask(tasks, id) {
  return tasks.some(task => task.id === id) ? tasks.filter(task => task.id !== id) : tasks;
}
