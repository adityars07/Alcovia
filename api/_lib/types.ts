// ============================================================
// Alcovia — Shared Types (Vercel Serverless)
// ============================================================

/** Hybrid Logical Clock timestamp */
export interface HLCTimestamp {
  /** Physical time in milliseconds */
  ts: number;
  /** Logical counter */
  counter: number;
  /** Node/client identifier */
  nodeId: string;
}

/** Operation types for the event log */
export type OpType =
  | 'SESSION_START'
  | 'SESSION_COMPLETE'
  | 'SESSION_FAIL'
  | 'TASK_STATUS_CHANGE';

/** Task status enum */
export type TaskStatus = 'not_started' | 'in_progress' | 'done';

/** Focus session failure reason */
export type FailReason = 'give_up' | 'app_switch';

/** A single operation in the event log */
export interface Operation {
  opId: string;           // UUID — globally unique
  clientId: string;       // Which device generated this
  studentId: string;      // Which student account
  hlc: HLCTimestamp;      // When this op was created (HLC)
  entityType: 'focus_session' | 'task';
  entityId: string;       // UUID of the entity
  type: OpType;
  data: Record<string, any>;
  serverSeq?: number;     // Assigned by server on receipt
}

/** Focus session state (materialized from ops) */
export interface FocusSession {
  sessionId: string;
  studentId: string;
  targetDuration: number;  // in minutes
  startedAt: number;       // timestamp ms
  status: 'active' | 'completed' | 'failed';
  failReason?: FailReason;
  completedAt?: number;
  coinsEarned: number;
}

/** Task state (materialized from ops) */
export interface Task {
  taskId: string;
  subjectId: string;
  chapterId: string;
  title: string;
  status: TaskStatus;
  lastModifiedHlc: HLCTimestamp;
  isDeleted: boolean;
}

/** Student aggregate stats */
export interface StudentStats {
  studentId: string;
  coins: number;
  focusStreak: number;
  todayFocusMinutes: number;
  lastFocusDate: string;  // ISO date string YYYY-MM-DD
}

/** Sync request from client */
export interface SyncRequest {
  clientId: string;
  studentId: string;
  operations: Operation[];
  lastServerSeq: number;  // Client's last known server sequence
  clientHlc: HLCTimestamp;
}

/** Sync response to client */
export interface SyncResponse {
  operations: Operation[];
  serverSeq: number;       // Latest server sequence
  serverHlc: HLCTimestamp;
  stats: StudentStats;
  notifications: NotificationLog[];
}

/** Notification log entry */
export interface NotificationLog {
  id: string;
  sessionId: string;
  studentId: string;
  message: string;
  sentAt: number;
  payload: Record<string, any>;
}

/** Syllabus structure */
export interface Subject {
  subjectId: string;
  name: string;
  chapters: Chapter[];
}

export interface Chapter {
  chapterId: string;
  name: string;
  tasks: TaskDefinition[];
}

export interface TaskDefinition {
  taskId: string;
  title: string;
}
