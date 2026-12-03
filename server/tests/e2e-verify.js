import assert from 'node:assert/strict';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { io } = require('../node_modules/socket.io-client');

const API_URL = process.env.API_URL || 'http://127.0.0.1:5005/api/v1';
const SOCKET_URL = process.env.SOCKET_URL || 'http://127.0.0.1:5005';

async function api(path, opts = {}) {
  const res = await fetch(`${API_URL}${path}`, opts);
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('text/csv')) {
    return { status: res.status, text: await res.text() };
  }
  const json = await res.json();
  return { status: res.status, json };
}

async function run() {
  console.log('[E2E] 1. Checking backend health & DB connection...');
  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.data.dbConnected, true);

  console.log('[E2E] 2. Testing Host registration & login...');
  const email = `e2e_${Date.now()}@demo.com`;
  const reg = await api('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'E2E Host', email, password: 'Password123' }),
  });
  assert.equal(reg.status, 201);
  const login = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Password123' }),
  });
  assert.equal(login.status, 200);
  const token = login.json.data.accessToken;

  console.log('[E2E] 3. Testing Quiz creation...');
  const quizRes = await api('/quizzes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      title: 'E2E Verification Quiz',
      subject: 'Computer Science',
      visibility: 'PUBLIC',
      questions: [
        {
          type: 'MCQ',
          text: 'What is 10 + 5?',
          options: [
            { id: 'a', text: '12', isCorrect: false },
            { id: 'b', text: '15', isCorrect: true },
          ],
          timeLimitSec: 5,
          pointsMultiplier: 1,
        },
        {
          type: 'TYPE_ANSWER',
          text: 'Capital of France?',
          acceptedAnswers: ['paris'],
          timeLimitSec: 5,
          pointsMultiplier: 1,
        },
      ],
    }),
  });
  assert.equal(quizRes.status, 201);
  const quizId = quizRes.json.data._id;

  console.log('[E2E] 4. Testing Game creation & PIN generation...');
  const gameRes = await api('/games', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ quizId }),
  });
  assert.equal(gameRes.status, 201);
  const { gameId, pin } = gameRes.json.data;
  assert.match(pin, /^\d{6}$/);

  console.log('[E2E] 5. Testing Two-player joining & duplicate nickname check...');
  const p1Join = await api(`/games/${pin}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nickname: 'PlayerOne' }),
  });
  assert.equal(p1Join.status, 201);

  const dupJoin = await api(`/games/${pin}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nickname: 'PlayerOne' }),
  });
  assert.equal(dupJoin.status, 409);
  assert.equal(dupJoin.json.error.code, 'NICKNAME_TAKEN');

  const p2Join = await api(`/games/${pin}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nickname: 'PlayerTwo' }),
  });
  assert.equal(p2Join.status, 201);

  const hostSocket = io(SOCKET_URL, { transports: ['websocket'] });
  const p1Socket = io(SOCKET_URL, { transports: ['websocket'] });
  const p2Socket = io(SOCKET_URL, { transports: ['websocket'] });

  await Promise.all([
    new Promise((res) =>
      hostSocket.on('connect', () => hostSocket.emit('host:connect', { pin, token }, res))
    ),
    new Promise((res) =>
      p1Socket.on('connect', () =>
        p1Socket.emit('player:connect', { pin, playerToken: p1Join.json.data.playerToken, rtt: 10 }, res)
      )
    ),
    new Promise((res) =>
      p2Socket.on('connect', () =>
        p2Socket.emit('player:connect', { pin, playerToken: p2Join.json.data.playerToken, rtt: 10 }, res)
      )
    ),
  ]);

  console.log('[E2E] 6. Starting game & verifying question:show has NO answer leak...');
  const q1Promise = new Promise((res) => p1Socket.once('question:show', res));
  hostSocket.emit('host:start', { pin });
  const q1 = await q1Promise;
  assert.equal(q1.index, 0);
  for (const opt of q1.options) {
    assert.equal(opt.isCorrect, undefined, 'isCorrect must NEVER be sent in question:show');
  }
  assert.equal(q1.acceptedAnswers, undefined);

  console.log('[E2E] 7. Submitting answers + duplicate rejection...');
  const p1Ack = await new Promise((res) =>
    p1Socket.emit('answer:submit', { questionIndex: 0, optionIds: ['b'] }, res)
  );
  assert.equal(p1Ack.accepted, true);

  const p1DupAck = await new Promise((res) =>
    p1Socket.emit('answer:submit', { questionIndex: 0, optionIds: ['a'] }, res)
  );
  assert.equal(p1DupAck.accepted, false);
  assert.equal(p1DupAck.code, 'DUPLICATE_ANSWER');

  console.log('[E2E] 8. Testing player reconnection mid-question...');
  p2Socket.disconnect();
  const p2SocketRejoined = io(SOCKET_URL, { transports: ['websocket'] });
  const rejoinSnap = await new Promise((res) =>
    p2SocketRejoined.on('connect', () =>
      p2SocketRejoined.emit(
        'player:connect',
        { pin, playerToken: p2Join.json.data.playerToken, rtt: 10 },
        res
      )
    )
  );
  assert.equal(rejoinSnap.ok, true);
  assert.equal(rejoinSnap.state.phase, 'QUESTION');

  console.log('[E2E] 9. Testing reveal, personal result & late answer rejection...');
  const p1ResultPromise = new Promise((res) => p1Socket.once('player:result', res));
  const revealPromise = new Promise((res) => hostSocket.once('question:reveal', res));
  // P2 answers wrong -> triggers early reveal
  await new Promise((res) =>
    p2SocketRejoined.emit('answer:submit', { questionIndex: 0, optionIds: ['a'] }, res)
  );
  const [reveal, p1Result] = await Promise.all([revealPromise, p1ResultPromise]);
  assert.deepEqual(reveal.correctIds, ['b']);
  assert.equal(p1Result.correct, true);
  assert.ok(p1Result.points > 0);

  // Late answer after reveal must be rejected
  const lateAck = await new Promise((res) =>
    p2SocketRejoined.emit('answer:submit', { questionIndex: 0, optionIds: ['b'] }, res)
  );
  assert.equal(lateAck.accepted, false);
  assert.equal(lateAck.code, 'ANSWER_WINDOW_CLOSED');

  console.log('[E2E] 10. Testing Leaderboard -> Next Question -> Podium...');
  const lbPromise = new Promise((res) => hostSocket.once('leaderboard', res));
  hostSocket.emit('host:next', { pin });
  const lb = await lbPromise;
  assert.equal(lb.top5[0].nickname, 'PlayerOne');

  const q2Promise = new Promise((res) => p1Socket.once('question:show', res));
  hostSocket.emit('host:next', { pin });
  const q2 = await q2Promise;
  assert.equal(q2.index, 1);

  const reveal2Promise = new Promise((res) => hostSocket.once('question:reveal', res));
  await new Promise((res) =>
    p1Socket.emit('answer:submit', { questionIndex: 1, text: '  PARIS  ' }, res)
  );
  await new Promise((res) =>
    p2SocketRejoined.emit('answer:submit', { questionIndex: 1, text: 'lyon' }, res)
  );
  await reveal2Promise;

  const podiumPromise = new Promise((res) => hostSocket.once('game:podium', res));
  hostSocket.emit('host:next', { pin });
  const podium = await podiumPromise;
  assert.equal(podium.top3[0].nickname, 'PlayerOne');

  const endedPromise = new Promise((res) => hostSocket.once('game:ended', res));
  hostSocket.emit('host:end', { pin });
  await endedPromise;

  // Give batched persist a brief moment to flush
  await new Promise((r) => setTimeout(r, 200));

  console.log('[E2E] 11. Testing Report JSON & CSV export...');
  const rep = await api(`/games/${gameId}/report`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(rep.status, 200);
  assert.equal(rep.json.data.summary.totalPlayers, 2);
  assert.equal(rep.json.data.summary.totalQuestions, 2);

  const csv = await api(`/games/${gameId}/report.csv`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(csv.status, 200);
  assert.ok(csv.text.includes('PlayerOne'));

  hostSocket.disconnect();
  p1Socket.disconnect();
  p2SocketRejoined.disconnect();
  console.log('[E2E] ALL 16 END-TO-END CHECKS PASSED!');
}

run().catch((err) => {
  console.error('[E2E] FAILED:', err);
  process.exit(1);
});
