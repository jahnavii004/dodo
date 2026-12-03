# PROMPTS.md — Key Engineering Prompts Log

1. **Architecture & Spec Checklist (`SPEC.md`)**
   - *"Create a technical specification and checklist in SPEC.md covering MongoDB models, REST `/api/v1` contract, Socket.IO event table, and scoring formulas."*
   - **Output:** `SPEC.md`, folder scaffolding, `.env.example` files.

2. **Database Models & Indexes**
   - *"Implement Mongoose schemas for User, Quiz, Game, Player, and AIJob with partial unique active PIN index, quiz question snapshots at game launch, and SHA-256 player token hashes."*
   - **Output:** `server/src/models/{User,Quiz,Game,Player,AIJob}.js`.

3. **Authoritative Scoring Service**
   - *"Implement pure scoring functions in scoring.service.js matching the latency-compensated speed curve, streak bonus (2nd+ correct up to 500), MULTI partial credit, TYPE_ANSWER whitespace/case normalization, POLL non-scoring rules, and 3-tier leaderboard tie-breakers."*
   - **Output:** `server/src/services/scoring.service.js`.

4. **Socket-Agnostic Game Engine (`LiveGame`)**
   - *"Write game.engine.js as a plain LiveGame class with LOBBY → QUESTION → REVEAL → LEADERBOARD → PODIUM → ENDED phases, server timers, 500ms answer grace window, early reveal, host 60s pause/resume, throttled host counters, and zero answer leaks before REVEAL."*
   - **Output:** `server/src/realtime/game.engine.js` + unit tests in `server/tests/engine.test.js`.

5. **Socket.IO Handlers & Game Manager**
   - *"Connect LiveGame to Socket.IO via game.manager.js, host.handlers.js, and player.handlers.js with JWT host verification, player token reconnection, per-socket rate limiting, and batched MongoDB persistence at REVEAL."*
   - **Output:** `server/src/realtime/{game.manager,host.handlers,player.handlers,socket}.js`.

6. **AI Quiz Generator (Topic + PDF)**
   - *"Implement POST /api/v1/ai/generate with multer 10MB PDF upload, server-side pdf-parse extraction capped at 12,000 chars, Gemini JSON mode, and Zod schema validation returning drafts for host review."*
   - **Output:** `server/src/services/ai.service.js`, `server/src/controllers/ai.controller.js`.

7. **REST APIs, Reports & CSV Export**
   - *"Build auth, quizzes, library, games, admin, and report/CSV controllers with Zod body validation, helmet, CORS, mongo-sanitize, and centralized error middleware."*
   - **Output:** `server/src/controllers/*`, `server/src/routes/*`, `server/src/services/report.service.js`.

8. **Game-Show Frontend (Projector vs Mobile)**
   - *"Build React + Tailwind + Framer Motion + Recharts screens with separate HostGame projector view (QR, 40px+ prompt, timer ring, bar reveal, leaderboard, confetti podium) and Play mobile controller (64px+ shape+color answer buttons, immediate lock state, reconnect)."*
   - **Output:** `client/src/pages/*` and `client/src/components/*`.

9. **Seeding & 300-Player Load Test**
   - *"Write seed.js (1 admin, 2 hosts, 6 quizzes across all 5 question types, 3 completed games) and loadtest/join-and-answer.js to benchmark 300 concurrent Socket.IO players."*
   - **Output:** `server/scripts/seed.js`, `loadtest/join-and-answer.js`.
