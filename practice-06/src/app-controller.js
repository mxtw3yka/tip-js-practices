import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

// Контроллер работает с адаптером представления, не обращаясь к DOM.
export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  const apiMethods = [
    "loadInitialData", "getTasks", "createTask", "updateTask",
    "setTaskCompleted", "deleteTask", "resetDemoData",
  ];
  const viewMethods = [
    "setListState", "setTasks", "setCategories", "setTotal", "setFormTask",
    "showFormErrors", "setMutationPending", "notify",
  ];
  if (apiMethods.some((name) => typeof api?.[name] !== "function")
      || viewMethods.some((name) => typeof view?.[name] !== "function")
      || typeof validateDraft !== "function") {
    throw new TypeError("Контроллеру необходимы API, представление и функция валидации.");
  }

  let tasks = [];
  let categories = null;
  let filters = {};
  let editingId = null;
  let activeLoad = null;
  let loadSequence = 0;
  let mutationPending = false;
  let destroyed = false;

  function stopLoad() {
    loadSequence += 1;
    activeLoad?.abort();
    activeLoad = null;
  }

  async function loadCurrentTasks() {
    if (destroyed) return;
    stopLoad();
    const sequence = loadSequence;
    const controller = new AbortController();
    activeLoad = controller;
    view.setListState("loading");
    try {
      const result = categories === null
        ? await api.loadInitialData(filters, { signal: controller.signal })
        : await api.getTasks(filters, { signal: controller.signal });
      if (destroyed || sequence !== loadSequence || controller.signal.aborted) return;
      if (categories === null) {
        categories = result.categories;
        view.setCategories(categories);
      }
      tasks = result.tasks;
      view.setTasks(tasks, categories);
      view.setTotal(result.meta.total);
      if (editingId !== null && !tasks.some((task) => task.id === editingId)) {
        editingId = null;
        view.setFormTask(null);
        view.showFormErrors({});
      }
      view.setListState(tasks.length ? "ready" : "empty");
    } catch (error) {
      if (destroyed || sequence !== loadSequence || controller.signal.aborted
          || error instanceof ApiError && error.kind === "aborted") return;
      view.setListState("error", messageForError(error));
    } finally {
      if (activeLoad === controller) activeLoad = null;
    }
  }

  async function runMutation(action, successMessage, afterSuccess = () => {}, form = false) {
    if (destroyed || mutationPending) return;
    mutationPending = true;
    view.setMutationPending(true);
    // Снимок, полученный до мутации, не может перезаписать новый список.
    stopLoad();
    try {
      await action();
      if (destroyed) return;
      afterSuccess();
      view.notify(successMessage, "success");
      await loadCurrentTasks();
    } catch (error) {
      if (destroyed) return;
      if (form && error instanceof ApiError && error.kind === "http"
          && error.details && typeof error.details === "object") {
        view.showFormErrors(error.details);
      }
      if (!(error instanceof ApiError && error.kind === "aborted")) {
        view.notify(messageForError(error), "error");
      }
      // Если изменение не состоялось, остаётся последний подтверждённый снимок.
      view.setListState(tasks.length ? "ready" : "empty");
    } finally {
      mutationPending = false;
      if (!destroyed) view.setMutationPending(false);
    }
  }

  function cancelEdit() {
    editingId = null;
    view.setFormTask(null);
    view.showFormErrors({});
  }

  return {
    start(initialFilters = {}) {
      filters = { ...initialFilters };
      return loadCurrentTasks();
    },
    applyFilters(nextFilters = {}) {
      filters = { ...nextFilters };
      return loadCurrentTasks();
    },
    refresh() {
      return loadCurrentTasks();
    },
    async submit(draft) {
      if (destroyed || mutationPending) return;
      const result = validateDraft(draft, categories ?? []);
      view.showFormErrors(result.errors);
      if (!result.valid) return;
      const id = editingId;
      if (id === null) {
        return runMutation(
          () => api.createTask(result.value),
          "Задача создана на сервере.",
          () => cancelEdit(),
          true,
        );
      }
      return runMutation(
        () => api.updateTask(id, result.value),
        "Изменения задачи сохранены.",
        () => cancelEdit(),
        true,
      );
    },
    beginEdit(id) {
      if (destroyed || mutationPending) return;
      const task = tasks.find((item) => item.id === id);
      if (!task) return;
      editingId = task.id;
      view.showFormErrors({});
      view.setFormTask(task);
    },
    cancelEdit,
    toggleTask(id) {
      const task = tasks.find((item) => item.id === id);
      if (!task) return;
      return runMutation(
        () => api.setTaskCompleted(task.id, !task.completed),
        "Статус задачи обновлён.",
      );
    },
    deleteTask(id) {
      const task = tasks.find((item) => item.id === id);
      if (!task) return;
      return runMutation(
        () => api.deleteTask(task.id),
        "Задача удалена.",
        () => { if (editingId === task.id) cancelEdit(); },
      );
    },
    resetData() {
      return runMutation(
        () => api.resetDemoData(),
        "Исходные данные восстановлены на сервере.",
        () => cancelEdit(),
      );
    },
    destroy() {
      destroyed = true;
      stopLoad();
    },
  };
}
