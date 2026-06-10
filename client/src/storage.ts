// ============================================================
// Alcovia — IndexedDB Storage Layer (Client)
// ============================================================
// Each client gets its own database (namespaced by clientId)
// so two browser tabs behave like two separate devices.

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Operation, FocusSession, Task, StudentStats, HLCTimestamp, TaskStatus } from './types';
import { HLC } from './hlc';
import { SYLLABUS } from './syllabus';

interface AlcoviaDB extends DBSchema {
  operations: {
    key: string; // opId
    value: Operation;
    indexes: {
      'by-serverSeq': number;
      'by-entityId': string;
    };
  };
  syncMeta: {
    key: string;
    value: { key: string; value: any };
  };
}

export class Storage {
  private db: IDBPDatabase<AlcoviaDB> | null = null;
  private clientId: string;
  private dbName: string;

  constructor(clientId: string) {
    this.clientId = clientId;
    this.dbName = `alcovia-${clientId}`;
  }

  async init(): Promise<void> {
    this.db = await openDB<AlcoviaDB>(this.dbName, 1, {
      upgrade(db) {
        // Operations store
        const opStore = db.createObjectStore('operations', { keyPath: 'opId' });
        opStore.createIndex('by-serverSeq', 'serverSeq');
        opStore.createIndex('by-entityId', 'entityId');

        // Sync metadata store
        db.createObjectStore('syncMeta', { keyPath: 'key' });
      },
    });
  }

  private getDb(): IDBPDatabase<AlcoviaDB> {
    if (!this.db) throw new Error('Storage not initialized');
    return this.db;
  }

  // ---- Operations ----

  async addOperation(op: Operation): Promise<void> {
    const db = this.getDb();
    await db.put('operations', op);
  }

  async addOperations(ops: Operation[]): Promise<number> {
    const db = this.getDb();
    const tx = db.transaction('operations', 'readwrite');
    let added = 0;
    for (const op of ops) {
      const existing = await tx.store.get(op.opId);
      if (!existing) {
        await tx.store.put(op);
        added++;
      }
    }
    await tx.done;
    return added;
  }

  async getAllOperations(): Promise<Operation[]> {
    const db = this.getDb();
    return db.getAll('operations');
  }

  async getUnsyncedOperations(): Promise<Operation[]> {
    const db = this.getDb();
    const all = await db.getAll('operations');
    // Unsynced = no serverSeq assigned
    return all.filter((op) => op.serverSeq === undefined || op.serverSeq === null);
  }

  async markOperationsSynced(opIds: string[], serverSeqs: Map<string, number>): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction('operations', 'readwrite');
    for (const opId of opIds) {
      const op = await tx.store.get(opId);
      if (op) {
        op.serverSeq = serverSeqs.get(opId) || -1;
        await tx.store.put(op);
      }
    }
    await tx.done;
  }

  // ---- Sync Meta ----

  async getLastServerSeq(): Promise<number> {
    const db = this.getDb();
    const meta = await db.get('syncMeta', 'lastServerSeq');
    return meta?.value ?? 0;
  }

  async setLastServerSeq(seq: number): Promise<void> {
    const db = this.getDb();
    await db.put('syncMeta', { key: 'lastServerSeq', value: seq });
  }

  // ---- State Materialization ----

  async materializeState(studentId: string): Promise<{
    sessions: FocusSession[];
    tasks: Map<string, Task>;
    stats: StudentStats;
  }> {
    const allOps = await this.getAllOperations();

    const sessions = new Map<string, FocusSession>();
    const tasks = new Map<string, Task>();
    const stats: StudentStats = {
      studentId,
      coins: 0,
      focusStreak: 0,
      todayFocusMinutes: 0,
      lastFocusDate: '',
    };

    // Sort by HLC for deterministic replay
    const studentOps = allOps
      .filter((op) => op.studentId === studentId)
      .sort((a, b) => HLC.compare(a.hlc, b.hlc));

    for (const op of studentOps) {
      switch (op.type) {
        case 'SESSION_START': {
          sessions.set(op.entityId, {
            sessionId: op.entityId,
            studentId: op.studentId,
            targetDuration: op.data.targetDuration,
            startedAt: op.data.startedAt,
            status: 'active',
            coinsEarned: 0,
          });
          break;
        }
        case 'SESSION_COMPLETE': {
          const existing = sessions.get(op.entityId);
          if (existing) {
            existing.status = 'completed';
            existing.completedAt = op.data.completedAt;
            existing.coinsEarned = op.data.coinsEarned || 0;
          } else {
            sessions.set(op.entityId, {
              sessionId: op.entityId,
              studentId: op.studentId,
              targetDuration: op.data.targetDuration || 0,
              startedAt: op.data.startedAt || 0,
              status: 'completed',
              completedAt: op.data.completedAt,
              coinsEarned: op.data.coinsEarned || 0,
            });
          }
          break;
        }
        case 'SESSION_FAIL': {
          const existing2 = sessions.get(op.entityId);
          if (existing2) {
            existing2.status = 'failed';
            existing2.failReason = op.data.reason;
          } else {
            sessions.set(op.entityId, {
              sessionId: op.entityId,
              studentId: op.studentId,
              targetDuration: op.data.targetDuration || 0,
              startedAt: op.data.startedAt || 0,
              status: 'failed',
              failReason: op.data.reason,
              coinsEarned: 0,
            });
          }
          break;
        }
        case 'TASK_STATUS_CHANGE': {
          const existingTask = tasks.get(op.entityId);
          if (!existingTask || HLC.compare(op.hlc, existingTask.lastModifiedHlc) > 0) {
            tasks.set(op.entityId, {
              taskId: op.entityId,
              subjectId: op.data.subjectId,
              chapterId: op.data.chapterId,
              title: op.data.title,
              status: op.data.status as TaskStatus,
              lastModifiedHlc: op.hlc,
              isDeleted: op.data.isDeleted || false,
            });
          }
          break;
        }
      }
    }

    // Calculate stats
    const today = new Date().toISOString().split('T')[0];
    const completedSessions = Array.from(sessions.values()).filter(
      (s) => s.status === 'completed'
    );

    stats.coins = completedSessions.reduce((sum, s) => sum + s.coinsEarned, 0);

    stats.todayFocusMinutes = completedSessions
      .filter((s) => {
        const d = new Date(s.completedAt || s.startedAt).toISOString().split('T')[0];
        return d === today;
      })
      .reduce((sum, s) => sum + s.targetDuration, 0);

    const sessionDates = new Set(
      completedSessions.map((s) =>
        new Date(s.completedAt || s.startedAt).toISOString().split('T')[0]
      )
    );
    const sortedDates = Array.from(sessionDates).sort().reverse();
    let streak = 0;
    let checkDate = new Date(today);
    for (const dateStr of sortedDates) {
      const checkStr = checkDate.toISOString().split('T')[0];
      if (dateStr === checkStr) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (dateStr < checkStr) {
        break;
      }
    }
    stats.focusStreak = streak;
    stats.lastFocusDate = sortedDates[0] || '';

    return { sessions: Array.from(sessions.values()), tasks, stats };
  }

  /** Clear all data (for testing) */
  async clear(): Promise<void> {
    const db = this.getDb();
    await db.clear('operations');
    await db.clear('syncMeta');
  }
}
