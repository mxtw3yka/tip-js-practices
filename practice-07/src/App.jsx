import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import { addTask, updateTask, toggleTask, removeTask, selectTasks, getTaskStats } from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');
  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = tasks.find(task => task.id === editingId) ?? null;

  function saveTask(value) {
    if (editingId !== null) {
      if (!editingTask) return false;
      setTasks(previous => updateTask(previous, editingId, value));
      setEditingId(null);
      setNotice('Задача сохранена.');
    } else {
      setTasks(previous => addTask(previous, value, previous.reduce((max, task) => Math.max(max, task.id), 0) + 1));
      setNotice('Задача создана.');
    }
    return true;
  }

  function deleteTask(id) {
    if (!window.confirm('Удалить задачу?')) return;
    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setNotice('Задача удалена.');
  }

  return (
    <main>
      <header className="page-header">
        <h1>Задачи на React</h1>
        <p>ПР7 · Данные хранятся до обновления страницы.</p>
      </header>
      <p role="status" aria-live="polite">{notice}</p>
      <TaskStats stats={stats} />
      <div className="workspace">
        <div>
          <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
          <TaskList tasks={visibleTasks} total={stats.total} categories={categories}
            onToggle={id => { setTasks(previous => toggleTask(previous, id)); setNotice('Статус изменён.'); }}
            onEdit={id => { setEditingId(id); setNotice(''); }}
            onDelete={deleteTask} />
        </div>
        <TaskForm key={editingId ?? 'new'} categories={categories} initialTask={editingTask}
          onSave={saveTask} onCancel={() => { setEditingId(null); setNotice('Редактирование отменено.'); }} />
      </div>
    </main>
  );
}
