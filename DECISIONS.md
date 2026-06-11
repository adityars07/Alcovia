# DECISIONS.md — Alcovia Sync & Conflict Resolution

## Data / Sync Model

### Operation Log with Hybrid Logical Clocks

The core sync model is an **append-only operation log**. Every mutation in the app (starting a focus session, changing a task status, completing a session) creates an immutable **Operation** record with:

- `opId` (UUID) — globally unique identifier
- `clientId` — which device created this operation
- `hlc` — Hybrid Logical Clock timestamp
- `entityType` + `entityId` — what entity this affects
- `type` — the operation type
- `data` — the payload

**State is never synced directly.** Instead, the operation log is the source of truth. Current state is derived by replaying all operations in HLC order (materialization).

### Why an Operation Log?

1. **No data loss**: Operations are append-only, never mutated
2. **Natural deduplication**: Each op has a UUID; duplicates are trivially detected
3. **Offline-friendly**: Clients append ops locally without coordination
4. **Auditable**: The full history of every change is preserved

---

## Hybrid Logical Clocks (HLC) — Why Not Wall Clocks?

Wall-clock timestamps fail for multi-device sync because:
- A phone in airplane mode may have a clock drifted by minutes
- Two devices making changes "at the same time" may record different timestamps
- Clock skew makes "last write wins" unpredictable

**HLC solves this** by combining physical time with a logical counter:

```
HLC = { ts: physicalTime, counter: logicalCounter, nodeId: clientId }
```

**Properties:**
- If event A happened before event B on the same device, `HLC(A) < HLC(B)` (monotonic)
- When device A receives an event from device B, it advances its clock to be >= both (merge)
- Counter ensures uniqueness even when physical time is the same
- `nodeId` provides a deterministic tiebreaker when ts and counter match

**Comparison order:** `ts` → `counter` → `nodeId` (lexicographic)

---

## Conflict Resolution Approach

### Task Status: LWW-by-HLC (Last Writer Wins, by HLC)

When the same task is edited on two devices offline:
- Device A marks "Linear Equations" as **Done** (HLC: 1000/0/device-A)
- Device B marks "Linear Equations" as **In Progress** (HLC: 1001/0/device-B)

On sync, both operations are merged into the log. During materialization, the operation with the **higher HLC** wins. In this case, Device B's "In Progress" wins because `1001 > 1000`.

**Why this works:** HLC preserves causal ordering. If the user made a change "later" (in causal time), it reflects their most recent intent.

### Focus Sessions: Union + Dedup by SessionId

Each focus session has a UUID (`sessionId`) generated on the device that started it. It's impossible for the same session to exist on two devices (a session is started on exactly one device). Therefore:
- Sessions from different devices are simply unioned
- If the same session somehow arrives twice (e.g., sync retry), it's deduplicated by `sessionId`

### Delete vs Edit: Delete Wins

When one device deletes a task and another edits it:
- The delete operation is treated as a **tombstone**
- On materialization, if `isDeleted: true` appears in the latest operation for that entity, the entity is treated as deleted regardless of other edits

**Rationale:** An explicit delete is a strong intentional signal. Resurrecting deleted items creates confusing "zombie" tasks. In a study app, if a student deliberately deletes a task, it should stay deleted.

### Duplicate/Out-of-Order Messages

Every operation has a UUID (`opId`). Both client and server maintain a set of seen `opId`s. Duplicates are silently skipped. Out-of-order messages are fine because state is always derived by sorting all ops by HLC, not by arrival order.

---

## Why Two Devices Always End Up Identical

1. **Same operation log**: After sync, both devices have the exact same set of operations (union of both logs, deduplicated by `opId`)
2. **Deterministic materialization**: State is derived by replaying all operations sorted by HLC. Since HLC comparison is deterministic (ts → counter → nodeId), both devices compute the same sort order and therefore the same final state
3. **No ambiguity**: Every conflict has a single deterministic winner (higher HLC). There's no "it depends on arrival order" — the same set of operations always produces the same state, regardless of what order they arrived in.

This is the key insight: **the operation log is a CRDT** (specifically, a grow-only set / G-Set). The merge operation is set union, which is commutative, associative, and idempotent. State derivation is a pure function of the set contents.

---

## How Idempotency Is Enforced

### Backend (Express)

The server maintains two `Set<string>`:
- `rewardedSessionIds` — sessions for which coins/streak have been counted
- `notifiedSessionIds` — sessions for which the n8n webhook has been fired

When a sync brings in a `SESSION_COMPLETE` operation:
1. Check `rewardedSessionIds` — if present, skip reward calculation
2. If not present, add to set, then check `notifiedSessionIds`
3. If not in `notifiedSessionIds`, fire the n8n webhook and add to set

Both sets are persisted to disk. Even if the server restarts, idempotency is preserved.

### n8n Workflow

The n8n workflow has a **second layer of dedup** using workflow static data:
1. Webhook receives the payload with `sessionId`
2. Code node checks `staticData.processedSessionIds` array
3. If `sessionId` is already present, the item is filtered out (no downstream processing)
4. If new, it's added to the array and passes through to the notification sink

This means even if the backend accidentally fires twice (e.g., race condition), n8n won't send duplicate notifications.

### Client

The client computes rewards optimistically (for instant feedback) by materializing state from its local operation log. The server is the authority for the canonical reward count. On sync, the client receives the server's stats and could reconcile, but for this implementation, the local materialization is always consistent with the server's because both use the same deterministic algorithm.

---

## Key Tradeoff: Delete-Wins vs Edit-Wins

**We chose delete-wins.** Here's the tradeoff:

| | Delete-Wins (our choice) | Edit-Wins (alternative) |
|---|---|---|
| **Pro** | Simple, predictable, no zombie items | No data loss from concurrent edits |
| **Con** | An offline edit is lost if another device deletes | Deleted items "come back to life" |
| **UX** | Student deletes a task, it stays deleted | Student deletes a task, it reappears |
| **Complexity** | Low — just check tombstone flag | Higher — need to track and surface conflicts |

**Why delete-wins for a study app:** In Alcovia's context, tasks come from a predefined syllabus. A student is more likely to accidentally leave a stale tab open (which might edit) than to accidentally delete a task. The stronger signal is the intentional delete. If we wanted to support "undo" semantics, we'd surface a conflict to the user instead — but the assignment asked for a "deliberate, simple design" over a "fragile clever one."

---

## Storage Choices

- **Client**: IndexedDB via the `idb` library. Chosen for durability (survives tab close), capacity (much larger than localStorage), and async API. Each client gets its own database (`alcovia-{clientId}`) so two browser tabs act as two separate devices.

- **Server**: In-memory Maps with JSON file persistence. Chosen for simplicity — no database to set up. The JSON file is written on every state change and read on startup.

- **Per-client namespacing**: URL query parameter `?clientId=device-A` determines which IndexedDB database to use. This is simpler than requiring separate browser profiles.

---

## What Could Still Break

1. **Very long offline periods**: If a device is offline for months and its physical clock has drifted significantly, the HLC could assign timestamps that are far in the future relative to other devices. This would make that device's operations "win" all conflicts unfairly. Mitigation: HLC has a max-drift check (not implemented here for simplicity).

2. **Concurrent deletes of different entities**: If device A deletes task X while device B deletes task Y, both deletes are preserved. But if there are dependent relationships between entities (not the case in our simple schema), this could leave orphans.

3. **Server data loss**: If the server's JSON file is corrupted or lost, all server-side idempotency tracking is reset. Clients would need to re-sync everything, and previously-sent notifications might fire again. Mitigation: use a proper database in production.

4. **n8n static data reset**: If the n8n workflow's static data is cleared (e.g., workflow re-import), the dedup set is lost. However, the backend's `notifiedSessionIds` still prevents the webhook from firing, so this is a defense-in-depth scenario only.

---

## Deployment: Vercel Serverless

### Why Vercel?

The assignment requires a live deployment. Vercel was chosen because:
- Free tier supports both static hosting and serverless functions
- Native TypeScript support in serverless functions (no build step needed)
- Auto-deploys on every push to GitHub

### Architecture on Vercel

The app is split into two deployment targets:

| Component | Local Dev | Vercel |
|-----------|-----------|--------|
| **Client** | `expo start --web` (Metro dev server) | Static export via `expo export --platform web` |
| **Server** | Express with `app.listen()` + JSON file persistence | Serverless functions (`api/*.ts`) with in-memory store |

### Key Decision: In-Memory Store for Serverless

Vercel serverless functions have a **read-only filesystem** — we can't use the JSON file persistence that works locally. Options considered:

| Option | Pros | Cons |
|--------|------|------|
| **In-memory store (chosen)** | Zero setup, same logic | State resets on cold starts |
| External DB (e.g., Vercel KV, Supabase) | Persistent state | Extra dependency, setup complexity |
| Vercel Edge Config | Fast reads | Not designed for frequent writes |

**Decision:** In-memory store. The app is offline-first — the client's IndexedDB is the real source of truth. The server only needs to persist state long enough for a sync round-trip between devices. For the demo, a warm serverless instance keeps state for ~10-15 minutes, which is sufficient.

### Dynamic API URL

The client's `SERVER_URL` is configured to be:
- `http://localhost:3001` when running locally
- Relative URL (empty string, same origin) when deployed to Vercel

This avoids hardcoding the Vercel domain and works across preview and production deployments.
