// ============================================================
// Alcovia — POST /api/n8n-sink (Vercel Serverless)
// ============================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║       📱 MOCK NOTIFICATION RECEIVED          ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║ Session: ${req.body.sessionId}`);
  console.log(`║ Student: ${req.body.studentId}`);
  console.log(`║ Message: ${req.body.message}`);
  console.log(`║ Time:    ${req.body.timestamp}`);
  console.log('╚══════════════════════════════════════════════╝\n');

  res.json({ received: true, timestamp: new Date().toISOString() });
}
