// ============================================================
// Alcovia — Idempotent Rewards Logic (Server)
// ============================================================

import { Store } from './store';
import { Operation, StudentStats } from './types';

/**
 * Process newly synced operations for reward-worthy events.
 * Ensures each successful session is rewarded exactly once.
 *
 * Returns list of sessionIds that were newly rewarded.
 */
export function processRewards(
  store: Store,
  newOps: Operation[],
  studentId: string
): string[] {
  const newlyRewardedSessionIds: string[] = [];

  for (const op of newOps) {
    if (op.type === 'SESSION_COMPLETE' && op.studentId === studentId) {
      const sessionId = op.entityId;

      // Idempotency check: skip if already rewarded
      if (store.isSessionRewarded(sessionId)) {
        console.log(
          `[Rewards] Session ${sessionId} already rewarded, skipping`
        );
        continue;
      }

      // Mark as rewarded
      store.markSessionRewarded(sessionId);
      newlyRewardedSessionIds.push(sessionId);

      console.log(
        `[Rewards] Session ${sessionId} rewarded — coins: ${op.data.coinsEarned}, duration: ${op.data.targetDuration}min`
      );
    }
  }

  return newlyRewardedSessionIds;
}
