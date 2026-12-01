import { buildListTasksQuery, buildUpdateTaskQuery, taskColumns } from './query-builders.js';

const noFilters = { completed: null, priority: null, categoryId: null, q: '' };

export function createPostgresStore(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('Требуется пул PostgreSQL.');

  return {
    async ping() {
      const result = await pool.query('SELECT 1 AS ok');
      return result.rows[0]?.ok === 1;
    },

    async listCategories() {
      const result = await pool.query('SELECT id, name FROM public.categories ORDER BY id');
      return result.rows;
    },

    async listTasks(filters = noFilters) {
      const query = buildListTasksQuery(filters);
      const result = await pool.query(query);
      return result.rows;
    },

    async getTask(id) {
      // id передаётся параметром $1, не подставляется в SQL-строку.
      const result = await pool.query(
        `SELECT ${taskColumns} FROM public.tasks WHERE id = $1`,
        [id],
      );
      return result.rows[0] ?? null;
    },

    async createTask(value) {
      // completed не передаётся: база назначает DEFAULT false. id назначает identity.
      const result = await pool.query(
        `INSERT INTO public.tasks (title, priority, category_id)
         VALUES ($1, $2, $3)
         RETURNING ${taskColumns}`,
        [value.title, value.priority, value.categoryId],
      );
      return result.rows[0];
    },

    async updateTask(id, changes) {
      // Если запись удалена между requireTask и UPDATE, rows пуст — возвращаем null.
      const query = buildUpdateTaskQuery(id, changes);
      const result = await pool.query(query);
      return result.rows[0] ?? null;
    },

    async deleteTask(id) {
      // DELETE не уменьшает sequence и не делает id доступным повторно.
      const result = await pool.query('DELETE FROM public.tasks WHERE id = $1', [id]);
      return result.rowCount === 1;
    },

    async reset() {
      // Все команды транзакции выполняются ОДНИМ client, полученным из пула.
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        try {
          await client.query('DELETE FROM public.tasks');
          await client.query('DELETE FROM public.categories');
          await client.query(`INSERT INTO public.categories (id, name) VALUES
            (1, 'Учёба'),
            (2, 'Проект'),
            (3, 'Организация')`);
          await client.query(`INSERT INTO public.tasks (id, title, completed, priority, category_id) VALUES
            (1, 'Изучить функции', true, 'medium', 1),
            (4, 'Подготовить модель задач', false, 'high', 2),
            (7, 'Проверить методы массивов', false, 'low', 1),
            (10, 'Оформить README', true, 'medium', 3),
            (13, 'Разобрать Promise', false, 'high', 1),
            (16, 'Проверить учебный API', true, 'high', 2),
            (19, 'Описать контракт запросов', false, 'medium', 3),
            (22, 'Подготовить демонстрацию', false, 'low', 2),
            (25, 'Исправить обработку ошибок', true, 'high', 2),
            (28, 'Добавить фильтры API', false, 'medium', 2),
            (31, 'Сверить отчёт', true, 'low', 3),
            (34, 'Провести рефакторинг клиента', false, 'high', 2)`);
          // ALTER TABLE RESTART откатывается вместе с данными, в отличие от setval.
          await client.query('ALTER TABLE public.categories ALTER COLUMN id RESTART WITH 4');
          await client.query('ALTER TABLE public.tasks ALTER COLUMN id RESTART WITH 35');
          await client.query('COMMIT');
          return { reset: true, total: 12 };
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      } finally {
        client.release();
      }
    },
  };
}
