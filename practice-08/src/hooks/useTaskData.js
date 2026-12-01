import { useEffect, useRef, useState } from 'react';

export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState({ tasks: [], categories: [], meta: { total: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const mounted = useRef(false);
  const mutation = useRef(null);
  const { q, completed, priority, categoryId } = filters;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      mutation.current?.abort();
      mutation.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    async function load() {
      try {
        const result = await api.loadInitialData({ q, completed, priority, categoryId }, { signal: controller.signal });
        if (active && !controller.signal.aborted) {
          setSnapshot(result);
          setStatus('ready');
        }
      } catch (reason) {
        if (active && !controller.signal.aborted) {
          setError(reason);
          setStatus('error');
        }
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, q, completed, priority, categoryId, revision]);

  function refresh() {
    if (mounted.current) setRevision(previous => previous + 1);
  }

  async function mutate(operation) {
    if (!mounted.current || mutation.current) return false;
    const controller = new AbortController();
    mutation.current = controller;
    setPending(true);
    setMutationError(null);
    try {
      await operation(controller.signal);
      if (!mounted.current || controller.signal.aborted) return false;
      refresh();
      return true;
    } catch (reason) {
      if (mounted.current && !controller.signal.aborted) setMutationError(reason);
      return false;
    } finally {
      if (mutation.current === controller) {
        mutation.current = null;
        if (mounted.current) setPending(false);
      }
    }
  }

  return {
    snapshot, status, error, mutationError, pending, refresh,
    saveTask: (id, value) => mutate(signal => id == null
      ? api.createTask(value, { signal })
      : api.updateTask(id, value, { signal })),
    toggleTask: task => mutate(signal => api.setTaskCompleted(task.id, !task.completed, { signal })),
    deleteTask: id => mutate(signal => api.deleteTask(id, { signal })),
    resetData: () => mutate(signal => api.resetDemoData({ signal })),
  };
}
