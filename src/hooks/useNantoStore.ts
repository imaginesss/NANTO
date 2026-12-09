import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GOAL_PRESETS,
  LocalProfile,
  NantoData,
  PROJECT_TYPES,
  Project,
  STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '../types/nanto';
import {
  allWordCount,
  computeStreak,
  createEmptyData,
  normalizeNantoData,
} from '../lib/nantoUtils';

function loadInitialData(): { data: NantoData; storageOk: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: createEmptyData(), storageOk: true };
    return { data: normalizeNantoData(JSON.parse(raw)), storageOk: true };
  } catch {
    return { data: createEmptyData(), storageOk: false };
  }
}

function loadInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function useNantoStore() {
  const initial = useMemo(() => loadInitialData(), []);
  const [data, setData] = useState<NantoData>(initial.data);
  const [storageOk] = useState<boolean>(initial.storageOk);
  const [saveStatus, setSaveStatus] = useState<string>(
    initial.storageOk ? 'Guardado local' : 'No se pudo leer almacenamiento local'
  );
  const [theme, setTheme] = useState<'dark' | 'light'>(loadInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#FAF8FF');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota errors on theme preference
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const persist = useCallback(
    (next: NantoData) => {
      const todayKey = new Date().toDateString();
      const stamped: NantoData = { ...next };
      if (stamped.day !== todayKey) {
        stamped.day = todayKey;
        stamped.base = allWordCount(stamped);
      }
      const todayWords = Math.max(0, allWordCount(stamped) - (stamped.base ?? 0));
      if (todayWords > 0) {
        const days = stamped.days ? [...stamped.days] : [];
        if (!days.includes(todayKey)) {
          days.push(todayKey);
          stamped.days = days;
        }
      }
      try {
        if (!storageOk) throw new Error('storage disabled');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
        setSaveStatus('Guardado');
      } catch {
        setSaveStatus('No se pudo guardar: exporta un respaldo');
      }
      return stamped;
    },
    [storageOk]
  );

  const updateData = useCallback(
    (updater: (prev: NantoData) => NantoData) => {
      setData((prev) => {
        const draft = updater(prev);
        return persist(draft);
      });
    },
    [persist]
  );

  const createProject = useCallback(
    (title?: string, kind?: string): number => {
      const safeTitle =
        typeof title === 'string' && title.trim()
          ? title.trim().slice(0, 120)
          : 'Sin título';
      const safeKind =
        typeof kind === 'string' &&
        (PROJECT_TYPES as readonly string[]).includes(kind)
          ? kind
          : 'Novela';
      const now = new Date().toISOString();
      let newIndex = 0;

      updateData((prev) => {
        const newProject: Project = {
          t: safeTitle,
          k: safeKind,
          u: 'Canon',
          f: 'Historia larga',
          st: 'En progreso',
          c: [{ t: 'Capítulo 1', x: '', b: [{ t: '' }], pins: [], s: 'Borrador' }],
          gl: [],
          links: [],
          w: {},
          createdAt: now,
          updatedAt: now,
        };
        const nextProjects = [...prev.p, newProject];
        newIndex = nextProjects.length - 1;
        return {
          ...prev,
          p: nextProjects,
          cur: newIndex,
          ch: 0,
        };
      });

      return newIndex;
    },
    [updateData]
  );

  const deleteProject = useCallback(
    (index: number) => {
      updateData((prev) => {
        const nextProjects = prev.p.filter((_, i) => i !== index);
        const nextCur =
          nextProjects.length === 0
            ? 0
            : Math.min(prev.cur, nextProjects.length - 1);
        const nextCh =
          nextProjects.length === 0
            ? 0
            : Math.min(prev.ch, nextProjects[nextCur].c.length - 1);
        return {
          ...prev,
          p: nextProjects,
          cur: nextCur,
          ch: nextCh,
        };
      });
    },
    [updateData]
  );

  const openProject = useCallback(
    (projectIndex: number, chapterIndex = 0) => {
      updateData((prev) => {
        if (!prev.p[projectIndex]) return prev;
        const clampedCh = Math.max(
          0,
          Math.min(chapterIndex, prev.p[projectIndex].c.length - 1)
        );
        return {
          ...prev,
          cur: projectIndex,
          ch: clampedCh,
        };
      });
    },
    [updateData]
  );

  const cycleGoal = useCallback(() => {
    updateData((prev) => {
      const current = prev.goal || 500;
      const idx = GOAL_PRESETS.indexOf(current as (typeof GOAL_PRESETS)[number]);
      const next = GOAL_PRESETS[(idx + 1) % GOAL_PRESETS.length];
      return { ...prev, goal: next };
    });
  }, [updateData]);

  const setGoal = useCallback(
    (goal: number) => {
      updateData((prev) => ({
        ...prev,
        goal: Math.max(50, Math.min(20000, Math.round(goal) || 500)),
      }));
    },
    [updateData]
  );

  const updateProfile = useCallback(
    (profile: LocalProfile) => {
      updateData((prev) => ({ ...prev, profile }));
    },
    [updateData]
  );

  const replaceAllData = useCallback(
    (next: NantoData) => {
      const normalized = normalizeNantoData(next);
      setData(persist(normalized));
    },
    [persist]
  );

  const resetAllData = useCallback(() => {
    const empty = createEmptyData();
    setData(persist(empty));
  }, [persist]);

  const totalWords = useMemo(() => allWordCount(data), [data]);
  const todayWords = useMemo(
    () => Math.max(0, totalWords - (data.base ?? totalWords)),
    [totalWords, data.base]
  );
  const streakDays = useMemo(() => computeStreak(data.days), [data.days]);
  const currentProject = data.p[data.cur] ?? null;
  const currentChapter = currentProject?.c[data.ch] ?? null;

  return {
    data,
    theme,
    setTheme,
    toggleTheme,
    saveStatus,
    totalWords,
    todayWords,
    streakDays,
    currentProject,
    currentChapter,
    updateData,
    createProject,
    deleteProject,
    openProject,
    cycleGoal,
    setGoal,
    updateProfile,
    replaceAllData,
    resetAllData,
  };
}
