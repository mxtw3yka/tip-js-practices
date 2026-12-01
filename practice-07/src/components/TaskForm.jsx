import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const emptyDraft = () => ({ title: '', priority: 'medium', categoryId: String(categories[0]?.id ?? '') });
  const [draft, setDraft] = useState(() => initialTask
    ? { title: initialTask.title, priority: initialTask.priority, categoryId: String(initialTask.categoryId) }
    : emptyDraft());
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const change = event => {
    const { name, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
    setMessage('');
  };

  function submit(event) {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    if (!result.valid) {
      setMessage('');
      return;
    }
    if (!onSave(result.value)) {
      setMessage('Задача больше не доступна для сохранения.');
      return;
    }
    setMessage(initialTask ? 'Задача сохранена.' : 'Задача создана.');
    if (!initialTask) setDraft(emptyDraft());
  }

  return (
    <section aria-label="Форма задачи" className="form-panel">
      <h2>{initialTask ? 'Редактировать задачу' : 'Создать задачу'}</h2>
      <form noValidate onSubmit={submit}>
        <div className="fields">
          <label htmlFor="task-title">Название</label>
          <input id="task-title" name="title" value={draft.title} onChange={change}
            aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'task-title-error' : undefined} />
          {errors.title && <p className="error" id="task-title-error">{errors.title}</p>}
          <label htmlFor="task-priority">Приоритет</label>
          <select id="task-priority" name="priority" value={draft.priority} onChange={change}
            aria-invalid={Boolean(errors.priority)} aria-describedby={errors.priority ? 'task-priority-error' : undefined}>
            <option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option>
          </select>
          {errors.priority && <p className="error" id="task-priority-error">{errors.priority}</p>}
          <label htmlFor="task-category">Категория</label>
          <select id="task-category" name="categoryId" value={draft.categoryId} onChange={change}
            aria-invalid={Boolean(errors.categoryId)} aria-describedby={errors.categoryId ? 'task-category-error' : undefined}>
            <option value="">Выберите категорию</option>
            {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          {errors.categoryId && <p className="error" id="task-category-error">{errors.categoryId}</p>}
        </div>
        <button type="submit">{initialTask ? 'Сохранить изменения' : 'Создать задачу'}</button>
        {initialTask && <button type="button" onClick={onCancel}>Отменить</button>}
        {message && <p role={message.includes('не доступна') ? 'alert' : 'status'}>{message}</p>}
      </form>
    </section>
  );
}
