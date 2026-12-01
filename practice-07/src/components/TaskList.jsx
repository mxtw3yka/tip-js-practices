import TaskItem from './TaskItem.jsx';

export default function TaskList({ tasks, total, categories, onToggle, onEdit, onDelete }) {
  return (
    <section aria-label="Список задач">
      <h2>Задачи</h2>
      <p>Найдено: {tasks.length}</p>
      {tasks.length === 0
        ? <p>{total === 0 ? 'Список задач пуст. Создайте первую задачу.' : 'Нет задач, подходящих под выбранные фильтры. Измените условия поиска или создайте задачу.'}</p>
        : <ul>{tasks.map(task => (
          <TaskItem key={task.id} task={task}
            categoryName={categories.find(category => category.id === task.categoryId)?.name ?? 'Без категории'}
            onToggle={onToggle} onEdit={onEdit} onDelete={onDelete} />
        ))}</ul>}
    </section>
  );
}
