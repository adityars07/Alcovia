// ============================================================
// Alcovia — Hybrid Logical Clock (Server)
// ============================================================
// HLC combines physical time with a logical counter to provide
// causally-ordered, monotonically-increasing timestamps that
// work even when device clocks disagree.

import { HLCTimestamp } from './types';

export class HLC {
  private ts: number;
  private counter: number;
  private nodeId: string;

  constructor(nodeId: string) {
    this.ts = Date.now();
    this.counter = 0;
    this.nodeId = nodeId;
  }

  /**
   * Generate a new HLC timestamp for a local event.
   * Ensures the timestamp is always >= physical time and monotonically increasing.
   */
  now(): HLCTimestamp {
    const physicalNow = Date.now();
    if (physicalNow > this.ts) {
      this.ts = physicalNow;
      this.counter = 0;
    } else {
      this.counter++;
    }
    return { ts: this.ts, counter: this.counter, nodeId: this.nodeId };
  }

  /**
   * Update the local HLC upon receiving a remote timestamp.
   * Merges the remote clock into the local one, maintaining the
   * invariant that HLC >= max(local, remote, physical).
   */
  receive(remote: HLCTimestamp): HLCTimestamp {
    const physicalNow = Date.now();
    if (physicalNow > this.ts && physicalNow > remote.ts) {
      this.ts = physicalNow;
      this.counter = 0;
    } else if (remote.ts > this.ts) {
      this.ts = remote.ts;
      this.counter = remote.counter + 1;
    } else if (this.ts > remote.ts) {
      this.counter++;
    } else {
      // this.ts === remote.ts
      this.counter = Math.max(this.counter, remote.counter) + 1;
    }
    return { ts: this.ts, counter: this.counter, nodeId: this.nodeId };
  }

  /**
   * Compare two HLC timestamps. Returns:
   *  -1 if a < b
   *   0 if a == b
   *   1 if a > b
   */
  static compare(a: HLCTimestamp, b: HLCTimestamp): number {
    if (a.ts !== b.ts) return a.ts < b.ts ? -1 : 1;
    if (a.counter !== b.counter) return a.counter < b.counter ? -1 : 1;
    if (a.nodeId !== b.nodeId) return a.nodeId < b.nodeId ? -1 : 1;
    return 0;
  }

  /** Get current state for serialization */
  getState(): HLCTimestamp {
    return { ts: this.ts, counter: this.counter, nodeId: this.nodeId };
  }
}
