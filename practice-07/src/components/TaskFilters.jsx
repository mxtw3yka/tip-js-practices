export default function TaskFilters({ filters, categories, onChange }) {
  const change = event => onChange({ ...filters, [event.target.name]: event.target.value });
  return (
    <section aria-label="Фильтры">
      <h2>Найти задачу</h2>
      <div className="fields">
        <label htmlFor="filter-q">Поиск по названию</label>
        <input id="filter-q" name="q" type="search" value={filters.q} onChange={change} />
        <div className="status-filter" role="group" aria-label="Фильтр по статусу">
          <span>Статус</span>
          <div>
            {[['', 'Все'], ['false', 'В работе'], ['true', 'Завершенные']].map(([value, label]) => (
              <button key={value} type="button" className={filters.completed === value ? 'is-active' : ''}
                aria-pressed={filters.completed === value}
                onClick={() => onChange({ ...filters, completed: value })}>{label}</button>
            ))}
          </div>
        </div>
        <label htmlFor="filter-priority">Приоритет</label>
        <select id="filter-priority" name="priority" value={filters.priority} onChange={change}>
          <option value="">Любой</option><option value="low">Низкий</option><option value="medium">Средний</option><option value="high">Высокий</option>
        </select>
        <label htmlFor="filter-category">Категория</label>
        <select id="filter-category" name="categoryId" value={filters.categoryId} onChange={change}>
          <option value="">Любая</option>
          {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </div>
      <button type="button" onClick={() => onChange({ q: '', completed: '', priority: '', categoryId: '' })}>Сбросить фильтры</button>
    </section>
  );
}
