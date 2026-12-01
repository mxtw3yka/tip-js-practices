import { ApiError } from './errors.js';
import { jsonBody } from './json-body.js';
import { requireTask } from './task-resource.js';
import { validateTaskInput } from './task-validation.js';

function existingCategoryIds(store) {
  return new Set(store.listCategories().map(category => category.id));
}

export function registerWriteRoutes(router, store) {
  router.post('/tasks', ...jsonBody, (req, res) => {
    // Валидация выполняется до store.createTask: неверный запрос не расходует id.
    const value = validateTaskInput(req.body, { categoryIds: existingCategoryIds(store) });
    const task = store.createTask(value);
    res.location(`/api/tasks/${task.id}`).status(201).json({ data: task });
  });
  router.patch('/tasks/:id', requireTask(store), ...jsonBody, (req, res) => {
    // requireTask уже проверил id и существование; здесь частичная валидация.
    const changes = validateTaskInput(req.body, {
      partial: true,
      categoryIds: existingCategoryIds(store),
    });
    // updateTask ищет запись повторно: между requireTask и PATCH её могли удалить.
    const task = store.updateTask(req.task.id, changes);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id: req.task.id });
    }
    res.json({ data: task });
  });
  router.delete('/tasks/:id', requireTask(store), (req, res) => {
    if (!store.deleteTask(req.task.id)) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id: req.task.id });
    }
    // 204 без тела и без Content-Type.
    res.status(204).end();
  });
}
