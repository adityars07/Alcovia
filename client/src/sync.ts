// ============================================================
// Alcovia — Sync Engine (Client)
// ============================================================
// Handles push/pull of operations to/from the server.
// Respects the online/offline toggle.

import { Storage } from './storage';
import { HLC } from './hlc';
import { SyncRequest, SyncResponse, Operation, NotificationLog, StudentStats } from './types';

const SERVER_URL =
  typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '' // relative URL — same origin on Vercel
    : 'http://localhost:3001';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

export class SyncEngine {
  private storage: Storage;
  private hlc: HLC;
  private clientId: string;
  private studentId: string;
  private _isOnline: boolean = true;
  private _status: SyncStatus = 'idle';
  private _lastSyncTime: number | null = null;
  private _notifications: NotificationLog[] = [];
  private _serverStats: StudentStats | null = null;
  private onStatusChange?: (status: SyncStatus) => void;
  private onSyncComplete?: () => void;

  constructor(
    storage: Storage,
    hlc: HLC,
    clientId: string,
    studentId: string
  ) {
    this.storage = storage;
    this.hlc = hlc;
    this.clientId = clientId;
    this.studentId = studentId;
  }

  get isOnline(): boolean {
    return this._isOnline;
  }

  get status(): SyncStatus {
    return this._status;
  }

  get lastSyncTime(): number | null {
    return this._lastSyncTime;
  }

  get notifications(): NotificationLog[] {
    return this._notifications;
  }

  get serverStats(): StudentStats | null {
    return this._serverStats;
  }

  setOnStatusChange(cb: (status: SyncStatus) => void): void {
    this.onStatusChange = cb;
  }

  setOnSyncComplete(cb: () => void): void {
    this.onSyncComplete = cb;
  }

  private setStatus(status: SyncStatus): void {
    this._status = status;
    this.onStatusChange?.(status);
  }

  /** Toggle online/offline mode */
  setOnline(online: boolean): void {
    this._isOnline = online;
    if (online) {
      this.setStatus('idle');
      // Auto-sync when coming back online
      this.sync().catch(console.error);
    } else {
      this.setStatus('offline');
    }
  }

  /**
   * Full sync cycle: push local ops, pull remote ops
   */
  async sync(): Promise<SyncResponse | null> {
    if (!this._isOnline) {
      console.log(`[Sync:${this.clientId}] Offline, skipping sync`);
      return null;
    }

    this.setStatus('syncing');

    try {
      // 1. Get unsynced operations
      const unsyncedOps = await this.storage.getUnsyncedOperations();
      const lastServerSeq = await this.storage.getLastServerSeq();

      console.log(
        `[Sync:${this.clientId}] Pushing ${unsyncedOps.length} ops, lastSeq: ${lastServerSeq}`
      );

      // 2. Build sync request
      const request: SyncRequest = {
        clientId: this.clientId,
        studentId: this.studentId,
        operations: unsyncedOps,
        lastServerSeq,
        clientHlc: this.hlc.getState(),
      };

      // 3. Send to server
      const resp = await fetch(`${SERVER_URL}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });

      if (!resp.ok) {
        throw new Error(`Sync failed: ${resp.status}`);
      }

      const response: SyncResponse = await resp.json();

      // 4. Update local HLC from server
      this.hlc.receive(response.serverHlc);

      // 5. Store new operations from server
      if (response.operations.length > 0) {
        const added = await this.storage.addOperations(response.operations);
        console.log(
          `[Sync:${this.clientId}] Received ${response.operations.length} ops, added ${added} new`
        );
      }

      // 6. Mark our ops as synced (server assigned serverSeq to them)
      // We find them by matching in the full server op log
      // Actually, we just need to update lastServerSeq
      await this.storage.setLastServerSeq(response.serverSeq);

      // Mark pushed ops as synced (give them a serverSeq so they won't be pushed again)
      if (unsyncedOps.length > 0) {
        const seqMap = new Map<string, number>();
        for (const op of unsyncedOps) {
          seqMap.set(op.opId, response.serverSeq); // approximate
        }
        await this.storage.markOperationsSynced(
          unsyncedOps.map((o) => o.opId),
          seqMap
        );
      }

      // 7. Store notifications and stats
      this._notifications = response.notifications;
      this._serverStats = response.stats;
      this._lastSyncTime = Date.now();

      this.setStatus('idle');
      this.onSyncComplete?.();

      console.log(
        `[Sync:${this.clientId}] Sync complete — serverSeq: ${response.serverSeq}`
      );

      return response;
    } catch (err) {
      console.error(`[Sync:${this.clientId}] Sync error:`, err);
      this.setStatus('error');
      return null;
    }
  }

  /** Fetch notifications from server (for dev panel) */
  async fetchNotifications(): Promise<NotificationLog[]> {
    if (!this._isOnline) return this._notifications;
    try {
      const resp = await fetch(`${SERVER_URL}/api/notifications`);
      if (resp.ok) {
        this._notifications = await resp.json();
      }
    } catch {
      // ignore
    }
    return this._notifications;
  }
}
