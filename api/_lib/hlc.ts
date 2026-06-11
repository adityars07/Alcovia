// ============================================================
// Alcovia — Hybrid Logical Clock (Vercel Serverless)
// ============================================================

import { HLCTimestamp } from './types';

/**
 * Hybrid Logical Clock for ordering operations across devices.
 * Combines physical time with a logical counter to guarantee
 * unique, monotonically increasing timestamps.
 */
export class HLC {
  private ts: number;
  private counter: number;
  private nodeId: string;

  constructor(nodeId: string) {
    this.ts = Date.now();
    this.counter = 0;
    this.nodeId = nodeId;
  }

  /** Generate a new timestamp */
  now(): HLCTimestamp {
    const physicalTime = Date.now();
    if (physicalTime > this.ts) {
      this.ts = physicalTime;
      this.counter = 0;
    } else {
      this.counter++;
    }
    return { ts: this.ts, counter: this.counter, nodeId: this.nodeId };
  }

  /** Receive a timestamp from another node */
  receive(remote: HLCTimestamp): HLCTimestamp {
    const physicalTime = Date.now();
    if (physicalTime > this.ts && physicalTime > remote.ts) {
      this.ts = physicalTime;
      this.counter = 0;
    } else if (remote.ts > this.ts) {
      this.ts = remote.ts;
      this.counter = remote.counter + 1;
    } else if (this.ts > remote.ts) {
      this.counter++;
    } else {
      // Equal ts
      this.counter = Math.max(this.counter, remote.counter) + 1;
    }
    return { ts: this.ts, counter: this.counter, nodeId: this.nodeId };
  }

  /** Get current HLC state */
  getState(): HLCTimestamp {
    return { ts: this.ts, counter: this.counter, nodeId: this.nodeId };
  }

  /** Compare two HLC timestamps. Returns negative if a < b, positive if a > b, 0 if equal */
  static compare(a: HLCTimestamp, b: HLCTimestamp): number {
    if (a.ts !== b.ts) return a.ts - b.ts;
    if (a.counter !== b.counter) return a.counter - b.counter;
    return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
  }
}
