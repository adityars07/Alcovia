// ============================================================
// Alcovia — Shared Types (Client)
// ============================================================

export interface HLCTimestamp {
  ts: number;
  counter: number;
  nodeId: string;
}

export type OpType =
  | 'SESSION_START'
  | 'SESSION_COMPLETE'
  | 'SESSION_FAIL'
  | 'TASK_STATUS_CHANGE';

export type TaskStatus = 'not_started' | 'in_progress' | 'done';
export type FailReason = 'give_up' | 'app_switch';

export interface Operation {
  opId: string;
  clientId: string;
  studentId: string;
  hlc: HLCTimestamp;
  entityType: 'focus_session' | 'task';
  entityId: string;
  type: OpType;
  data: Record<string, any>;
  serverSeq?: number;
}

export interface FocusSession {
  sessionId: string;
  studentId: string;
  targetDuration: number;
  startedAt: number;
  status: 'active' | 'completed' | 'failed';
  failReason?: FailReason;
  completedAt?: number;
  coinsEarned: number;
}

export interface Task {
  taskId: string;
  subjectId: string;
  chapterId: string;
  title: string;
  status: TaskStatus;
  lastModifiedHlc: HLCTimestamp;
  isDeleted: boolean;
}

export interface StudentStats {
  studentId: string;
  coins: number;
  focusStreak: number;
  todayFocusMinutes: number;
  lastFocusDate: string;
}

export interface SyncRequest {
  clientId: string;
  studentId: string;
  operations: Operation[];
  lastServerSeq: number;
  clientHlc: HLCTimestamp;
}

export interface SyncResponse {
  operations: Operation[];
  serverSeq: number;
  serverHlc: HLCTimestamp;
  stats: StudentStats;
  notifications: NotificationLog[];
}

export interface NotificationLog {
  id: string;
  sessionId: string;
  studentId: string;
  message: string;
  sentAt: number;
  payload: Record<string, any>;
}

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
