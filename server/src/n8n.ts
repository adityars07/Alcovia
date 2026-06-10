// ============================================================
// Alcovia — n8n Webhook Integration (Server)
// ============================================================

import { v4 as uuid } from 'uuid';
import { Store } from './store';
import { NotificationLog, StudentStats } from './types';

// n8n webhook URL — configurable via environment variable
const N8N_WEBHOOK_URL =
  process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/alcovia-session';

// Fallback: our own mock notification sink
const MOCK_SINK_URL =
  process.env.MOCK_SINK_URL || 'http://localhost:3001/api/n8n-sink';

/**
 * Fire n8n webhook for a newly rewarded focus session.
 * Idempotent: checks notifiedSessionIds before firing.
 */
export async function fireN8nWebhook(
  store: Store,
  sessionId: string,
  studentId: string,
  stats: StudentStats,
  duration: number,
  coinsEarned: number
): Promise<void> {
  // Idempotency check
  if (store.isSessionNotified(sessionId)) {
    console.log(
      `[n8n] Session ${sessionId} already notified, skipping webhook`
    );
    return;
  }

  const payload = {
    sessionId,
    studentId,
    duration,
    coinsEarned,
    streak: stats.focusStreak,
    todayTotal: stats.todayFocusMinutes,
    message: `🎉 Streak now ${stats.focusStreak} days, +${coinsEarned} coins! Today: ${stats.todayFocusMinutes} min focused.`,
    timestamp: new Date().toISOString(),
  };

  console.log(`[n8n] Firing webhook for session ${sessionId}`);

  // Try n8n first, fall back to mock sink
  let sent = false;
  try {
    const resp = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (resp.ok) {
      sent = true;
      console.log(`[n8n] Webhook sent successfully to n8n`);
    } else {
      console.log(
        `[n8n] n8n webhook returned ${resp.status}, falling back to mock sink`
      );
    }
  } catch (err) {
    console.log(`[n8n] n8n not reachable, falling back to mock sink`);
  }

  // Fallback: send to our own mock sink
  if (!sent) {
    try {
      await fetch(MOCK_SINK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      console.log(`[n8n] Notification sent to mock sink`);
    } catch (err) {
      console.log(`[n8n] Mock sink also not reachable, logging locally`);
    }
  }

  // Mark as notified (idempotency)
  store.markSessionNotified(sessionId);

  // Log the notification
  const notification: NotificationLog = {
    id: uuid(),
    sessionId,
    studentId,
    message: payload.message,
    sentAt: Date.now(),
    payload,
  };
  store.addNotification(notification);
}
