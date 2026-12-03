# Quiz Arena — PS 04 | Live Multiplayer Quiz Platform

A real-time multiplayer quiz arena built with the MERN stack and Socket.IO. Hosts can build quizzes manually or with AI (from a topic or uploaded PDF), launch live games with a 6-digit PIN and QR code, and run server-authoritative rounds with speed + streak scoring, live leaderboards, animated podiums, and exportable CSV reports.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS v4, Framer Motion, Recharts, `qrcode.react`, `canvas-confetti`, `lucide-react`, `socket.io-client`
- **Backend:** Node.js, Express 4, MongoDB + Mongoose 8, Socket.IO 4, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `multer`, `pdf-parse`, `@google/genai`, `cloudinary`

---

## Features

- [x] **Authentication & RBAC (P0):** Host signup/login/logout with `bcrypt` + JWT, seeded Admin, anonymous PIN+nickname players
- [x] **Quiz Builder (P0):** `MCQ`, `MULTI`, `TRUE_FALSE`, `TYPE_ANSWER`, `POLL`; 5–120s timers, 0×/1×/2× points, drag/arrow reorder, image upload, debounced autosave, client + Zod server validation
- [x] **AI Question Generation (P0):** Generate from topic text or server-side PDF extraction (`<= 10 MB`, `<= 12,000` chars) via Gemini JSON mode + Zod validation + host review drawer before saving
- [x] **Live Game Engine (P0/P1):** Separate Projector (`HostGame`) and Mobile (`Play`) screens; 6-digit random PIN + QR code; lobby lock/kick; `LOBBY → QUESTION → REVEAL → LEADERBOARD → PODIUM → ENDED`; server-side timers + 500ms grace; early reveal; duplicate/late answer rejection; zero answer leaks before `REVEAL`; player token & host JWT reconnection; 60s pause on host disconnect; throttled host counters (250ms/500ms)
- [x] **Scoring & Tie-Breakers (P0):** Latency-compensated response time (`serverReceivedAt - releasedAt - playerRtt/2`), speed curve, streak bonus (2nd+ correct up to +500), `MULTI` partial credit, `TYPE_ANSWER` normalization, non-scoring `POLL`s
- [x] **Reports & CSV Export (P0):** Summary cards, Recharts accuracy bar chart, hardest 3 questions, per-player table, CSV download
- [x] **Public Library & Admin Console (P1):** Search/filter/preview/copy public quizzes; Admin live metrics, user enable/disable, public quiz moderation
- [x] **300-Player Load Test (P1):** Verified 300 concurrent Socket.IO players with `join-and-answer.js`
- [ ] **P2 Bonus Features (Deferred):** Team mode, self-paced assignment mode, slider questions, Redis Socket.IO adapter

---

## Architecture

The live game state machine (`server/src/realtime/game.engine.js`) runs in-memory as a socket-agnostic `LiveGame` class backed by `GameManager`. All question timers and `releasedAt` timestamps live on the server; `question:show` payloads strip `isCorrect` and `acceptedAnswers` completely until `question:reveal`. Player answers are validated and scored in memory and batch-persisted to MongoDB via `Player.bulkWrite` at `REVEAL`, while host counters are throttled to protect fan-out at 300+ concurrent clients.

---

## Local Setup (Fresh Machine)

Prerequisites: **Node.js 20+** and **MongoDB** running locally (or a MongoDB Atlas URI).

1. **Install dependencies:**
   ```bash
   cd quiz-arena
   npm run install:all
   ```

2. **Configure environment files:**
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
   Edit `server/.env`:
   - `MONGO_URI`: MongoDB connection string (default `mongodb://127.0.0.1:27017/quiz-arena`)
   - `JWT_SECRET`: Strong random secret
   - `AI_API_KEY`: Google Gemini API key (required only for `/api/v1/ai/generate`)
   - `CLOUDINARY_URL`: Optional Cloudinary URL (falls back to local `server/uploads` if omitted)

3. **Seed demo data (1 Admin, 2 Hosts, 6 Quizzes, 3 Completed Games):**
   ```bash
   npm run seed
   ```

4. **Run both backend and frontend:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5005/api/v1`

5. **Run tests & 300-player load test:**
   ```bash
   npm test --prefix server
   node server/tests/run-all.js
   ```

---

## Test Credentials (Seeded)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin@123` |
| Host 1 | `sharma@demo.com` | `Host@123` |
| Host 2 | `alex@demo.com` | `Host@123` |

---

## API Documentation (`/api/v1`)

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/health` | Public | Health & DB status |
| `POST` | `/auth/register` | Public | Register Host account |
| `POST` | `/auth/login` | Public | Authenticate & issue JWT |
| `GET` | `/auth/me` | Authenticated | Current user profile |
| `GET/POST` | `/quizzes` | Host / Admin | List own quizzes / create quiz |
| `GET/PATCH/DELETE` | `/quizzes/:id` | Owner / Admin | Read / update / delete quiz |
| `POST` | `/quizzes/:id/duplicate` | Host / Admin | Duplicate own or public quiz |
| `POST` | `/ai/generate` | Host / Admin | Generate draft questions from topic or PDF (`multipart/form-data`) |
| `POST` | `/uploads/image` | Host / Admin | Upload question/cover image |
| `GET/POST` | `/games` | Host / Admin | List hosted games / launch new game (`{ quizId } → { gameId, pin }`) |
| `GET` | `/games/:pin/info` | Public | Check active game metadata by PIN |
| `POST` | `/games/:pin/join` | Public | Join game with nickname (`→ { playerToken }`) |
| `GET` | `/games/:id/report` | Owner / Admin | Full game analytics JSON |
| `GET` | `/games/:id/report.csv` | Owner / Admin | Export report as CSV |
| `GET` | `/library` | Host / Admin | Search/filter public quizzes |
| `GET` | `/admin/metrics` | Admin | Live games, online players, totals |
| `GET/PATCH` | `/admin/users` | Admin | List / enable / disable users |
| `GET/PATCH` | `/admin/quizzes` | Admin | Public quiz moderation queue |

### Socket.IO Events

| Direction | Event | Payload |
|---|---|---|
| `C → S` | `host:connect` | `{ pin, token }` |
| `C → S` | `host:start` / `host:next` / `host:skip` / `host:end` | `{ pin }` |
| `C → S` | `host:lock` / `host:kick` | `{ pin, locked }` / `{ pin, playerId }` |
| `C → S` | `player:connect` | `{ pin, playerToken, rtt }` |
| `C → S` | `ping:rtt` | `{ clientTime }` |
| `C → S` | `answer:submit` | `{ questionIndex, optionIds, text, clientElapsedMs }` |
| `S → host` | `lobby:players` | `{ players, count, locked }` (throttled 500ms) |
| `S → host` | `answer:count` | `{ answered, total }` (throttled 250ms) |
| `S → all` | `question:show` | `{ index, total, type, text, image, options:[{id,text}], timeLimit, releasedAt }` |
| `S → player` | `answer:ack` | `{ accepted: true }` or `{ accepted: false, code }` |
| `S → all` | `question:reveal` | `{ index, type, correctIds, acceptedAnswers, distribution }` |
| `S → player` | `player:result` | `{ index, correct, points, streakBonus, streak, score, rank }` |
| `S → all` | `leaderboard` | `{ top5 }` with rank deltas |
| `S → all` | `game:podium` | `{ top3, totalPlayers }` |
| `S → all` | `game:paused` / `game:resumed` / `game:ended` | Lifecycle notifications |

---

## Verified 300-Player Load Test Results

Executed locally with `node loadtest/join-and-answer.js 300` against Node + MongoDB:
- **Players Joined:** 300 / 300 (`581 ms` total, `66 ms` p95)
- **WebSocket Connections:** 300 sockets connected in `328 ms`
- **Answer Acks:** 1,500 acks across 5 questions, `0` errors
- **Answer Ack Latency:** `2 ms` p50, `4 ms` p95, `34 ms` max

---

## Known Limitations

- **AI Generation Requires User Key:** `AI_API_KEY` in `server/.env` is empty by default; calling `/api/v1/ai/generate` without a valid Gemini API key cleanly returns `503 AI_KEY_MISSING`.
- **Image Storage Fallback:** Without `CLOUDINARY_URL`, uploaded images are stored locally under `server/uploads/`.
- **Single-Node In-Memory State:** `LiveGame` runs in single-process memory; horizontal multi-node scaling would require a Redis Socket.IO adapter (deferred P2).
- **Text-Based PDFs Only:** `pdf-parse` extracts text from digital PDFs; scanned image-only PDFs require OCR (not included).
