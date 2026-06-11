// ============================================================
// Alcovia — GET /api/state (Vercel Serverless)
// ============================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { store } from './_lib/store';

export default function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Use query param instead of path param: /api/state?studentId=student-1
  const studentId = (req.query.studentId as string) || 'student-1';
  const { sessions, tasks, stats } = store.materializeState(studentId);

  res.json({
    stats,
    sessions,
    tasks: Array.from(tasks.values()),
    operationCount: store.operations.filter((op) => op.studentId === studentId)
      .length,
  });
}
