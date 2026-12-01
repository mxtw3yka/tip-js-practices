export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

// В LIKE/ILIKE символы %, _ и \ имеют специальный смысл. API ПР10 выполнял
// буквальный поиск подстроки, поэтому перед добавлением % их нужно экранировать.
export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

// Разрешённые поля UPDATE в фиксированном порядке; categoryId отображается в category_id.
const UPDATE_FIELDS = [
  ['title', 'title'],
  ['completed', 'completed'],
  ['priority', 'priority'],
  ['categoryId', 'category_id'],
];

export function buildListTasksQuery(filters) {
  // Условия добавляются в фиксированном порядке; номер параметра равен длине values.
  const conditions = [];
  const values = [];
  if (filters.completed !== null && filters.completed !== undefined) {
    values.push(filters.completed);
    conditions.push(`completed = $${values.length}`);
  }
  if (filters.priority !== null && filters.priority !== undefined && filters.priority !== '') {
    values.push(filters.priority);
    conditions.push(`priority = $${values.length}`);
  }
  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    values.push(filters.categoryId);
    conditions.push(`category_id = $${values.length}`);
  }
  if (filters.q !== null && filters.q !== undefined && filters.q !== '') {
    values.push(`%${escapeLikePattern(filters.q)}%`);
    conditions.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }
  const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return {
    text: `SELECT ${taskColumns} FROM public.tasks${where} ORDER BY id`,
    values,
  };
}

export function buildUpdateTaskQuery(id, changes) {
  const unknown = Object.keys(changes).filter(name => !UPDATE_FIELDS.some(([field]) => field === name));
  if (unknown.length > 0) throw new TypeError(`Неизвестные поля изменения: ${unknown.join(', ')}.`);
  const assignments = [];
  const values = [];
  for (const [field, column] of UPDATE_FIELDS) {
    if (Object.hasOwn(changes, field)) {
      values.push(changes[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }
  if (assignments.length === 0) {
    throw new TypeError('Нужно передать хотя бы одно изменяемое поле задачи.');
  }
  // id идёт последним параметром в WHERE.
  values.push(id);
  return {
    text: `UPDATE public.tasks SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING ${taskColumns}`,
    values,
  };
}
