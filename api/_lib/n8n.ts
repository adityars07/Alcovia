// ============================================================
// Alcovia — n8n Webhook Integration (Vercel Serverless)
// ============================================================

import { Store } from './store';
import { NotificationLog, StudentStats } from './types';

// n8n webhook URL — configurable via environment variable
const N8N_WEBHOOK_URL =
  process.env.N8N_WEBHOOK_URL || 'https://n8n-not-configured.example.com/webhook/alcovia-session';

// Fallback: log locally (no mock sink on serverless since we can't self-call reliably)
const MOCK_SINK_URL = process.env.MOCK_SINK_URL || '';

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

  // Try n8n webhook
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
        `[n8n] n8n webhook returned ${resp.status}`
      );
    }
  } catch (err) {
    console.log(`[n8n] n8n not reachable`);
  }

  // Fallback: try mock sink if configured
  if (!sent && MOCK_SINK_URL) {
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
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const notification: NotificationLog = {
    id,
    sessionId,
    studentId,
    message: payload.message,
    sentAt: Date.now(),
    payload,
  };
  store.addNotification(notification);
}
