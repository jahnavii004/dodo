# Quiz Arena — Technical Specification & Implementation Checklist

## 1. Architecture Overview
- **Monorepo Layout**: `quiz-arena/` containing `client/` (React + Vite + Tailwind CSS + Framer Motion + Recharts), `server/` (Node.js + Express + Mongoose + Socket.IO + Zod), and `loadtest/` (Socket.IO load test up to 300 clients).
- **Authoritative Server Engine**: `server/src/realtime/game.engine.js` owns phase state machine (`LOBBY → QUESTION → REVEAL → LEADERBOARD → ... → PODIUM → ENDED`), server timers, latency-compensated scoring, early reveal, host disconnect 60s pause/resume, and batched MongoDB writes at `REVEAL`.

## 2. Implementation Checklist
- [x] Folder scaffolding & configuration (`package.json`, `.env.example`, `.gitignore`)
- [ ] Database models: `User`, `Quiz`, `Game`, `Player`, `AIJob` with indexes & snapshots
- [ ] Auth & security: bcrypt, JWT (`Bearer`), `helmet`, `cors`, `express-mongo-sanitize`, rate limiters, RBAC
- [ ] Quiz CRUD + validation (MCQ, MULTI, TRUE_FALSE, TYPE_ANSWER, POLL) + duplicate + public library
- [ ] AI generation: PDF extraction (`pdf-parse`, <= 10MB, <= 12,000 chars) + Gemini JSON mode + Zod validation + draft review
- [ ] Scoring service: latency compensation, speed curve, streak bonus, MULTI partial credit, TYPE_ANSWER normalization, tie-breakers
- [ ] Realtime engine (`LiveGame` in `game.engine.js`) + Socket.IO host & player handlers + throttling (250ms answer count, 500ms lobby players) + reconnect
- [ ] Reports & CSV export + Admin dashboard endpoints
- [ ] Frontend pages: Landing/Join, Auth, Dashboard/My Quizzes, Builder, HostGame (projector), Play (mobile), Report, Library, Admin
- [ ] Seed script (2 hosts, 1 admin, 6 quizzes, 3 completed games)
- [ ] 300-player Socket.IO load test (`loadtest/join-and-answer.js`) & end-to-end verification

## 3. Scoring Formulas
- `responseMs = clamp(serverReceivedAt - releasedAt - playerRtt / 2, 0, timeLimitMs)`
- `basePoints = 1000 * pointsMultiplier`
- `points = correct ? round(basePoints * (1 - (responseMs / timeLimitMs) / 2)) : 0`
- `streakBonus = correct && streak >= 2 ? min(100 * (streak - 1), 500) : 0`
- `MULTI = max(0, round(points * (correctChosen - wrongChosen) / totalCorrect))`
- `TYPE_ANSWER`: `trim().toLowerCase().replace(/\s+/g, ' ')`
- `POLL`: 0 points, does not break or increment streak
- `grace`: `500 ms` after `releasedAt + timeLimitMs`

## 4. API Contract (`/api/v1`)
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET/POST /quizzes`, `GET/PATCH/DELETE /quizzes/:id`, `POST /quizzes/:id/duplicate`
- `POST /ai/generate`, `POST /ai/regenerate`
- `POST /games`, `GET /games/:pin`, `POST /games/:pin/join`, `GET /games/:id/report`, `GET /games/:id/report.csv`
- `GET /library`
- `GET /admin/metrics`, `GET/PATCH /admin/users`, `GET/PATCH /admin/quizzes`

## 5. Socket.IO Events
- `C → S`: `player:connect`, `answer:submit`, `ping:rtt`, `host:connect`, `host:start`, `host:next`, `host:skip`, `host:kick`, `host:lock`, `host:end`
- `S → host`: `lobby:players`, `answer:count`, `host:state`
- `S → all`: `question:show` (never contains `isCorrect` or `acceptedAnswers`), `question:reveal`, `leaderboard`, `game:podium`, `game:paused`, `game:resumed`, `game:ended`
- `S → player`: `player:state`, `answer:ack`, `player:kicked`
