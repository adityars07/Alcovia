// ============================================================
// Alcovia — App State Manager (React Context)
// ============================================================
// Provides the entire app state + mutation methods to all components.
// Wraps storage, HLC, and sync engine.

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { v4 as uuid } from 'uuid';
import { Storage } from './storage';
import { HLC } from './hlc';
import { SyncEngine, SyncStatus } from './sync';
import { SYLLABUS } from './syllabus';
import {
  Operation,
  FocusSession,
  Task,
  TaskStatus,
  StudentStats,
  NotificationLog,
} from './types';

// ---- Get clientId from URL ----
function getClientId(): string {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    return params.get('clientId') || 'device-A';
  }
  return 'device-A';
}

const STUDENT_ID = 'student-1';

// ---- Context Type ----
interface AppState {
  clientId: string;
  studentId: string;
  isOnline: boolean;
  syncStatus: SyncStatus;
  lastSyncTime: number | null;

  // Focus
  sessions: FocusSession[];
  activeSession: FocusSession | null;
  stats: StudentStats;

  // Syllabus
  tasks: Map<string, Task>;

  // Notifications
  notifications: NotificationLog[];

  // Operations log (for dev panel)
  operations: Operation[];

  // Actions
  startFocusSession: (duration: number) => Promise<string>;
  completeFocusSession: (sessionId: string) => Promise<void>;
  failFocusSession: (sessionId: string, reason: 'give_up' | 'app_switch') => Promise<void>;
  changeTaskStatus: (taskId: string, subjectId: string, chapterId: string, title: string, status: TaskStatus) => Promise<void>;
  setOnline: (online: boolean) => void;
  syncNow: () => Promise<void>;
  refreshState: () => Promise<void>;
  clearData: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
}

const defaultStats: StudentStats = {
  studentId: STUDENT_ID,
  coins: 0,
  focusStreak: 0,
  todayFocusMinutes: 0,
  lastFocusDate: '',
};

const AppContext = createContext<AppState | null>(null);

export function useAppState(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used within AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const clientId = getClientId();
  const storageRef = useRef<Storage | null>(null);
  const hlcRef = useRef<HLC | null>(null);
  const syncRef = useRef<SyncEngine | null>(null);

  const [isInitialized, setIsInitialized] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [tasks, setTasks] = useState<Map<string, Task>>(new Map());
  const [stats, setStats] = useState<StudentStats>(defaultStats);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);

  const activeSession = sessions.find((s) => s.status === 'active') || null;

  // Initialize storage, HLC, and sync engine
  useEffect(() => {
    const init = async () => {
      const storage = new Storage(clientId);
      await storage.init();
      storageRef.current = storage;

      const hlc = new HLC(clientId);
      hlcRef.current = hlc;

      const sync = new SyncEngine(storage, hlc, clientId, STUDENT_ID);
      sync.setOnStatusChange(setSyncStatus);
      sync.setOnSyncComplete(() => {
        setLastSyncTime(Date.now());
        // Refresh state after sync
        refreshStateInternal(storage);
      });
      syncRef.current = sync;

      setIsInitialized(true);

      // Initial state load
      await refreshStateInternal(storage);

      // Try initial sync
      sync.sync().catch(console.error);
    };

    init();
  }, [clientId]);

  const refreshStateInternal = async (storage: Storage) => {
    const { sessions: s, tasks: t, stats: st } = await storage.materializeState(STUDENT_ID);
    setSessions(s);
    setTasks(t);
    setStats(st);
    const ops = await storage.getAllOperations();
    setOperations(ops);
  };

  const refreshState = useCallback(async () => {
    if (storageRef.current) {
      await refreshStateInternal(storageRef.current);
    }
  }, []);

  // ---- Mutation Actions ----

  const addOp = useCallback(async (op: Operation) => {
    if (!storageRef.current) return;
    await storageRef.current.addOperation(op);
    await refreshStateInternal(storageRef.current);
    // Auto-sync if online
    if (syncRef.current?.isOnline) {
      syncRef.current.sync().catch(console.error);
    }
  }, []);

  const startFocusSession = useCallback(async (duration: number): Promise<string> => {
    const hlc = hlcRef.current!;
    const sessionId = uuid();
    const op: Operation = {
      opId: uuid(),
      clientId,
      studentId: STUDENT_ID,
      hlc: hlc.now(),
      entityType: 'focus_session',
      entityId: sessionId,
      type: 'SESSION_START',
      data: {
        targetDuration: duration,
        startedAt: Date.now(),
      },
    };
    await addOp(op);
    return sessionId;
  }, [clientId, addOp]);

  const completeFocusSession = useCallback(async (sessionId: string) => {
    const hlc = hlcRef.current!;
    // Find session to get duration for coins
    const session = sessions.find((s) => s.sessionId === sessionId);
    const duration = session?.targetDuration || 0;
    const coinsEarned = duration * 2;

    const op: Operation = {
      opId: uuid(),
      clientId,
      studentId: STUDENT_ID,
      hlc: hlc.now(),
      entityType: 'focus_session',
      entityId: sessionId,
      type: 'SESSION_COMPLETE',
      data: {
        completedAt: Date.now(),
        targetDuration: duration,
        startedAt: session?.startedAt || Date.now(),
        coinsEarned,
      },
    };
    await addOp(op);
  }, [clientId, addOp, sessions]);

  const failFocusSession = useCallback(async (sessionId: string, reason: 'give_up' | 'app_switch') => {
    const hlc = hlcRef.current!;
    const session = sessions.find((s) => s.sessionId === sessionId);

    const op: Operation = {
      opId: uuid(),
      clientId,
      studentId: STUDENT_ID,
      hlc: hlc.now(),
      entityType: 'focus_session',
      entityId: sessionId,
      type: 'SESSION_FAIL',
      data: {
        reason,
        targetDuration: session?.targetDuration || 0,
        startedAt: session?.startedAt || Date.now(),
      },
    };
    await addOp(op);
  }, [clientId, addOp, sessions]);

  const changeTaskStatus = useCallback(async (
    taskId: string,
    subjectId: string,
    chapterId: string,
    title: string,
    status: TaskStatus
  ) => {
    const hlc = hlcRef.current!;
    const op: Operation = {
      opId: uuid(),
      clientId,
      studentId: STUDENT_ID,
      hlc: hlc.now(),
      entityType: 'task',
      entityId: taskId,
      type: 'TASK_STATUS_CHANGE',
      data: {
        subjectId,
        chapterId,
        title,
        status,
        isDeleted: false,
      },
    };
    await addOp(op);
  }, [clientId, addOp]);

  const setOnlineHandler = useCallback((online: boolean) => {
    setIsOnline(online);
    syncRef.current?.setOnline(online);
  }, []);

  const syncNow = useCallback(async () => {
    await syncRef.current?.sync();
    if (storageRef.current) {
      await refreshStateInternal(storageRef.current);
    }
    const notifs = await syncRef.current?.fetchNotifications();
    if (notifs) setNotifications(notifs);
  }, []);

  const clearData = useCallback(async () => {
    if (storageRef.current) {
      await storageRef.current.clear();
      await refreshStateInternal(storageRef.current);
    }
  }, []);

  const fetchNotificationsHandler = useCallback(async () => {
    const notifs = await syncRef.current?.fetchNotifications();
    if (notifs) setNotifications(notifs);
  }, []);

  if (!isInitialized) {
    return null; // Or a loading spinner
  }

  return (
    <AppContext.Provider
      value={{
        clientId,
        studentId: STUDENT_ID,
        isOnline,
        syncStatus,
        lastSyncTime,
        sessions,
        activeSession,
        stats,
        tasks,
        notifications,
        operations,
        startFocusSession,
        completeFocusSession,
        failFocusSession,
        changeTaskStatus,
        setOnline: setOnlineHandler,
        syncNow,
        refreshState,
        clearData,
        fetchNotifications: fetchNotificationsHandler,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
