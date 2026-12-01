const priorityNames = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  return (
    <li>
      <div className="task-heading"><strong>{task.title}</strong><span>{task.completed ? 'Выполнена' : 'В работе'}</span></div>
      <p>Приоритет: {priorityNames[task.priority]} · Категория: {categoryName}</p>
      <div className="actions">
        <button type="button" onClick={() => onToggle(task.id)}>{task.completed ? 'Вернуть в работу' : 'Завершить'}</button>
        <button type="button" onClick={() => onEdit(task.id)}>Редактировать</button>
        <button type="button" onClick={() => onDelete(task.id)}>Удалить</button>
      </div>
    </li>
  );
}
