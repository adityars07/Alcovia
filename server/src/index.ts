// ============================================================
// Alcovia — Express Server Entry Point
// ============================================================

import express from 'express';
import cors from 'cors';
import { Store } from './store';
import { HLC } from './hlc';
import { handleSync } from './sync';
import { SyncRequest } from './types';

const PORT = parseInt(process.env.PORT || '3001', 10);

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Global store and server HLC
const store = new Store();
const serverHlc = new HLC('server');

// ---- Endpoints ----

/**
 * POST /api/sync
 * Main sync endpoint — receives client ops, returns server ops + stats
 */
app.post('/api/sync', async (req, res) => {
  try {
    const syncReq: SyncRequest = req.body;

    if (!syncReq.clientId || !syncReq.studentId) {
      return res.status(400).json({ error: 'Missing clientId or studentId' });
    }

    const response = await handleSync(store, serverHlc, syncReq);
    res.json(response);
  } catch (err) {
    console.error('[Sync] Error:', err);
    res.status(500).json({ error: 'Internal sync error' });
  }
});

/**
 * GET /api/state/:studentId
 * Get materialized state for a student (for debugging)
 */
app.get('/api/state/:studentId', (req, res) => {
  const { studentId } = req.params;
  const { sessions, tasks, stats } = store.materializeState(studentId);

  res.json({
    stats,
    sessions,
    tasks: Array.from(tasks.values()),
    operationCount: store.operations.filter((op) => op.studentId === studentId)
      .length,
  });
});

/**
 * GET /api/notifications
 * Get all notification logs (for dev panel)
 */
app.get('/api/notifications', (_req, res) => {
  res.json(store.notifications);
});

/**
 * POST /api/n8n-sink
 * Mock notification sink — logs the payload (simulates WhatsApp/SMS)
 */
app.post('/api/n8n-sink', (req, res) => {
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║       📱 MOCK NOTIFICATION RECEIVED          ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║ Session: ${req.body.sessionId}`);
  console.log(`║ Student: ${req.body.studentId}`);
  console.log(`║ Message: ${req.body.message}`);
  console.log(`║ Time:    ${req.body.timestamp}`);
  console.log('╚══════════════════════════════════════════════╝\n');
  res.json({ received: true, timestamp: new Date().toISOString() });
});

/**
 * POST /api/reset
 * Reset all data (for testing)
 */
app.post('/api/reset', (_req, res) => {
  store.reset();
  console.log('[Store] All data reset');
  res.json({ reset: true });
});

/**
 * GET /api/health
 * Health check
 */
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    operations: store.operations.length,
    serverSeq: store.nextServerSeq - 1,
    uptime: process.uptime(),
  });
});

// ---- Start ----
app.listen(PORT, () => {
  console.log(`\n🚀 Alcovia server running on http://localhost:${PORT}`);
  console.log(`   Sync endpoint:  POST http://localhost:${PORT}/api/sync`);
  console.log(`   State viewer:   GET  http://localhost:${PORT}/api/state/student-1`);
  console.log(`   Notifications:  GET  http://localhost:${PORT}/api/notifications`);
  console.log(`   n8n sink:       POST http://localhost:${PORT}/api/n8n-sink`);
  console.log(`   Health:         GET  http://localhost:${PORT}/api/health`);
  console.log(`   Reset:          POST http://localhost:${PORT}/api/reset`);
  console.log('');
});
