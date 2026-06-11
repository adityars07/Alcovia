// ============================================================
// Alcovia — POST /api/sync (Vercel Serverless)
// ============================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { store } from './_lib/store';
import { HLC } from './_lib/hlc';
import { handleSync } from './_lib/sync';
import { SyncRequest } from './_lib/types';

// Module-level singleton HLC — persists across warm invocations
const serverHlc = new HLC('server');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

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
}
