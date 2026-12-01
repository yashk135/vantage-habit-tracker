import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DailyTask } from '../types';
import {
  deleteDailyTaskById,
  formatDateISO,
  generateId,
  getAllDailyTasks,
  saveDailyTask,
} from '../lib/storage';

export function useDailyTasks(userId: string) {
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<DailyTask[]>([]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await getAllDailyTasks();
      setTasks(
        loaded.filter(
          (t) => t.user_id === userId || t.user_id === 'local-challenger'
        )
      );
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const applySyncedTasks = useCallback((synced: DailyTask[]) => {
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
      const now = new Date().toISOString();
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
      setTasks((prev) => [...prev, task]);
      await saveDailyTask(task).catch(() => undefined);
    },
    [userId]
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const current = tasks.find((t) => t.id === id);
      if (!current) return;
      const updated: DailyTask = {
        ...current,
        completed: !current.completed,
        updated_at: new Date().toISOString(),
      };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      await saveDailyTask(updated).catch(() => undefined);
    },
    [tasks]
  );

  const renameTask = useCallback(
    async (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const current = tasks.find((t) => t.id === id);
      if (!current) return;
      const updated: DailyTask = {
        ...current,
        title: trimmed,
        updated_at: new Date().toISOString(),
      };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      await saveDailyTask(updated).catch(() => undefined);
    },
    [tasks]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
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
