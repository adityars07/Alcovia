// ============================================================
// Alcovia — GET /api/notifications (Vercel Serverless)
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

  res.json(store.notifications);
}
