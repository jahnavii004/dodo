import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { io } = require('../server/node_modules/socket.io-client');

const API_URL = process.env.API_URL || 'http://127.0.0.1:5005/api/v1';
const SOCKET_URL = process.env.SOCKET_URL || 'http://127.0.0.1:5005';
const PLAYER_COUNT = Number(process.argv[2] || process.env.PLAYERS || 300);

function percentile(arr, p) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function httpJson(path, opts = {}) {
  const res = await fetch(`${API_URL}${path}`, opts);
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(`${path} failed (${res.status}): ${json?.error?.message || 'unknown'}`);
  }
  return json.data;
}

async function main() {
  console.log(`[LOADTEST] Starting ${PLAYER_COUNT}-player Socket.IO load test against ${SOCKET_URL}`);

  // 1. Login as seeded host
  const auth = await httpJson('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'sharma@demo.com', password: 'Host@123' }),
  });
  const token = auth.accessToken;

  // 2. Get first quiz and launch game
  const quizzes = await httpJson('/quizzes?limit=5', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const quiz = quizzes.items[0];
  if (!quiz) throw new Error('No quizzes found. Run seed script first.');

  const game = await httpJson('/games', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ quizId: quiz._id }),
  });
  console.log(`[LOADTEST] Created game PIN ${game.pin} (${quiz.questions.length} questions)`);

  // 3. Connect host socket
  const hostSocket = io(SOCKET_URL, { transports: ['websocket'] });
  await new Promise((resolve, reject) => {
    hostSocket.on('connect', () => {
      hostSocket.emit('host:connect', { pin: game.pin, token }, (ack) => {
        if (ack?.ok) resolve();
        else reject(new Error(ack?.message || 'Host connect failed'));
      });
    });
    hostSocket.on('connect_error', reject);
  });

  // 4. Join PLAYER_COUNT players via REST + connect sockets
  const joinStart = Date.now();
  const joinLatencies = [];
  const playerSessions = [];

  // Batch REST joins in chunks of 30 to avoid exhausting ephemeral ports
  const BATCH_SIZE = 30;
  for (let start = 0; start < PLAYER_COUNT; start += BATCH_SIZE) {
    const chunk = [];
    for (let i = start; i < Math.min(PLAYER_COUNT, start + BATCH_SIZE); i++) {
      const t0 = Date.now();
      chunk.push(
        httpJson(`/games/${game.pin}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nickname: `Bot_${i + 1}` }),
        }).then((data) => {
          joinLatencies.push(Date.now() - t0);
          playerSessions.push(data);
        })
      );
    }
    await Promise.all(chunk);
  }
  const joinTotalMs = Date.now() - joinStart;
  console.log(
    `[LOADTEST] ${playerSessions.length} REST joins finished in ${joinTotalMs} ms (p95: ${percentile(joinLatencies, 95)} ms)`
  );

  // Connect all player sockets
  const socketStart = Date.now();
  const sockets = [];
  const ackLatencies = [];
  let ackErrors = 0;
  let revealCount = 0;

  await Promise.all(
    playerSessions.map(
      (p) =>
        new Promise((resolve, reject) => {
          const s = io(SOCKET_URL, { transports: ['websocket'] });
          sockets.push(s);

          s.on('connect', () => {
            s.emit('player:connect', { pin: game.pin, playerToken: p.playerToken, rtt: 10 }, (ack) => {
              if (ack?.ok) resolve();
              else reject(new Error(ack?.message || 'player:connect failed'));
            });
          });

          s.on('question:show', (q) => {
            // Simulate players answering within 50-350ms
            const delay = Math.floor(Math.random() * 250);
            setTimeout(() => {
              const sentAt = Date.now();
              const payload = {
                questionIndex: q.index,
                optionIds: q.options?.length ? [q.options[0].id] : [],
                text: q.type === 'TYPE_ANSWER' ? 'wait-for graph' : '',
                clientElapsedMs: delay,
              };
              s.emit('answer:submit', payload, (ack) => {
                ackLatencies.push(Date.now() - sentAt);
                if (!ack?.accepted) ackErrors++;
              });
            }, delay);
          });

          s.on('connect_error', reject);
        })
    )
  );

  console.log(`[LOADTEST] ${sockets.length} sockets connected in ${Date.now() - socketStart} ms`);

  // Drive game loop from hostSocket
  const gameDone = new Promise((resolve) => {
    hostSocket.on('question:reveal', () => {
      revealCount++;
      setTimeout(() => {
        hostSocket.emit('host:next', { pin: game.pin });
      }, 150);
    });

    hostSocket.on('leaderboard', () => {
      setTimeout(() => {
        hostSocket.emit('host:next', { pin: game.pin });
      }, 150);
    });

    hostSocket.on('game:podium', () => {
      setTimeout(() => {
        hostSocket.emit('host:end', { pin: game.pin });
      }, 150);
    });

    hostSocket.on('game:ended', () => resolve());
  });

  hostSocket.emit('host:start', { pin: game.pin });
  await gameDone;

  // Fetch report to verify persistence
  const report = await httpJson(`/games/${game.gameId}/report`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  console.log('\n=== LOAD TEST RESULTS ===');
  console.log(`Players Joined     : ${playerSessions.length}/${PLAYER_COUNT}`);
  console.log(`Total Join Time    : ${joinTotalMs} ms`);
  console.log(`Join p95 Latency   : ${percentile(joinLatencies, 95)} ms`);
  console.log(`Questions Revealed : ${revealCount}/${quiz.questions.length}`);
  console.log(`Total Answer Acks  : ${ackLatencies.length}`);
  console.log(`Answer Ack p50     : ${percentile(ackLatencies, 50)} ms`);
  console.log(`Answer Ack p95     : ${percentile(ackLatencies, 95)} ms`);
  console.log(`Answer Ack max     : ${percentile(ackLatencies, 100)} ms`);
  console.log(`Ack Errors         : ${ackErrors}`);
  console.log(`Report Players     : ${report.summary.totalPlayers}`);
  console.log(`Avg Accuracy       : ${report.summary.averageAccuracy}%`);

  for (const s of sockets) s.disconnect();
  hostSocket.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('[LOADTEST] Error:', err);
  process.exit(1);
});
