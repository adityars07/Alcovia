// ============================================================
// Alcovia — Sync Endpoint Logic (Server)
// ============================================================

import { Store } from './store';
import { HLC } from './hlc';
import { processRewards } from './rewards';
import { fireN8nWebhook } from './n8n';
import { SyncRequest, SyncResponse, Operation } from './types';

/**
 * Handle a sync request from a client:
 * 1. Receive client's new operations
 * 2. Deduplicate and store them (server assigns serverSeq)
 * 3. Process rewards idempotently
 * 4. Fire n8n webhooks idempotently
 * 5. Return operations the client hasn't seen + updated stats
 */
export async function handleSync(
  store: Store,
  serverHlc: HLC,
  request: SyncRequest
): Promise<SyncResponse> {
  const { clientId, studentId, operations, lastServerSeq, clientHlc } = request;

  console.log(
    `\n[Sync] Client "${clientId}" syncing — ${operations.length} ops, lastSeq: ${lastServerSeq}`
  );

  // 1. Update server HLC from client's HLC
  serverHlc.receive(clientHlc);

  // 2. Update server HLC for each incoming operation
  for (const op of operations) {
    serverHlc.receive(op.hlc);
  }

  // 3. Add client operations to store (dedup by opId)
  const newOps = store.addOperations(operations);
  console.log(`[Sync] Added ${newOps.length} new operations (${operations.length - newOps.length} duplicates skipped)`);

  // 4. Process rewards for newly added successful sessions
  const rewardedSessionIds = processRewards(store, newOps, studentId);

  // 5. Fire n8n webhooks for newly rewarded sessions
  const { stats } = store.materializeState(studentId);
  for (const sessionId of rewardedSessionIds) {
    const sessionOp = newOps.find(
      (op) => op.entityId === sessionId && op.type === 'SESSION_COMPLETE'
    );
    if (sessionOp) {
      await fireN8nWebhook(
        store,
        sessionId,
        studentId,
        stats,
        sessionOp.data.targetDuration || 0,
        sessionOp.data.coinsEarned || 0
      );
    }
  }

  // 6. Get operations the client hasn't seen
  const opsForClient = store
    .getOperationsSince(lastServerSeq)
    .filter((op) => op.clientId !== clientId); // Don't send back client's own ops

  console.log(
    `[Sync] Returning ${opsForClient.length} ops to client "${clientId}", currentSeq: ${store.nextServerSeq - 1}`
  );

  return {
    operations: opsForClient,
    serverSeq: store.nextServerSeq - 1,
    serverHlc: serverHlc.getState(),
    stats,
    notifications: store.notifications.filter((n) => n.studentId === studentId),
  };
}
