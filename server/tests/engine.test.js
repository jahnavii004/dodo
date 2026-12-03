import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAnswer, normalizeTypeAnswer, sortLeaderboardPlayers } from '../src/services/scoring.service.js';
import { LiveGame, PHASES } from '../src/realtime/game.engine.js';

test('Scoring formula matches PDF example (20s, 1000 base)', () => {
  const q = {
    type: 'MCQ',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'Wrong', isCorrect: false },
      { id: 'b', text: 'Right', isCorrect: true },
    ],
  };

  const releasedAt = 100000;
  // Aditya: 4.2s -> 895
  const aditya = evaluateAnswer({
    question: q,
    optionIds: ['b'],
    serverReceivedAt: releasedAt + 4200,
    releasedAt,
    playerRtt: 0,
    currentStreak: 0,
  });
  assert.equal(aditya.correct, true);
  assert.equal(aditya.points, 895);
  assert.equal(aditya.streakBonus, 0);

  // Meera: 12.0s -> 700
  const meera = evaluateAnswer({
    question: q,
    optionIds: ['b'],
    serverReceivedAt: releasedAt + 12000,
    releasedAt,
    playerRtt: 0,
    currentStreak: 1,
  });
  assert.equal(meera.points, 700);
  assert.equal(meera.streakBonus, 100);
});

test('TYPE_ANSWER normalization and MULTI partial scoring', () => {
  assert.equal(normalizeTypeAnswer('  Wait-For   Graph  '), 'wait-for graph');

  const multiQ = {
    type: 'MULTI',
    timeLimitSec: 20,
    pointsMultiplier: 1,
    options: [
      { id: 'a', text: 'A', isCorrect: true },
      { id: 'b', text: 'B', isCorrect: true },
      { id: 'c', text: 'C', isCorrect: false },
    ],
  };
  const res = evaluateAnswer({
    question: multiQ,
    optionIds: ['a'],
    serverReceivedAt: 1000,
    releasedAt: 1000,
    playerRtt: 0,
    currentStreak: 0,
  });
  assert.equal(res.points, 500);
  assert.equal(res.correct, false);
});

test('LiveGame state machine: never leaks answers before REVEAL, rejects late/duplicate, early reveal', async () => {
  const events = [];
  const engine = new LiveGame({
    gameId: 'g1',
    pin: '123456',
    hostId: 'h1',
    graceMs: 500,
    quizSnapshot: {
      title: 'Test Quiz',
      questions: [
        {
          type: 'MCQ',
          text: '2+2?',
          options: [
            { id: 'a', text: '3', isCorrect: false },
            { id: 'b', text: '4', isCorrect: true },
          ],
          timeLimitSec: 10,
          pointsMultiplier: 1,
        },
      ],
    },
    emit: (target, event, payload) => events.push({ target, event, payload }),
  });

  engine.addOrRestorePlayer({ _id: 'p1', nickname: 'Alice', tokenHash: 'th1' });
  engine.addOrRestorePlayer({ _id: 'p2', nickname: 'Bob', tokenHash: 'th2' });
  engine.connectPlayer('th1', 40);
  engine.connectPlayer('th2', 40);

  const startRes = engine.startGame();
  assert.equal(startRes.ok, true);
  assert.equal(engine.phase, PHASES.QUESTION);

  const showEvent = events.find((e) => e.event === 'question:show');
  assert.ok(showEvent);
  for (const opt of showEvent.payload.options) {
    assert.equal(opt.isCorrect, undefined);
  }

  const r1 = engine.submitAnswer('p1', { questionIndex: 0, optionIds: ['b'] });
  assert.equal(r1.accepted, true);

  // Duplicate rejected
  const dup = engine.submitAnswer('p1', { questionIndex: 0, optionIds: ['a'] });
  assert.equal(dup.accepted, false);
  assert.equal(dup.code, 'DUPLICATE_ANSWER');

  // Second player answers -> triggers early reveal
  const r2 = engine.submitAnswer('p2', { questionIndex: 0, optionIds: ['a'] });
  assert.equal(r2.accepted, true);
  assert.equal(engine.phase, PHASES.REVEAL);

  // Late answer after reveal rejected
  const late = engine.submitAnswer('p2', { questionIndex: 0, optionIds: ['b'] });
  assert.equal(late.accepted, false);
  assert.equal(late.code, 'ANSWER_WINDOW_CLOSED');

  const sorted = sortLeaderboardPlayers(engine.getActivePlayers());
  assert.equal(sorted[0].nickname, 'Alice');
});
