// ============================================================
// Alcovia — In-Memory Store + JSON Persistence (Server)
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import {
  Operation,
  FocusSession,
  Task,
  StudentStats,
  NotificationLog,
  TaskStatus,
  HLCTimestamp,
} from './types';
import { HLC } from './hlc';

const DATA_FILE = path.join(__dirname, '..', 'data', 'store.json');

interface StoreData {
  operations: Operation[];
  nextServerSeq: number;
  rewardedSessionIds: string[];
  notifiedSessionIds: string[];
  notifications: NotificationLog[];
}

export class Store {
  /** All operations, ordered by serverSeq */
  operations: Operation[] = [];
  /** Next server sequence number */
  nextServerSeq: number = 1;
  /** Set of sessionIds for which rewards have been awarded */
  rewardedSessionIds: Set<string> = new Set();
  /** Set of sessionIds for which n8n has been notified */
  notifiedSessionIds: Set<string> = new Set();
  /** All opIds we've seen (for dedup) */
  private seenOpIds: Set<string> = new Set();
  /** Notification log for display in dev panel */
  notifications: NotificationLog[] = [];

  constructor() {
    this.load();
  }

  /**
   * Add operations from a client sync.
   * Deduplicates by opId and assigns server sequence numbers.
   * Returns only the newly added operations.
   */
  addOperations(ops: Operation[]): Operation[] {
    const newOps: Operation[] = [];
    for (const op of ops) {
      if (this.seenOpIds.has(op.opId)) continue; // dedup
      this.seenOpIds.add(op.opId);
      const storedOp = { ...op, serverSeq: this.nextServerSeq++ };
      this.operations.push(storedOp);
      newOps.push(storedOp);
    }
    if (newOps.length > 0) this.save();
    return newOps;
  }

  /**
   * Get all operations with serverSeq > afterSeq
   */
  getOperationsSince(afterSeq: number): Operation[] {
    return this.operations.filter((op) => (op.serverSeq ?? 0) > afterSeq);
  }

  /**
   * Materialize the current state for a student by replaying all operations.
   */
  materializeState(studentId: string): {
    sessions: FocusSession[];
    tasks: Map<string, Task>;
    stats: StudentStats;
  } {
    const sessions = new Map<string, FocusSession>();
    const tasks = new Map<string, Task>();
    const stats: StudentStats = {
      studentId,
      coins: 0,
      focusStreak: 0,
      todayFocusMinutes: 0,
      lastFocusDate: '',
    };

    // Sort ops by HLC for deterministic replay
    const studentOps = this.operations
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
          const session = sessions.get(op.entityId);
          if (session) {
            session.status = 'completed';
            session.completedAt = op.data.completedAt;
            session.coinsEarned = op.data.coinsEarned || 0;
          } else {
            // Session start might not have synced yet; create from complete data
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
          const session2 = sessions.get(op.entityId);
          if (session2) {
            session2.status = 'failed';
            session2.failReason = op.data.reason;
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
          const existing = tasks.get(op.entityId);
          // LWW by HLC: only apply if this op is newer
          if (!existing || HLC.compare(op.hlc, existing.lastModifiedHlc) > 0) {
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

    // Calculate stats from completed sessions
    const today = new Date().toISOString().split('T')[0];
    const completedSessions = Array.from(sessions.values()).filter(
      (s) => s.status === 'completed'
    );

    // Coins: sum of all completed session coins
    stats.coins = completedSessions.reduce((sum, s) => sum + s.coinsEarned, 0);

    // Today's focus minutes
    stats.todayFocusMinutes = completedSessions
      .filter((s) => {
        const sessionDate = new Date(s.completedAt || s.startedAt)
          .toISOString()
          .split('T')[0];
        return sessionDate === today;
      })
      .reduce((sum, s) => sum + s.targetDuration, 0);

    // Streak: count consecutive days with at least one completed session
    const sessionDates = new Set(
      completedSessions.map((s) => {
        return new Date(s.completedAt || s.startedAt)
          .toISOString()
          .split('T')[0];
      })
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

  /** Check if a session has already been rewarded */
  isSessionRewarded(sessionId: string): boolean {
    return this.rewardedSessionIds.has(sessionId);
  }

  /** Mark a session as rewarded */
  markSessionRewarded(sessionId: string): void {
    this.rewardedSessionIds.add(sessionId);
    this.save();
  }

  /** Check if a session has already been notified via n8n */
  isSessionNotified(sessionId: string): boolean {
    return this.notifiedSessionIds.has(sessionId);
  }

  /** Mark a session as notified */
  markSessionNotified(sessionId: string): void {
    this.notifiedSessionIds.add(sessionId);
    this.save();
  }

  /** Add a notification log entry */
  addNotification(notification: NotificationLog): void {
    this.notifications.push(notification);
    this.save();
  }

  /** Persist state to JSON file */
  private save(): void {
    const data: StoreData = {
      operations: this.operations,
      nextServerSeq: this.nextServerSeq,
      rewardedSessionIds: Array.from(this.rewardedSessionIds),
      notifiedSessionIds: Array.from(this.notifiedSessionIds),
      notifications: this.notifications,
    };
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  }

  /** Load state from JSON file */
  private load(): void {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const data: StoreData = JSON.parse(raw);
        this.operations = data.operations || [];
        this.nextServerSeq = data.nextServerSeq || 1;
        this.rewardedSessionIds = new Set(data.rewardedSessionIds || []);
        this.notifiedSessionIds = new Set(data.notifiedSessionIds || []);
        this.notifications = data.notifications || [];
        // Rebuild seenOpIds
        for (const op of this.operations) {
          this.seenOpIds.add(op.opId);
        }
        console.log(
          `[Store] Loaded ${this.operations.length} operations from disk`
        );
      }
    } catch (err) {
      console.error('[Store] Failed to load data file, starting fresh:', err);
    }
  }

  /** Reset all data (for testing) */
  reset(): void {
    this.operations = [];
    this.nextServerSeq = 1;
    this.rewardedSessionIds = new Set();
    this.notifiedSessionIds = new Set();
    this.seenOpIds = new Set();
    this.notifications = [];
    this.save();
  }
}
