const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

function textElement(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  return element;
}

function actionButton(action, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;
  button.append(textElement("span", "action-label", label));
  return button;
}

export function createTaskElement(task, category) {
  const item = document.createElement("li");
  item.className = `task-card${task.completed ? " is-completed" : ""}`;
  item.dataset.taskId = String(task.id);

  const heading = textElement("h3", "task-title", task.title);
  const meta = document.createElement("div");
  meta.className = "task-meta";
  meta.append(
    textElement("span", "task-status", task.completed ? "Выполнена" : "В работе"),
    textElement("span", "task-priority", PRIORITY_LABELS[task.priority] ?? task.priority),
    textElement("span", "task-category", category?.name ?? "Категория не найдена"),
  );

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const toggle = actionButton("toggle", task.completed ? "Вернуть в работу" : "Завершить");
  toggle.setAttribute("aria-pressed", String(task.completed));
  actions.append(toggle, actionButton("edit", "Изменить"), actionButton("delete", "Удалить"));
  item.append(heading, meta, actions);
  return item;
}

export function renderTaskList(list, tasks, categories) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  list.replaceChildren(...tasks.map((task) => createTaskElement(task, byId.get(task.categoryId))));
}
