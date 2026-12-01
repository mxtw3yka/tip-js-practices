import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';
const noFilters = { completed: null, priority: null, categoryId: null, q: '' };

export function createStore() {
  let tasks;
  let nextId;
  const categories = seedCategories.map(item => ({ ...item }));
  function reset() {
    tasks = seedTasks.map(item => ({ ...item }));
    nextId = Math.max(0, ...tasks.map(item => item.id)) + 1;
    return { reset: true, total: tasks.length };
  }
  reset();
  return {
    listTasks: (filters = noFilters) => selectTasks(tasks, filters).map(item => ({ ...item })),
    getTask: id => { const task = findTask(tasks, id); return task ? { ...task } : null; },
    listCategories: () => categories.map(item => ({ ...item })),
    reset,
    createTask(value) {
      // value уже проверен валидацией. id назначает счётчик nextId,
      // completed всегда false при создании. Сохраняется копия входных полей.
      const task = {
        id: nextId,
        title: value.title,
        completed: false,
        priority: value.priority,
        categoryId: value.categoryId,
      };
      tasks.push(task);
      nextId += 1;
      return { ...task };
    },
    updateTask(id, changes) {
      // Запись ищется повторно по id: если её удалили после requireTask,
      // возвращается null. Применяются только переданные изменения.
      const task = findTask(tasks, id);
      if (!task) return null;
      const updated = { ...task, ...changes, id: task.id };
      tasks[tasks.indexOf(task)] = updated;
      return { ...updated };
    },
    deleteTask(id) {
      // nextId после удаления не уменьшается: id не используется повторно.
      const index = tasks.findIndex(task => task.id === id);
      if (index === -1) return false;
      tasks.splice(index, 1);
      return true;
    },
  };
}
