import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DailyTask } from '../types';
import {
  deleteDailyTaskById,
  formatDateISO,
  generateId,
  getAllDailyTasks,
  nextMonotonicIso,
  saveDailyTask,
} from '../lib/storage';

export function useDailyTasks(userId: string) {
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const tasksRef = useRef<DailyTask[]>([]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await getAllDailyTasks();
      const filtered = loaded.filter(
        (t) => t.user_id === userId || t.user_id === 'local-challenger'
      );
      tasksRef.current = filtered;
      setTasks(filtered);
    } catch {
      tasksRef.current = [];
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const applySyncedTasks = useCallback((synced: DailyTask[]) => {
    tasksRef.current = synced;
    setTasks(synced);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, DailyTask[]>();
    for (const t of tasks) {
      const list = map.get(t.date) ?? [];
      list.push(t);
      map.set(t.date, list);
    }
    return map;
  }, [tasks]);

  const addTask = useCallback(
    async (date: string, title: string, tag = 'Focus') => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const now = nextMonotonicIso();
      const task: DailyTask = {
        id: generateId(),
        user_id: userId,
        date,
        title: trimmed,
        completed: false,
        tag,
        created_at: now,
        updated_at: now,
      };
      const nextTasks = [...tasksRef.current, task];
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      await saveDailyTask(task).catch(() => undefined);
    },
    [userId]
  );

  const toggleTask = useCallback(async (id: string) => {
    const current = tasksRef.current.find((t) => t.id === id);
    if (!current) return;
    const updated: DailyTask = {
      ...current,
      completed: !current.completed,
      updated_at: nextMonotonicIso(),
    };
    const nextTasks = tasksRef.current.map((t) => (t.id === id ? updated : t));
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    await saveDailyTask(updated).catch(() => undefined);
  }, []);

  const renameTask = useCallback(async (id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const current = tasksRef.current.find((t) => t.id === id);
    if (!current) return;
    const updated: DailyTask = {
      ...current,
      title: trimmed,
      updated_at: nextMonotonicIso(),
    };
    const nextTasks = tasksRef.current.map((t) => (t.id === id ? updated : t));
    tasksRef.current = nextTasks;
    setTasks(nextTasks);
    await saveDailyTask(updated).catch(() => undefined);
  }, []);

  const deleteTask = useCallback(
    async (id: string) => {
      const nextTasks = tasksRef.current.filter((t) => t.id !== id);
      tasksRef.current = nextTasks;
      setTasks(nextTasks);
      await deleteDailyTaskById(id, userId).catch(() => undefined);
    },
    [userId]
  );

  const copyFromPreviousDay = useCallback(
    async (targetDateISO: string) => {
      const [y, m, d] = targetDateISO.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      dt.setDate(dt.getDate() - 1);
      const prevISO = formatDateISO(dt);
      const prevTasks = tasksByDate.get(prevISO) ?? [];
      if (prevTasks.length === 0) return 0;

      const existingTitles = new Set(
        (tasksByDate.get(targetDateISO) ?? []).map((t) => t.title.toLowerCase())
      );
      const toCreate = prevTasks.filter(
        (t) => !existingTitles.has(t.title.toLowerCase())
      );

      for (const src of toCreate) {
        await addTask(targetDateISO, src.title, src.tag);
      }
      return toCreate.length;
    },
    [tasksByDate, addTask]
  );

  return {
    loading,
    tasks,
    tasksByDate,
    reload,
    applySyncedTasks,
    addTask,
    toggleTask,
    renameTask,
    deleteTask,
    copyFromPreviousDay,
  };
}
