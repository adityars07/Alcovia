# Alcovia — Offline-First Study App

An offline-first study app with multi-device sync, built for the Alcovia Full Stack Engineering Intern assignment.

**Live Demo**: [alcovia-plum.vercel.app](https://alcovia-plum.vercel.app)

## Features

### Feature A: Focus Sessions
- Start timed study sessions (1/25/45/60/90/120 min)
- Countdown timer with circular progress
- Earn coins on completion (duration × 2)
- Focus streak tracking (consecutive days)
- "Give Up" button to abandon a session
- App-switch detection (Page Visibility API) — 5-second grace period before auto-fail
- **Works fully offline** — sessions complete/fail locally, sync later

### Feature B: Syllabus Progress
- 3 subjects × multiple chapters × multiple tasks
- Task status cycling: Not Started → In Progress → Done
- Chapter progress = completed tasks / total tasks
- Subject progress = rolled up from chapters
- **Works fully offline** — status changes stored locally, sync later

### Feature C: n8n Automation
- On sync, successful sessions fire a webhook to an n8n workflow
- n8n workflow deduplicates by sessionId (idempotent)
- Sends notification to a mock HTTP sink
- Exported as importable `n8n-workflow.json`

### Sync & Conflict Resolution
- **Operation log** with **Hybrid Logical Clocks** (HLC)
- Custom sync algorithm (no off-the-shelf sync products)
- LWW-by-HLC for task status conflicts
- Delete-wins for edit-vs-delete conflicts
- Dedup by opId for duplicate messages
- Two devices always converge to identical state
- See `DECISIONS.md` for full explanation

---

## Quick Start

### Prerequisites
- Node.js 18+
- npm 9+
- (Optional) n8n for the automation workflow

### 1. Start the Backend

```bash
cd server
npm install
npm run dev
```

Server runs at `http://localhost:3001`.

### 2. Start the Client

```bash
cd client
npm install
npx expo start --web
```

Client runs at `http://localhost:8081`.

### Deploying to Vercel

The app is configured for Vercel deployment out of the box:

1. Push the repo to GitHub
2. Import the repo in [Vercel](https://vercel.com)
3. Vercel auto-detects `vercel.json` — no manual config needed
4. The client is built as a static Expo web export, and the Express API runs as serverless functions

> **Note**: The Vercel deployment uses in-memory storage (serverless functions are stateless). Data resets on cold starts. For persistent data, use local development with `npm run dev`.

### 3. Open Two Devices

Open two browser tabs to simulate two devices:
- **Device A**: `http://localhost:8081/?clientId=device-A`
- **Device B**: `http://localhost:8081/?clientId=device-B`

Each tab has its own IndexedDB database (namespaced by clientId), so they behave like two separate devices.

---

## Demo Walkthrough

### 1. Offline Focus Session
1. Open Device A, click "Go Offline" in the Dev Panel
2. Start a 1-min focus session, let it complete
3. See coins and streak update locally
4. Click "Go Online" — session syncs to server
5. Open Device B, click "Sync Now" — Device B sees the session

### 2. Conflicting Task Edits
1. Open both devices, go offline on both
2. On Device A: mark "Linear Equations" as **Done**
3. On Device B: mark "Linear Equations" as **In Progress**
4. Go online on both, sync
5. Both devices converge to the same status (the one with higher HLC wins)

### 3. Idempotent Notifications
1. Complete a focus session on Device A while offline
2. Go online, sync → notification fires (check Dev Panel > Notifications tab)
3. Force sync again → notification does NOT fire again
4. Check server logs for the mock notification sink output

### 4. Two Devices Converge
1. Make various changes on both devices while offline
2. Reconnect both
3. Open Dev Panel > State tab on both → identical state

---

## n8n Workflow Setup (Optional)

### Using n8n Cloud or Self-Hosted

1. Import `n8n-workflow.json` into your n8n instance
2. Activate the workflow
3. Set `N8N_WEBHOOK_URL` env var on the server:
   ```bash
   N8N_WEBHOOK_URL=https://your-n8n.app/webhook/alcovia-session npm run dev
   ```

### Without n8n

The server automatically falls back to its own mock notification sink at `/api/n8n-sink`. Notifications are logged to the console and available via `GET /api/notifications`.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/sync` | Main sync endpoint |
| GET | `/api/state/:studentId` | View materialized state |
| GET | `/api/notifications` | View notification log |
| POST | `/api/n8n-sink` | Mock notification sink |
| POST | `/api/reset` | Reset all data |
| GET | `/api/health` | Health check |

---

## Conflict Cases Handled

| Scenario | Resolution |
|----------|-----------|
| Same task changed on both devices | Higher HLC wins (LWW) |
| Task edited on one, deleted on other | Delete wins (tombstone) |
| Same sync message arriving twice | Dedup by opId (UUID) |
| Out-of-order messages | State derived from sorted ops, not arrival order |
| Session completed offline on one device | Syncs to server, rewards counted once |

---

## Tech Stack

- **Client**: React Native (Expo), TypeScript, IndexedDB (via `idb`)
- **Server**: Express, TypeScript, in-memory store + JSON persistence
- **Deployment**: Vercel (static export + serverless API functions)
- **Sync**: Custom operation log + Hybrid Logical Clocks
- **Automation**: n8n workflow (webhook → dedup → notification)

---

## Project Structure

```
├── client/                # Expo (React Native Web) app
│   ├── App.tsx            # Root component with navigation
│   └── src/
│       ├── hlc.ts         # Hybrid Logical Clock
│       ├── storage.ts     # IndexedDB wrapper (namespaced)
│       ├── sync.ts        # Sync engine
│       ├── state.ts       # React context state manager
│       ├── types.ts       # TypeScript types
│       ├── syllabus.ts    # Hardcoded syllabus data
│       ├── screens/       # Home, Focus, Syllabus screens
│       └── components/    # DevPanel
├── server/                # Express backend (local dev)
│   └── src/
│       ├── index.ts       # Server entry with endpoints
│       ├── hlc.ts         # Server-side HLC
│       ├── store.ts       # In-memory store + JSON persistence
│       ├── sync.ts        # Sync logic
│       ├── rewards.ts     # Idempotent reward processing
│       ├── n8n.ts         # n8n webhook integration
│       └── types.ts       # TypeScript types
├── api/                   # Vercel serverless API functions
│   ├── _lib/              # Shared logic (store, hlc, sync, etc.)
│   ├── sync.ts            # POST /api/sync
│   ├── state.ts           # GET  /api/state?studentId=X
│   ├── health.ts          # GET  /api/health
│   ├── notifications.ts   # GET  /api/notifications
│   ├── n8n-sink.ts        # POST /api/n8n-sink
│   └── reset.ts           # POST /api/reset
├── vercel.json            # Vercel deployment config
├── n8n-workflow.json      # Importable n8n workflow
├── DECISIONS.md           # Design decisions
└── README.md              # This file
```

---

## What I'd Do Next

1. **Property/fuzz testing**: Automated test that generates random offline edit sequences across N devices and verifies convergence
2. **Efficient sync**: Delta sync — only exchange operations since last cursor, not the full log
3. **App restart resilience**: Persist active timer state to IndexedDB so a crash mid-session can be recovered
4. **Real WhatsApp**: Connect n8n to AiSensy/Twilio for actual WhatsApp delivery
5. **3+ device support**: The architecture already supports N devices; would add automated testing for this
6. **Conflict surfacing**: For ambiguous merges, show a UI prompt instead of auto-resolving

## Reasonable Choices Made

- **1-minute test session**: Added alongside standard durations for demo convenience
- **Coins formula**: `duration_minutes × 2` (e.g., 25 min = 50 coins)
- **Streak logic**: Counts consecutive calendar days with at least one completed session
- **Grace period**: 5 seconds before backgrounding triggers session failure
- **No login**: Hardcoded `studentId: "student-1"` shared by both clients
