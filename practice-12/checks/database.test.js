import assert from 'node:assert/strict';
import test from 'node:test';
import { createPool } from '../src/db.js';
import { createPostgresStore } from '../src/store.js';

const connectionString = process.env.DATABASE_URL?.trim();

test('полный CRUD сохраняется в PostgreSQL', { skip: !connectionString }, async () => {
  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  try {
    assert.equal(await store.ping(), true);
    await store.reset();
    assert.equal((await store.listCategories()).length, 3);
    assert.equal((await store.listTasks()).length, 12);
    assert.deepEqual(
      (await store.listTasks({ completed: null, priority: 'medium', categoryId: null, q: '' }))
        .map(task => task.id),
      [1, 10, 19, 28],
    );

    const created = await store.createTask({
      title: 'Интеграционная проверка',
      priority: 'high',
      categoryId: 2,
    });
    assert.ok(created.id > 34);
    assert.equal(created.completed, false);
    assert.deepEqual(await store.getTask(created.id), created);

    const filtered = await store.listTasks({
      completed: false,
      priority: 'high',
      categoryId: 2,
      q: 'интеграц',
    });
    assert.deepEqual(filtered.map(task => task.id), [created.id]);
    const literal = await store.createTask({
      title: '50%_Провер\\ка',
      priority: 'high',
      categoryId: 2,
    });
    assert.deepEqual(
      (await store.listTasks({ completed: null, priority: null, categoryId: null, q: '%_' }))
        .map(task => task.id),
      [literal.id],
    );
    assert.deepEqual(
      (await store.listTasks({ completed: null, priority: null, categoryId: null, q: '\\' }))
        .map(task => task.id),
      [literal.id],
    );
    assert.equal(await store.deleteTask(literal.id), true);

    const updated = await store.updateTask(created.id, { completed: true, categoryId: 3 });
    assert.equal(updated.completed, true);
    assert.equal(updated.categoryId, 3);
    assert.equal(updated.title, created.title);

    assert.equal(await store.deleteTask(created.id), true);
    assert.equal(await store.getTask(created.id), null);
    assert.equal(await store.deleteTask(created.id), false);
  } finally {
    try { await store.reset(); } finally { await pool.end(); }
  }
});

test('reset откатывает данные при ошибке seed', { skip: !connectionString }, async () => {
  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  try {
    await store.reset();
    const marker = await store.createTask({
      title: 'Сохраняется после отката',
      priority: 'low',
      categoryId: 1,
    });
    await pool.query(`ALTER TABLE public.tasks ADD CONSTRAINT tasks_reset_failure
      CHECK (title <> 'Провести рефакторинг клиента') NOT VALID`);
    try {
      await assert.rejects(() => store.reset(), /tasks_reset_failure/);
      assert.deepEqual(await store.getTask(marker.id), marker);
      assert.equal((await store.listTasks()).length, 13);
    } finally {
      await pool.query('ALTER TABLE public.tasks DROP CONSTRAINT tasks_reset_failure');
    }
  } finally {
    try { await store.reset(); } finally { await pool.end(); }
  }
});

test('после удаления и нового подключения id не переиспользуется', { skip: !connectionString }, async () => {
  const firstPool = createPool(connectionString);
  let deletedId;
  try {
    const store = createPostgresStore(firstPool);
    await store.reset();
    const created = await store.createTask({
      title: 'Вариант 4: удалить после создания',
      priority: 'medium',
      categoryId: 2,
    });
    deletedId = created.id;
    assert.equal(await store.deleteTask(deletedId), true);
  } finally {
    await firstPool.end();
  }

  const secondPool = createPool(connectionString);
  try {
    const store = createPostgresStore(secondPool);
    assert.equal(await store.getTask(deletedId), null);
    const next = await store.createTask({
      title: 'Вариант 4: после перезапуска',
      priority: 'medium',
      categoryId: 2,
    });
    assert.ok(next.id > deletedId);
  } finally {
    try { await createPostgresStore(secondPool).reset(); } finally { await secondPool.end(); }
  }
});
