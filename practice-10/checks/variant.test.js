import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './support/http.js';

test('Вариант 4: medium-задача удаляется, следующий id больше; редактирование сохраняет completed', async t => {
  const { request } = await fixture(t);
  const list = async () => (await request('/tasks?priority=medium')).body;
  assert.deepEqual((await list()).data.map(task => task.id), [1, 10, 19, 28]);

  const value = { title: 'Задача варианта 4', priority: 'medium', categoryId: 2 };
  const created = await request('/tasks', { method: 'POST', value });
  assert.equal(created.status, 201);
  assert.deepEqual((await list()).data.map(task => task.id), [1, 10, 19, 28, created.body.data.id]);
  assert.equal((await request(`/tasks/${created.body.data.id}`, { method: 'DELETE' })).status, 204);
  assert.equal((await request(`/tasks/${created.body.data.id}`)).status, 404);
  assert.deepEqual((await list()).data.map(task => task.id), [1, 10, 19, 28]);

  const next = await request('/tasks', { method: 'POST', value });
  assert.equal(next.status, 201);
  assert.ok(next.body.data.id > created.body.data.id);
  const edited = await request('/tasks/1', { method: 'PATCH', value: { title: 'Изучить функции повторно' } });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.data.title, 'Изучить функции повторно');
  assert.equal(edited.body.data.completed, true);
  assert.equal((await request('/tasks/1')).body.data.completed, true);
});
